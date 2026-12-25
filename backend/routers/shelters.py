from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException

from routers.auth import identity, result
from routers.dispatch import operator
from schemas.shelter import ShelterCreate, ShelterUpdate
from services import shelters

router = APIRouter(prefix="/shelters", tags=["Shelters"])


@router.get("")
async def directory(include_closed: bool = False, user=Depends(identity)):
    if include_closed and user["role"] != "operations":
        raise HTTPException(403, "Operations account required.")
    return result(await shelters.directory(include_closed))


@router.post("", status_code=201, dependencies=[Depends(operator)])
async def create(payload: ShelterCreate):
    return result(await shelters.create(payload))


@router.patch("/{site_id}", dependencies=[Depends(operator)])
async def update(site_id: UUID, payload: ShelterUpdate):
    return result(await shelters.update(site_id, payload))
