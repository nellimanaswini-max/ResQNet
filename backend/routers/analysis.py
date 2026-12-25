from uuid import UUID

from fastapi import APIRouter, Depends

from routers.auth import result
from routers.dispatch import operator
from services import analysis

router = APIRouter(tags=["AI review"], dependencies=[Depends(operator)])


@router.get("/incidents/{incident_id}/analysis")
async def read(incident_id: UUID):
    return result(await analysis.read(incident_id))


@router.post("/incidents/{incident_id}/analysis", status_code=202)
async def retry(incident_id: UUID):
    return result(await analysis.retry(incident_id))
