import asyncio
import logging
from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy import and_, func, or_, select

from core.config import settings
from core.database import engine
from models.analysis import analyses as jobs
from models.incident import incidents
from services import ollama

logger = logging.getLogger(__name__)


async def enqueue(db, incident_id):
    await db.execute(jobs.insert().values(incident_id=incident_id, model=settings.ollama_model))


async def read(incident_id):
    async with engine.connect() as db:
        row = (await db.execute(select(
            incidents.c.status, jobs.c.state, jobs.c.model, jobs.c.suggested_priority,
            jobs.c.rationale, jobs.c.attempts, jobs.c.decision
        ).select_from(incidents.outerjoin(jobs)).where(incidents.c.id == incident_id))).mappings().first()
        if not row:
            raise HTTPException(404, "Report not found.")
        return {**row, "state": row["state"] or "unavailable"}


async def retry(incident_id):
    async with engine.begin() as db:
        status = await db.scalar(select(incidents.c.status).where(
            incidents.c.id == incident_id).with_for_update())
        if not status:
            raise HTTPException(404, "Report not found.")
        if status != "reported":
            raise HTTPException(409, "This report has already been reviewed.")
        state = await db.scalar(select(jobs.c.state).where(
            jobs.c.incident_id == incident_id).with_for_update())
        if state is None:
            await enqueue(db, incident_id)
        elif state == "failed":
            await db.execute(jobs.update().where(jobs.c.incident_id == incident_id)
                             .values(state="queued", model=settings.ollama_model))
        else:
            raise HTTPException(409, "Analysis already requested.")
    return {"state": "queued"}


async def record_decision(db, incident_id, priority, displayed):
    job = (await db.execute(select(jobs).where(
        jobs.c.incident_id == incident_id).with_for_update())).mappings().first()
    if not job:
        return
    decision = "manual"
    if job["state"] == "ready" and displayed == job["suggested_priority"]:
        decision = "matched" if priority == displayed else "overridden"
    state = "skipped" if job["state"] in ("queued", "running") else job["state"]
    await db.execute(jobs.update().where(jobs.c.id == job["id"]).values(decision=decision, state=state))


async def claim(incident_id=None):
    stale = func.now() - timedelta(seconds=settings.ollama_timeout_seconds + 30)
    query = select(jobs.c.id, jobs.c.model, jobs.c.attempts, incidents.c.description,
                   incidents.c.category).join(incidents).where(
        incidents.c.status == "reported",
        or_(jobs.c.state == "queued", and_(jobs.c.state == "running", jobs.c.updated_at < stale))
    ).order_by(jobs.c.updated_at).limit(1).with_for_update(of=jobs, skip_locked=True)
    if incident_id is not None:
        query = query.where(jobs.c.incident_id == incident_id)
    async with engine.begin() as db:
        job = (await db.execute(query)).mappings().first()
        if not job:
            return None
        attempt = job["attempts"] + 1
        await db.execute(jobs.update().where(jobs.c.id == job["id"]).values(
            state="running", attempts=attempt))
        return {**job, "attempts": attempt}


async def process(job):
    try:
        suggestion = await ollama.suggest(job)
        fields = dict(state="ready", suggested_priority=suggestion.priority,
                      rationale=suggestion.rationale)
    except Exception as exc:
        logger.warning("Analysis unavailable (%s)", type(exc).__name__)
        fields = dict(state="failed")
    async with engine.begin() as db:
        await db.execute(jobs.update().where(
            jobs.c.id == job["id"], jobs.c.state == "running",
            jobs.c.attempts == job["attempts"]).values(**fields))


async def worker():
    while True:
        try:
            job = await claim()
            if job:
                await process(job)
                continue
        except Exception as exc:
            logger.warning("Analysis worker paused (%s)", type(exc).__name__)
            await asyncio.sleep(5)
        await asyncio.sleep(2)
