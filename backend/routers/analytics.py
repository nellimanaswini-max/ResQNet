from datetime import datetime

from fastapi import APIRouter, Depends, Query

from routers.auth import result
from routers.dispatch import operator
from services.analytics import Priority, Status, summary

router = APIRouter(tags=["Analytics"], dependencies=[Depends(operator)])


@router.get("/analytics/summary")
async def report(start: datetime | None = Query(None, alias="from"),
                 to: datetime | None = None, status: Status | None = None,
                 priority: Priority | None = None):
    return result(await summary(start, to, status, priority))
