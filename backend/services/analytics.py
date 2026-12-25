from datetime import timezone
from typing import Literal, get_args

from fastapi import HTTPException
from sqlalchemy import Float, cast, extract, func, select

from core.database import engine
from models.incident import incidents

Status = Literal["reported", "reviewed", "assigned", "in_progress", "resolved"]
Priority = Literal["critical", "high", "medium", "low", "unrated"]


def utc(value):
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


async def summary(start, end, status, priority):
    if start and end and utc(start) >= utc(end):
        raise HTTPException(422, "The end must be after the start.")
    c = incidents.c
    rating = func.coalesce(c.priority, "unrated")
    duration = cast(extract("epoch", c.resolved_at - c.created_at), Float) / 60
    finished = (c.status == "resolved") & (c.resolved_at >= c.created_at)
    counts = {
        **{key: func.count().filter(c.status == key) for key in get_args(Status)},
        **{key: func.count().filter(rating == key) for key in get_args(Priority)},
    }
    query = select(
        func.count().label("total"),
        *(expr.label(key) for key, expr in counts.items()),
        func.count().filter(finished).label("timed"),
        func.percentile_cont(0.5).within_group(duration).filter(finished).label("median"),
    ).select_from(incidents)
    if start:
        query = query.where(c.created_at >= utc(start))
    if end:
        query = query.where(c.created_at < utc(end))
    if status:
        query = query.where(c.status == status)
    if priority:
        query = query.where(rating == priority)
    async with engine.connect() as db:
        row = (await db.execute(query)).mappings().one()
    return {
        "total": row["total"],
        "by_status": {key: row[key] for key in get_args(Status)},
        "by_priority": {key: row[key] for key in get_args(Priority)},
        "timed_resolutions": row["timed"],
        "median_resolution_minutes": row["median"],
    }
