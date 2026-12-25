import asyncio
from uuid import uuid4

import httpx
from sqlalchemy import create_engine, select

from core.config import settings
from core.database import engine
from main import app
from models.identity import users
from models.incident import events, incidents
from services.auth import register
from schemas.auth import Registration


def test_reports():
    emails = [f"incident-{uuid4()}@example.com" for _ in range(3)]
    try:
        asyncio.run(flow(emails), loop_factory=asyncio.SelectorEventLoop)
    finally:
        with create_engine(settings.database_url).begin() as db:
            owners = select(users.c.id).where(users.c.email.in_(emails))
            db.execute(events.delete().where(events.c.actor_id.in_(owners)))
            db.execute(incidents.delete().where(incidents.c.citizen_id.in_(owners)))
            db.execute(users.delete().where(users.c.email.in_(emails)))


async def flow(emails):
    data = dict(category="flood", description="Demo flooding", location_label="Sample street",
                latitude=0, longitude=0)
    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),
                                     base_url="https://localhost/api/v1/") as client:
            assert (await client.get("incidents")).status_code == 401
            for index, email in enumerate(emails):
                credentials = dict(email=email, password=uuid4().hex)
                await register(Registration(display_name="Demo", **credentials),
                               "volunteer" if index == 2 else "citizen")
                login = await client.post("auth/login", json=credentials)
                client.headers["Authorization"] = "Bearer " + login.json()["data"]["access_token"]
                if index == 2:
                    assert (await client.get("incidents")).status_code == 403
                    assert (await client.post("incidents", json=data)).status_code == 403
                    continue
                assert (await client.get("incidents")).json()["data"]["total"] == 0
                if index == 1:
                    assert (await client.get(path)).status_code == 404
                    continue
                assert (await client.post("incidents", json=data)).status_code == 422
                client.headers["Idempotency-Key"] = str(uuid4())
                for changes in [dict(latitude=91), dict(longitude=-181), dict(description="  "),
                                dict(citizen_id=str(uuid4()))]:
                    assert (await client.post("incidents", json=data | changes)).status_code == 422
                a, b = await asyncio.gather(*(client.post("incidents", json=data) for _ in range(2)))
                assert a.status_code == b.status_code == 201
                assert a.json() == b.json()
                path = "incidents/" + a.json()["data"]["id"]
                assert len((await client.get(path)).json()["data"]["events"]) == 1
                assert (await client.get("incidents")).json()["data"]["total"] == 1
                assert (await client.post("incidents", json=data | {"latitude": 1})).status_code == 409
    finally:
        await engine.dispose()
