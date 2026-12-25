import asyncio
from uuid import uuid4

import httpx
import pytest
from sqlalchemy import create_engine

from core.config import settings
from core.database import engine
from main import app
from models.identity import users
from schemas.auth import Registration
from services.auth import register


@pytest.mark.parametrize("role", ["citizen", "operations", "volunteer"])
def test_session(role):
    email = f"demo-{uuid4()}@example.com"
    try:
        asyncio.run(check_flow(email, role), loop_factory=asyncio.SelectorEventLoop)
    finally:
        with create_engine(settings.database_url).begin() as db:
            db.execute(users.delete().where(users.c.email == email))


async def check_flow(email, role):
    credentials = {"email": email, "password": uuid4().hex}
    fields = dict(credentials, display_name="Demo")
    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),
                                     base_url="https://localhost/api/v1/") as client:
            assert (await client.get("users/me")).status_code == 401
            invalid = await client.post("auth/register", json=dict(fields, role=role))
            assert invalid.status_code == 422 and credentials["password"] not in invalid.text
            if role == "citizen":
                assert (await client.post("auth/register", json=fields)).status_code == 201
                assert (await client.post("auth/register", json=fields)).status_code == 409
            else:
                await register(Registration(**fields), role)
            login = await client.post("auth/login", json=credentials)
            assert login.status_code == 200
            assert "HttpOnly" in login.headers["set-cookie"]
            first = client.cookies["refresh"]
            client.headers["Authorization"] = "Bearer " + login.json()["data"]["access_token"]
            profile = await client.get("users/me")
            assert profile.json()["data"]["role"] == role
            for target in ["citizen", "operations", "volunteer"]:
                page = await client.get("workspaces/" + target)
                assert page.status_code == (200 if target == role else 403)
            assert (await client.post("auth/refresh")).status_code == 403
            client.headers.update({"Origin": settings.cors_origins[0], "X-ResQNet": "web"})
            assert (await client.post("auth/refresh")).status_code == 200
            assert client.cookies["refresh"] != first
            assert (await client.post("auth/logout")).status_code == 200
            assert (await client.get("users/me")).status_code == 401
            assert (await client.post("auth/refresh")).status_code == 401
    finally:
        await engine.dispose()
