from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from core.database import engine
from services.live import signal
from models.incident import incidents
from models.resource import allocations as a, resources as r
from services.dispatch import locked, require


def balances():
    held = select(func.coalesce(func.sum(a.c.quantity), 0)).where(
        a.c.resource_id == r.c.id, a.c.status == "reserved"
    ).correlate(r).scalar_subquery()
    return select(r, held.label("reserved"), (r.c.on_hand - held).label("available"))


async def balance(db, item_id):
    return (await db.execute(balances().where(r.c.id == item_id))).mappings().one()


async def lock_stock(db, item_id):
    # Acquire first, then read reservations in a fresh READ COMMITTED statement.
    if not await db.scalar(select(r.c.id).where(r.c.id == item_id).with_for_update()):
        raise HTTPException(404, "Stock item not found.")
    return await balance(db, item_id)


async def inventory():
    async with engine.connect() as db:
        rows = await db.execute(balances().order_by(r.c.depot, r.c.name, r.c.unit))
        return {"items": rows.mappings().all()}


async def create(data):
    try:
        async with engine.begin() as db:
            item_id = await db.scalar(r.insert().values(**data.model_dump()).returning(r.c.id))
            await signal(db, "operations", "stock.updated")
            return await balance(db, item_id)
    except IntegrityError:
        raise HTTPException(409, "Item already exists at this depot. Edit its count instead.") from None


async def adjust(item_id, data):
    async with engine.begin() as db:
        item = await lock_stock(db, item_id)
        require(item["version"] == data.version, "Stock changed. Check the latest count and edit again.")
        require(data.on_hand >= item["reserved"], "Stock cannot be lower than the reserved quantity.")
        await db.execute(r.update().where(r.c.id == item_id).values(
            on_hand=data.on_hand, version=r.c.version + 1))
        await signal(db, "operations", "stock.updated")
        return await balance(db, item_id)


async def history(incident_id):
    async with engine.connect() as db:
        if not await db.scalar(select(incidents.c.id).where(incidents.c.id == incident_id)):
            raise HTTPException(404, "Incident not found.")
        rows = await db.execute(select(a.c.id, a.c.quantity, a.c.status, a.c.created_at,
                                       a.c.updated_at, r.c.name, r.c.depot, r.c.unit, a.c.resource_id)
                                .join(r).where(a.c.incident_id == incident_id)
                                .order_by(a.c.created_at.desc(), a.c.id))
        return {"items": rows.mappings().all()}


async def bump(db, incident_id, item_id, consumed=0):
    await signal(db, "operations", "stock.updated")
    await db.execute(r.update().where(r.c.id == item_id).values(
        version=r.c.version + 1, on_hand=r.c.on_hand - consumed))
    await db.execute(incidents.update().where(incidents.c.id == incident_id)
                     .values(version=incidents.c.version + 1))


async def reserve(actor, incident_id, data, key):
    try:
        async with engine.begin() as db:
            incident = await locked(db, incident_id)
            prior = (await db.execute(select(a).where(
                a.c.allocated_by == actor, a.c.request_key == key))).mappings().first()
            if prior:
                require(prior["incident_id"] == incident_id and prior["request_version"] == data.version
                        and prior["resource_id"] == data.resource_id and prior["quantity"] == data.quantity,
                        "Submission key already used.")
                return {"id": prior["id"], "status": prior["status"]}
            require(incident["version"] == data.version)
            require(incident["status"] in ("reviewed", "assigned", "in_progress"),
                    "Only reviewed, active incidents can receive stock.")
            item = await lock_stock(db, data.resource_id)
            require(item["available"] >= data.quantity, f"Only {item['available']} available.")
            allocation_id = await db.scalar(a.insert().values(
                incident_id=incident_id, allocated_by=actor, resource_id=data.resource_id,
                quantity=data.quantity, request_version=data.version, request_key=key).returning(a.c.id))
            await bump(db, incident_id, data.resource_id)
            return {"id": allocation_id, "status": "reserved"}
    except IntegrityError:
        raise HTTPException(409, "Reservation conflict. Refresh before retrying.") from None


async def settle(allocation_id, status):
    async with engine.begin() as db:
        incident_id = await db.scalar(select(a.c.incident_id).where(a.c.id == allocation_id))
        if not incident_id:
            raise HTTPException(404, "Allocation not found.")
        incident = await locked(db, incident_id)
        require(incident["status"] != "resolved", "Incident is closed.")
        row = (await db.execute(select(a).where(a.c.id == allocation_id).with_for_update())).mappings().one()
        require(row["status"] == "reserved", "This reservation has already been settled.")
        await lock_stock(db, row["resource_id"])
        await db.execute(a.update().where(a.c.id == allocation_id).values(status=status))
        await bump(db, incident_id, row["resource_id"], row["quantity"] if status == "consumed" else 0)
        return {"id": allocation_id, "status": status, "resource": await balance(db, row["resource_id"])}
