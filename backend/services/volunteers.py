from fastapi import HTTPException
from sqlalchemy import func, select

from core.database import engine
from services.live import signal
from models.assignment import assignments as tasks
from models.identity import users
from models.incident import incidents
from services.dispatch import ACTIVE, locked, record, require

TRANSITIONS = {
    "accepted": ("offered", "assigned", "A volunteer accepted the task."),
    "declined": ("offered", "reviewed", "Operations will select another volunteer."),
    "in_progress": ("accepted", "in_progress", "The volunteer started work."),
    "completed": ("in_progress", "in_progress", "Task finished. Awaiting operations review."),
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
            incidents.c.priority, incidents.c.description, incidents.c.location_label,
            incidents.c.latitude, incidents.c.longitude
        ).join(incidents).where(tasks.c.volunteer_id == person)
            .order_by(tasks.c.created_at.desc()))).mappings()
        items = []
        for row in rows:
            item = dict(row)
            if item["status"] not in ACTIVE:
                for key in ("location_label", "latitude", "longitude", "description"):
                    item.pop(key)
            items.append(item)
        return {"available": available, "items": items}


async def update(person, task_id, target):
    async with engine.begin() as db:
        task = (await db.execute(select(tasks).where(
            tasks.c.id == task_id, tasks.c.volunteer_id == person
        ).with_for_update())).mappings().first()
        if not task:
            raise HTTPException(404, "Task not found.")
        before, next_status, message = TRANSITIONS[target]
        require(task["status"] == before, "Task changed. Refresh your assignments.")
        incident_id = task["incident_id"]
        row = await locked(db, incident_id)
        require(row["status"] == ("in_progress" if target == "completed" else "assigned"))
        await db.execute(tasks.update().where(tasks.c.id == task_id).values(
            status=target, completed_at=func.now() if target == "completed" else None))
        incident = await record(db, person, incident_id, next_status, message)
        await signal(db, person, "assignment.updated")
        return {"id": task_id, "status": target, "incident": incident}
