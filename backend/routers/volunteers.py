from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import StrictBool, Field

from routers.auth import identity, result
from schemas.dispatch import Command, Offer, Versioned
from services.dispatch import offer
from services import volunteers

router = APIRouter(tags=["Volunteer"])


class UpdateMessage(Command):
    message: str = Field(min_length=1, max_length=450, pattern=r"^[^\x00]+$")


class Availability(Command):
    available: StrictBool


class TaskUpdate(Command):
    status: Literal["accepted", "declined", "in_progress", "completed"]


async def volunteer(user=Depends(identity)):
    if user["role"] != "volunteer":
        raise HTTPException(403, "Volunteer account required.")
    return user["id"]


@router.patch("/volunteers/me")
async def availability(data: Availability, person=Depends(volunteer)):
    return result(await volunteers.availability(person, data.available))


@router.get("/assignments")
async def assignments(person=Depends(volunteer)):
    return result(await volunteers.mine(person))


@router.post("/opportunities/{incident_id}/claim")
async def claim(incident_id: UUID, data: Versioned, person=Depends(volunteer)):
    request = Offer(version=data.version, volunteer_id=person)
    return result(await offer(person, incident_id, request, uuid4(), claim=True))


@router.post("/assignments/{task_id}/comments")
async def comment(task_id: UUID, data: UpdateMessage, person=Depends(volunteer)):
    return result(await volunteers.comment(person, task_id, data.message))


@router.patch("/assignments/{task_id}")
async def update(task_id: UUID, data: TaskUpdate, person=Depends(volunteer)):
    return result(await volunteers.update(person, task_id, data.status))
