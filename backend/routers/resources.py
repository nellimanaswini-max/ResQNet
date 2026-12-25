from uuid import UUID

from fastapi import APIRouter, Depends, Header

from routers.auth import result
from routers.dispatch import operator
from schemas.resource import Reservation, Settlement, StockCreate, StockUpdate
from services import resources

router = APIRouter(tags=["Resources"], dependencies=[Depends(operator)])


@router.get("/resources")
async def inventory():
    return result(await resources.inventory())


@router.post("/resources", status_code=201)
async def create(data: StockCreate):
    return result(await resources.create(data))


@router.patch("/resources/{item_id}")
async def adjust(item_id: UUID, data: StockUpdate):
    return result(await resources.adjust(item_id, data))


@router.get("/incidents/{incident_id}/allocations")
async def history(incident_id: UUID):
    return result(await resources.history(incident_id))


@router.post("/incidents/{incident_id}/allocations", status_code=201)
async def reserve(incident_id: UUID, data: Reservation, idempotency_key: UUID = Header(),
                  actor=Depends(operator)):
    return result(await resources.reserve(actor, incident_id, data, idempotency_key))


@router.patch("/allocations/{allocation_id}")
async def settle(allocation_id: UUID, data: Settlement):
    return result(await resources.settle(allocation_id, data.status))
