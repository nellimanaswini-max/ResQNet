from fastapi import HTTPException
from sqlalchemy import func, select

from core.database import engine
from models.identity import users
from models.incident import events, incidents
from models.notification import notifications as inbox
from services.live import signal


async def record_event(db, actor, incident_id, status, message, volunteer=None):
    event_id = await db.scalar(events.insert().values(
        incident_id=incident_id, actor_id=actor, status=status, public_message=message
    ).returning(events.c.id))
    owner = await db.scalar(select(incidents.c.citizen_id).where(incidents.c.id == incident_id))
    recipients = set((await db.scalars(select(users.c.id).where(
        users.c.role == "operations", users.c.active, users.c.deleted_at.is_(None)
    ))).all())
    if status == "reported" and actor == owner:
        recipients.update(await db.scalars(select(users.c.id).where(
            users.c.role == "volunteer", users.c.active, users.c.deleted_at.is_(None))))
    if status == "resolved" or message.startswith("Volunteer update"):
        from models.assignment import assignments
        recipients.update(await db.scalars(select(assignments.c.volunteer_id).where(
            assignments.c.incident_id == incident_id, assignments.c.status != "declined")))
    recipients.add(owner)
    if volunteer:
        recipients.add(volunteer)
    recipients.discard(actor)
    if recipients:
        await db.execute(inbox.insert(), [{"user_id": uid, "event_id": event_id} for uid in recipients])
    await signal(db, "volunteer", "assignment.updated")
    await signal(db, "operations", "incident.updated")
    await signal(db, owner, "incident.updated")
    if volunteer:
        await signal(db, volunteer, "assignment.updated")
    for uid in recipients:
        await signal(db, uid, "notification.created")


async def listing(user, unread, page, limit):
    conditions = [inbox.c.user_id == user["id"]]
    if unread:
        conditions.append(inbox.c.read_at.is_(None))
    async with engine.connect() as db:
        count = await db.scalar(select(func.count()).select_from(inbox).where(
            inbox.c.user_id == user["id"], inbox.c.read_at.is_(None)))
        rows = (await db.execute(select(
            inbox.c.id, inbox.c.created_at, inbox.c.read_at, events.c.incident_id,
            events.c.status, events.c.public_message
        ).join(events).where(*conditions).order_by(inbox.c.created_at.desc(), inbox.c.id.desc())
            .offset((page-1)*limit).limit(limit+1))).mappings().all()
        items = []
        for row in rows[:limit]:
            item = dict(row)
            if user["role"] == "volunteer":
                item["public_message"] = {
                    "reported": "New citizen request. Check the volunteer board.",
                    "resolved": "The citizen closed a request you joined."
                }.get(item["status"], "A request you joined has an update." if item["public_message"].startswith("Volunteer update")
                      else "New assignment offer. Check your current task.")
            elif item["status"] == "reported":
                item["public_message"] = "New incident reported."
            items.append(item)
        return {"items": items, "unread_count": count, "has_more": len(rows)>limit}


async def mark_read(user_id, notification_id=None):
    async with engine.begin() as db:
        query = inbox.update().where(inbox.c.user_id == user_id)
        if notification_id is None:
            changed = await db.execute(query.where(inbox.c.read_at.is_(None)).values(read_at=func.now()))
            data = {"updated": changed.rowcount}
        else:
            stamp = await db.scalar(query.where(inbox.c.id == notification_id).values(
                read_at=func.coalesce(inbox.c.read_at, func.now())).returning(inbox.c.read_at))
            if not stamp:
                raise HTTPException(404, "Notification not found.")
            data = {"read_at": stamp}
        await signal(db, user_id, "notification.read")
        return data
