from fastapi import HTTPException
from sqlalchemy import select

from core.database import engine
from services.live import signal
from models.shelter import shelters


def validate(capacity, occupied):
    if occupied > capacity:
        raise HTTPException(422, "Occupancy cannot exceed capacity.")


def listing(row):
    return {**row, "remaining": row["capacity"] - row["occupied"] if row["is_open"] else 0}


async def directory(include_closed):
    query = select(shelters)
    if not include_closed:
        query = query.where(shelters.c.is_open)
    async with engine.connect() as db:
        rows = await db.execute(query.order_by(shelters.c.name, shelters.c.id))
        return {"items": [listing(row) for row in rows.mappings()]}


async def create(data):
    validate(data.capacity, data.occupied)
    async with engine.begin() as db:
        result = await db.execute(shelters.insert().values(**data.model_dump()).returning(shelters))
        await signal(db, "everyone", "shelter.updated")
        return listing(result.mappings().one())


async def update(site_id, data):
    async with engine.begin() as db:
        row = (await db.execute(select(shelters).where(
            shelters.c.id == site_id).with_for_update())).mappings().first()
        if not row:
            raise HTTPException(404, "Shelter not found.")
        if row["version"] != data.version:
            raise HTTPException(409, "Someone updated this shelter. Review the latest counts before editing again.")
        changes = data.model_dump(exclude_unset=True, exclude={"version"})
        validate(changes.get("capacity", row["capacity"]), changes.get("occupied", row["occupied"]))
        updated = await db.execute(shelters.update().where(shelters.c.id == site_id)
                                   .values(**changes, version=data.version + 1).returning(shelters))
        await signal(db, "everyone", "shelter.updated")
        return listing(updated.mappings().one())
