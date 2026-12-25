from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert

from core.database import engine
from models.incident import incidents, events
from services.analysis import enqueue


async def with_timeline(db, rows):
    reports = {}
    for row in rows:
        report = dict(row)
        report.pop("request_key")
        report.pop("citizen_id")
        report.pop("review_reason")
        report.pop("reviewed_by")
        report["events"] = []
        reports[row["id"]] = report
    if reports:
        timeline = await db.execute(select(
            events.c.incident_id, events.c.status, events.c.created_at, events.c.public_message
        ).where(events.c.incident_id.in_(reports.keys())).order_by(events.c.created_at, events.c.id))
        for event in timeline.mappings():
            reports[event["incident_id"]]["events"].append(dict(event))
    return list(reports.values())


async def create(owner, key, data):
    fields = data.model_dump()
    async with engine.begin() as db:
        statement = insert(incidents).values(
            citizen_id=owner, request_key=key, **fields
        ).on_conflict_do_nothing(constraint="uq_citizen_request").returning(incidents)
        row = (await db.execute(statement)).mappings().first()
        if row:
            await enqueue(db, row["id"])
            await db.execute(events.insert().values(
                incident_id=row["id"], actor_id=owner, status="reported",
                public_message="Report saved in the ResQNet demo."
            ))
        else:
            row = (await db.execute(select(incidents).where(
                incidents.c.citizen_id == owner, incidents.c.request_key == key
            ))).mappings().one()
            if any(row[k] != value for k, value in fields.items()):
                raise HTTPException(409, "This submission key already belongs to a different report.")
        return (await with_timeline(db, [row]))[0]


async def history(owner, page, limit):
    query = select(incidents).where(incidents.c.citizen_id == owner)
    async with engine.connect() as db:
        total = await db.scalar(select(func.count()).select_from(query.subquery()))
        rows = (await db.execute(query.order_by(
            incidents.c.created_at.desc(), incidents.c.id.desc()
        ).limit(limit).offset((page - 1) * limit))).mappings()
        return {"items": await with_timeline(db, rows), "total": total,
                "page": page, "limit": limit}


async def detail(owner, incident_id):
    async with engine.connect() as db:
        rows = (await db.execute(select(incidents).where(
            incidents.c.citizen_id == owner, incidents.c.id == incident_id
        ))).mappings()
        items = await with_timeline(db, rows)
        if not items:
            raise HTTPException(404, "Report not found.")
        return items[0]
