import asyncio
from uuid import uuid4

import httpx
from sqlalchemy import create_engine

from core.config import settings
from core.database import engine
from main import app
from models.identity import users
from models.shelter import shelters
from schemas.auth import Registration
from services.auth import register


def test_shelter_lifecycle():
    tag = uuid4().hex
    emails = [f"{role}-{tag}@example.com" for role in ("operations", "citizen", "volunteer")]
    try:
        asyncio.run(lifecycle(emails, tag), loop_factory=asyncio.SelectorEventLoop)
    finally:
        with create_engine(settings.database_url).begin() as db:
            db.execute(shelters.delete().where(shelters.c.name == tag))
            db.execute(users.delete().where(users.c.email.in_(emails)))


async def lifecycle(emails, tag):
    clients = []
    try:
        for email in emails:
            client = httpx.AsyncClient(transport=httpx.ASGITransport(app=app),
                                       base_url="https://localhost/api/v1/")
            clients.append(client)
            assert (await client.get("shelters")).status_code == 401
            credentials = dict(email=email, password=uuid4().hex)
            await register(Registration(display_name="Demo", **credentials), email.split("-")[0])
            token = (await client.post("auth/login", json=credentials)).json()["data"]["access_token"]
            client.headers["Authorization"] = "Bearer " + token
        ops, citizen, volunteer = clients
        site = dict(name=tag, address="Demo hall", latitude=17, longitude=78,
                    capacity=20, occupied=10, is_open=True)
        for invalid in [dict(capacity=0), dict(occupied=21), dict(occupied=-1),
                        dict(occupied=1.5), dict(latitude=91), dict(name=" ")]:
            assert (await ops.post("shelters", json=site | invalid)).status_code == 422
        created = (await ops.post("shelters", json=site)).json()["data"]
        assert created["remaining"] == 10
        path = "shelters/" + created["id"]
        for client in (citizen, volunteer):
            assert (await client.post("shelters", json=site)).status_code == 403
            assert (await client.get("shelters?include_closed=true")).status_code == 403
            assert (await client.patch(path, json=dict(version=1, occupied=0))).status_code == 403
        for invalid in [dict(capacity=8), dict(occupied=None), dict(occupied=21), {}]:
            assert (await ops.patch(path, json=dict(version=1, **invalid))).status_code == 422
        responses = await asyncio.gather(*(ops.patch(path, json=dict(version=1, occupied=n))
                                           for n in (12, 15)))
        assert sorted(r.status_code for r in responses) == [200, 409]
        full = (await ops.patch(path, json=dict(version=2, occupied=20))).json()["data"]
        assert full["remaining"] == 0 and full["updated_at"] != created["updated_at"]
        assert tag in (await citizen.get("shelters")).text
        await ops.patch(path, json=dict(version=3, is_open=False))
        assert tag not in (await citizen.get("shelters")).text
        assert tag in (await ops.get("shelters?include_closed=true")).text
        reopened = await ops.patch(path, json=dict(version=4, capacity=30, is_open=True))
        assert reopened.json()["data"]["remaining"] == 10
    finally:
        for client in clients:
            await client.aclose()
        await engine.dispose()
