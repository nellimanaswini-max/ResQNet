import asyncio
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import httpx
from sqlalchemy import create_engine, select

from core.config import settings
from core.database import engine
from main import app
from models.identity import users
from models.incident import incidents
from schemas.auth import Registration
from services.auth import register


def test_analytics():
    tag = uuid4().hex
    emails = [f"{role}-{tag}@example.com" for role in ("operations", "citizen", "volunteer")]
    try:
        asyncio.run(check_summary(emails), loop_factory=asyncio.SelectorEventLoop)
    finally:
        with create_engine(settings.database_url).begin() as db:
            ids = select(users.c.id).where(users.c.email.in_(emails))
            db.execute(incidents.delete().where(incidents.c.citizen_id.in_(ids)))
            db.execute(users.delete().where(users.c.email.in_(emails)))


async def check_summary(emails):
    url = "/api/v1/analytics/summary"
    start = datetime(2001, 3, 4, tzinfo=timezone.utc)
    end = start + timedelta(days=1)
    window = {"from": start.isoformat(), "to": end.isoformat()}
    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),
                                     base_url="https://localhost") as client:
            assert (await client.get(url)).status_code == 401
            for email in reversed(emails):
                role = email.split("-")[0]
                credentials = dict(email=email, password=uuid4().hex)
                await register(Registration(display_name="Test", **credentials), role)
                response = await client.post("/api/v1/auth/login", json=credentials)
                client.headers["Authorization"] = "Bearer " + response.json()["data"]["access_token"]
                if role != "operations":
                    assert (await client.get(url)).status_code == 403
            async with engine.begin() as db:
                citizen = await db.scalar(select(users.c.id).where(users.c.email == emails[1]))
                for minute, priority, elapsed in [
                    (-1, "low", 7), (0, "high", 10), (1, None, None),
                    (2, "high", 20), (1439, "critical", 60), (1440, "medium", 100),
                ]:
                    created = start + timedelta(minutes=minute)
                    await db.execute(incidents.insert().values(
                        citizen_id=citizen, request_key=uuid4(), created_at=created,
                        category="other", description="Analytics fixture", location_label="Demo",
                        latitude=0, longitude=0, priority=priority,
                        status="resolved" if elapsed else "reported",
                        resolved_at=created + timedelta(minutes=elapsed) if elapsed else None))
            async def read(**filters):
                response = await client.get(url, params=window | filters)
                assert response.status_code == 200, response.text
                return response.json()["data"]
            data = await read()
            assert data["total"] == 4
            assert data["by_status"]["resolved"] == data["timed_resolutions"] == 3
            assert sum(data["by_status"].values()) == sum(data["by_priority"].values()) == 4
            assert data["by_priority"]["unrated"] == 1
            assert data["median_resolution_minutes"] == 20
            assert (await read(priority="high"))["median_resolution_minutes"] == 15
            assert (await read(status="reported"))["median_resolution_minutes"] is None
            assert (await read(priority="medium"))["total"] == 0
            assert (await read(priority="unrated", status="reported"))["total"] == 1
            assert (await client.get(url, params={"from":end.isoformat(),"to":start.isoformat()})).status_code == 422
    finally:
        await engine.dispose()
