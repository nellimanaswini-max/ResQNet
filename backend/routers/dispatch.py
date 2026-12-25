from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException

from routers.auth import identity, result
from routers.incidents import citizen
from schemas.dispatch import Offer, Resolution, Review
from services import dispatch

router = APIRouter(tags=["Operations"])


async def operator(user=Depends(identity)):
    if user["role"] != "operations":
        raise HTTPException(403, "Operations account required.")
    return user["id"]


@router.get("/operations/queue")
async def queue(actor=Depends(operator)):
    return result(await dispatch.queue())


@router.patch("/incidents/{incident_id}/review")
async def review(incident_id: UUID, data: Review, actor=Depends(operator)):
    return result(await dispatch.review(actor, incident_id, data))


@router.post("/incidents/{incident_id}/assignments", status_code=201)
async def offer(incident_id: UUID, data: Offer, idempotency_key: UUID = Header(), actor=Depends(operator)):
    return result(await dispatch.offer(actor, incident_id, data, idempotency_key))


@router.patch("/incidents/{incident_id}/resolve")
async def resolve(incident_id: UUID, data: Resolution, actor=Depends(citizen)):
    return result(await dispatch.resolve(actor, incident_id, data))
