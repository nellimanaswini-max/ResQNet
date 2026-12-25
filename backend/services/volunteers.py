from fastapi import HTTPException
from sqlalchemy import func, select

from core.database import engine
from services.live import signal
from models.assignment import assignments as tasks
from models.identity import users
from models.incident import incidents, events
from services.notifications import record_event
from services.dispatch import ACTIVE, locked, record, require

TRANSITIONS = {
    "accepted": ("offered", "assigned", "A volunteer accepted the task."),
    "declined": ("offered", "reviewed", "Operations will select another volunteer."),
    "in_progress": ("accepted", "in_progress", "The volunteer started work."),
    "completed": ("in_progress", "in_progress", "Task finished. Awaiting citizen confirmation."),
}


async def availability(person, available):
    async with engine.begin() as db:
        await db.execute(users.update().where(users.c.id == person).values(available=available))
        await signal(db, "operations", "roster.updated")
        await signal(db, person, "assignment.updated")
        return {"available": available}


async def mine(person):
    async with engine.connect() as db:
        available = await db.scalar(select(users.c.available).where(users.c.id == person))
        rows = (await db.execute(select(
            tasks.c.id, tasks.c.status, tasks.c.created_at, incidents.c.category,
            incidents.c.id.label("incident_id"), incidents.c.status.label("incident_status"),
            incidents.c.priority, incidents.c.volunteer_brief, incidents.c.description, incidents.c.location_label,
            incidents.c.latitude, incidents.c.longitude
        ).join(incidents).where(tasks.c.volunteer_id == person)
            .order_by(tasks.c.created_at.desc()))).mappings()
        items = []
        for row in rows:
            item = dict(row)
            item["priority"] = item["priority"] or "unrated"
            if item["status"] not in ACTIVE:
                for key in ("location_label", "latitude", "longitude", "description"):
                    item.pop(key)
            items.append(item)
        joined = {i["incident_id"] for i in items if i["status"] != "declined"}
        board = []
        for row in (await db.execute(select(
            incidents.c.id, incidents.c.version, incidents.c.category, incidents.c.priority,
            incidents.c.created_at, incidents.c.description, incidents.c.latitude, incidents.c.longitude
        ).where(incidents.c.community, incidents.c.status != "resolved").order_by(incidents.c.created_at.desc()))).mappings():
            if row["id"] not in joined:
                board.append(dict(row, priority=row["priority"] or "unrated",
                                  latitude=round(row["latitude"], 2), longitude=round(row["longitude"], 2)))
        counts = dict((await db.execute(select(tasks.c.incident_id, func.count()).where(
            tasks.c.status.in_(ACTIVE[1:])).group_by(tasks.c.incident_id))).all())
        updates = {}
        comments = await db.execute(select(events.c.incident_id, events.c.public_message, events.c.created_at)
            .where(events.c.public_message.startswith("Volunteer update · "),
                   events.c.incident_id.in_(select(incidents.c.id).where(incidents.c.status != "resolved")
                                            .union(select(tasks.c.incident_id).where(tasks.c.volunteer_id == person))))
            .order_by(events.c.created_at, events.c.id))
        for uid, message, stamp in comments:
            updates.setdefault(uid, []).append({"message": message, "created_at": stamp})
        for item in items + board:
            uid = item.get("incident_id", item["id"])
            item["updates"] = updates.get(uid, [])
            item["helpers"] = counts.get(uid, 0)
        return {"available": available, "items": items, "opportunities": board}


async def comment(person, task_id, message):
    async with engine.begin() as db:
        uid = await db.scalar(select(tasks.c.incident_id).where(
            tasks.c.id == task_id, tasks.c.volunteer_id == person,
            tasks.c.status.in_(("accepted", "in_progress", "completed"))))
        if not uid:
            raise HTTPException(404, "Task not found.")
        row = await locked(db, uid)
        require(row["status"] != "resolved", "Request closed.")
        await record_event(db, person, uid, row["status"], "Volunteer update · " + message)
        return {"posted": True}


async def update(person, task_id, target):
    async with engine.begin() as db:
        uid = await db.scalar(select(tasks.c.incident_id).where(
            tasks.c.id == task_id, tasks.c.volunteer_id == person))
        if not uid:
            raise HTTPException(404, "Task not found.")
        row = await locked(db, uid)
        task = (await db.execute(select(tasks).where(
            tasks.c.id == task_id, tasks.c.volunteer_id == person
        ).with_for_update())).mappings().first()
        if not task:
            raise HTTPException(404, "Task not found.")
        before, next_status, message = TRANSITIONS[target]
        require(task["status"] == before, "Task changed. Refresh your assignments.")
        incident_id = task["incident_id"]
        require(row["status"] in ("assigned", "in_progress"))
        if target in ("accepted", "declined") and row["status"] == "in_progress":
            next_status = "in_progress"
        elif target == "declined" and await db.scalar(select(tasks.c.id).where(
                tasks.c.incident_id == uid, tasks.c.id != task_id, tasks.c.status.in_(ACTIVE))):
            next_status = "assigned"
        await db.execute(tasks.update().where(tasks.c.id == task_id).values(
            status=target, completed_at=func.now() if target == "completed" else None))
        incident = await record(db, person, incident_id, next_status, message)
        await signal(db, person, "assignment.updated")
        return {"id": task_id, "status": target, "incident": incident}
