from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import StrictBool

from routers.auth import identity, result
from schemas.dispatch import Command
from services import volunteers

router = APIRouter(tags=["Volunteer"])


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


@router.patch("/assignments/{task_id}")
async def update(task_id: UUID, data: TaskUpdate, person=Depends(volunteer)):
    return result(await volunteers.update(person, task_id, data.status))
