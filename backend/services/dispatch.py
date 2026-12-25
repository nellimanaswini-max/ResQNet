from fastapi import HTTPException
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError

from core.database import engine
from models.assignment import assignments as tasks
from models.identity import users
from services.live import signal
from services.analysis import record_decision
from models.incident import incidents
from services.notifications import record_event

ACTIVE = ("offered", "accepted", "in_progress")


def require(condition, message="Report changed. Refresh the queue and try again."):
    if not condition:
        raise HTTPException(409, message)


async def locked(db, incident_id):
    row = (await db.execute(select(incidents).where(
        incidents.c.id == incident_id).with_for_update())).mappings().first()
    if not row:
        raise HTTPException(404, "Report not found.")
    return row


async def record(db, actor, incident_id, status, message, volunteer=None, **changes):
    version = await db.scalar(incidents.update().where(incidents.c.id == incident_id)
                              .values(status=status, version=incidents.c.version + 1, **changes)
                              .returning(incidents.c.version))
    await record_event(db, actor, incident_id, status, message, volunteer)
    return {"id": incident_id, "status": status, "version": version}


async def review(actor, incident_id, data):
    async with engine.begin() as db:
        row = await locked(db, incident_id)
        require(row["status"] == "reported" and row["version"] == data.version)
        await record_decision(db, incident_id, data.priority, data.displayed_priority)
        return await record(db, actor, incident_id, "reviewed", "Operations reviewed your report.",
                            volunteer_brief=data.volunteer_brief, priority=data.priority, reviewed_by=actor, review_reason=data.review_reason)


async def roster(db):
    busy = select(tasks.c.id).where(tasks.c.volunteer_id == users.c.id,
                                    tasks.c.status.in_(ACTIVE)).exists()
    return (await db.execute(select(users.c.id, users.c.display_name).where(
        users.c.active, users.c.deleted_at.is_(None), users.c.role == "volunteer",
        users.c.available, busy.is_(False)).order_by(users.c.display_name))).mappings().all()


async def queue():
    latest = select(tasks.c.id).where(tasks.c.incident_id == incidents.c.id).order_by(
        tasks.c.created_at.desc(), tasks.c.id.desc()).limit(1).correlate(incidents).scalar_subquery()
    query = select(
        incidents.c.id, incidents.c.created_at, incidents.c.version, incidents.c.priority,
        incidents.c.status, incidents.c.category, incidents.c.description, incidents.c.location_label,
        incidents.c.latitude, incidents.c.longitude, incidents.c.volunteer_brief, incidents.c.review_reason,
        incidents.c.public_summary, tasks.c.status.label("task_status"),
        users.c.display_name.label("volunteer")
    ).select_from(incidents.outerjoin(tasks, tasks.c.id == latest).outerjoin(
        users, users.c.id == tasks.c.volunteer_id)).order_by(incidents.c.created_at.desc())
    async with engine.connect() as db:
        return {"items": (await db.execute(query)).mappings().all(), "volunteers": await roster(db)}


async def offer(actor, incident_id, data, key, *, claim=False):
    try:
        async with engine.begin() as db:
            row = await locked(db, incident_id)
            previous = (await db.execute(select(tasks).where(
                tasks.c.assigned_by == actor, tasks.c.request_key == key))).mappings().first()
            if previous:
                require(previous["incident_id"] == incident_id and
                        previous["request_version"] == data.version and
                        previous["volunteer_id"] == data.volunteer_id, "Submission key already used.")
                return {"id": previous["id"], "status": previous["status"]}
            if claim:
                require(row["community"] and row["status"] != "resolved" and actor == data.volunteer_id, "Request already closed.")
                joined = await db.scalar(select(tasks.c.id).where(
                    tasks.c.incident_id == incident_id, tasks.c.volunteer_id == actor,
                    tasks.c.status != "declined"))
                require(not joined, "You already joined this request.")
            else:
                require(row["status"] == "reviewed" and row["version"] == data.version)
            person = await db.scalar(select(users.c.id).where(
                users.c.id == data.volunteer_id, users.c.role == "volunteer",
                (users.c.available if not claim else True), users.c.active, users.c.deleted_at.is_(None)).with_for_update())
            require(person, "Volunteer unavailable.")
            task_id = await db.scalar(tasks.insert().values(
                incident_id=incident_id, assigned_by=actor, volunteer_id=person,
                status="accepted" if claim else "offered", request_key=key, request_version=row["version"]).returning(tasks.c.id))
            if claim:
                state = "in_progress" if row["status"] == "in_progress" else "assigned"
                await record(db, actor, incident_id, state, "A volunteer joined the response.", volunteer=person)
                return {"id": task_id, "status": "accepted"}
            await record(db, actor, incident_id, "assigned", "A volunteer has been offered the task.", volunteer=person)
            return {"id": task_id, "status": "offered"}
    except IntegrityError:
        raise HTTPException(409, "Assignment conflict. Refresh availability.") from None


async def resolve(actor, incident_id, data):
    async with engine.begin() as db:
        row = await locked(db, incident_id)
        if row["citizen_id"] != actor:
            raise HTTPException(404, "Report not found.")
        require(row["status"] != "resolved", "Already closed.")
        await db.execute(tasks.update().where(tasks.c.incident_id == incident_id,
                                               tasks.c.status.in_(ACTIVE)).values(status="closed"))
        await signal(db, "operations", "roster.updated")
        return await record(db, actor, incident_id, "resolved", data.public_summary,
                            public_summary=data.public_summary, resolved_at=func.now())
