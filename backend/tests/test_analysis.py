import asyncio
from unittest.mock import AsyncMock
from uuid import uuid4

import httpx
import pytest
from pydantic import ValidationError
from sqlalchemy import insert, select
from sqlalchemy.ext.asyncio import create_async_engine

from core.config import settings
from models.analysis import analyses
from models.identity import users
from models.incident import incidents
from schemas.analysis import Suggestion
from services import analysis, ollama


def test_redaction_and_validation():
    cleaned = ollama.redact("Flood at demo hall. Contact demo@example.org or +91 9876543210")
    assert "Flood" in cleaned and "@" not in cleaned and "9876543210" not in cleaned
    for response in [{"priority": "urgent", "rationale": "Reason"},
                     {"priority": "high", "rationale": "  "},
                     {"priority": "high", "rationale": "Reason", "dispatch": True}]:
        with pytest.raises(ValidationError):
            Suggestion.model_validate(response)


def test_analysis_states(monkeypatch):
    asyncio.run(check_states(monkeypatch), loop_factory=asyncio.SelectorEventLoop)


async def check_states(monkeypatch):
    # Keep all fixtures uncommitted so a running development worker cannot see them.
    engine = create_async_engine(settings.database_url)
    try:
        async with engine.connect() as db:
            tx = await db.begin()

            class TestConnection:
                def begin(self):
                    return self

                async def __aenter__(self):
                    return db

                async def __aexit__(self, *args):
                    return False

            monkeypatch.setattr(analysis, "engine", TestConnection())
            owner = await db.scalar(insert(users).values(
                role="citizen", email=f"{uuid4()}@example.com", display_name="Demo",
                password_hash="unused").returning(users.c.id))
            suggestion = Suggestion(priority="high", rationale="People are trapped.")
            for outcome in ("overridden", "matched", "timeout", "late"):
                report = await db.scalar(insert(incidents).values(
                    category="flood", description="People trapped", location_label="Demo",
                    latitude=0, longitude=0, citizen_id=owner, request_key=uuid4()
                ).returning(incidents.c.id))
                await analysis.enqueue(db, report)
                job = await analysis.claim(report)
                assert job and await analysis.claim(report) is None
                mock = AsyncMock(return_value=suggestion)
                if outcome == "timeout":
                    mock.side_effect = httpx.ReadTimeout("offline")
                if outcome == "late":
                    await analysis.record_decision(db, report, "low", None)
                monkeypatch.setattr(ollama, "suggest", mock)
                await analysis.process(job)
                if outcome != "late":
                    await analysis.record_decision(db, report, "high" if outcome=="matched" else "medium",
                                                   None if outcome=="timeout" else "high")
                row = (await db.execute(select(analyses).where(
                    analyses.c.incident_id == report))).mappings().one()
                expected = {"late":"skipped","timeout":"failed"}.get(outcome,"ready")
                assert row["state"] == expected
                assert row["decision"] == (outcome if expected=="ready" else "manual")
                assert row["suggested_priority"] == ("high" if expected=="ready" else None)
                assert await db.scalar(select(incidents.c.priority).where(incidents.c.id == report)) is None
            await tx.rollback()
    finally:
        await engine.dispose()
