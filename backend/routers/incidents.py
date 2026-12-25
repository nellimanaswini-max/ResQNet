from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Query

from routers.auth import identity, result
from schemas.incident import IncidentCreate
from services import incidents

router = APIRouter(prefix="/incidents", tags=["Citizen reports"])


async def citizen(user=Depends(identity)):
    if user["role"] != "citizen":
        raise HTTPException(403, "Citizen account required.")
    return user["id"]


@router.post("", status_code=201)
async def create(payload: IncidentCreate, idempotency_key: UUID = Header(), owner=Depends(citizen)):
    return result(await incidents.create(owner, idempotency_key, payload))


@router.get("")
async def history(page: int = Query(1, ge=1), limit: int = Query(20, ge=1, le=100),
                  owner=Depends(citizen)):
    return result(await incidents.history(owner, page, limit))


@router.get("/{incident_id}")
async def detail(incident_id: UUID, owner=Depends(citizen)):
    return result(await incidents.detail(owner, incident_id))
