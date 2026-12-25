import asyncio
from uuid import uuid4

import httpx
from sqlalchemy import create_engine

from core.config import settings
from core.database import engine
from main import app
from models.identity import users
from routers.auth import identity
from schemas.auth import Registration
from services.auth import register


def test_volunteer_review():
    emails = [f"{uuid4()}@example.com" for _ in range(3)]
    try:
        asyncio.run(review(emails), loop_factory=asyncio.SelectorEventLoop)
    finally:
        with create_engine(settings.database_url).begin() as db:
            db.execute(users.delete().where(users.c.email.in_(emails)))


async def review(emails):
    password = uuid4().hex
    queue = "admin/applications"
    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),
                                     base_url="https://localhost/api/v1/") as client:
            assert (await client.get(queue)).status_code == 401
            staff = Registration(display_name="Staff", email=emails[0], password=password)
            await register(staff, "operations")
            login = await client.post("auth/login", json=dict(email=emails[0], password=password))
            client.headers["Authorization"] = "Bearer " + login.json()["data"]["access_token"]
            assert (await client.get(queue)).status_code == 403
            assert (await client.patch(f"{queue}/{uuid4()}/approve")).status_code == 403
            for email, decision in zip(emails[1:], ["approve", "decline"]):
                credentials = dict(email=email, password=password)
                fields = dict(credentials, display_name="Applicant")
                for path in ["auth/register", "auth/volunteer"]:
                    assert (await client.post(path, json=dict(fields, owner=True))).status_code == 422
                response = await client.post("auth/volunteer", json=fields)
                assert response.status_code == 201 and not response.cookies
                blocked = await client.post("auth/login", json=credentials)
                assert blocked.status_code == 403 and not blocked.cookies
                app.dependency_overrides[identity] = lambda: {"role": "operations", "owner": True}
                try:
                    rows = (await client.get(queue)).json()["data"]
                    row = next(r for r in rows if r["email"] == email)
                    assert "password_hash" not in row
                    url = f"{queue}/{row['id']}/{decision}"
                    assert (await client.patch(url)).status_code == 200
                    assert (await client.patch(url)).status_code == 409
                finally:
                    del app.dependency_overrides[identity]
                result = await client.post("auth/login", json=credentials)
                if decision == "approve":
                    user = result.json()["data"]["user"]
                    assert user["role"] == "volunteer" and not user["owner"]
                    client.headers["Authorization"] = "Bearer " + result.json()["data"]["access_token"]
                    assert (await client.get(queue)).status_code == 403
                else:
                    assert result.status_code == 403 and not result.cookies
    finally:
        await engine.dispose()
