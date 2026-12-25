import asyncio
from unittest.mock import AsyncMock
from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from starlette.websockets import WebSocketDisconnect

from core.config import settings
from core.database import engine
from main import app
from models.identity import users
from models.incident import events, incidents
from schemas.auth import Registration
from services import live
from services.auth import register


def test_ws_rejects_untrusted_origins_and_invalid_credentials(monkeypatch):
    monkeypatch.setattr("main.worker", AsyncMock())
    monkeypatch.setattr("main.listen", AsyncMock())
    with TestClient(app) as client:
        with pytest.raises(WebSocketDisconnect):
            with client.websocket_connect("/api/v1/ws", headers={"origin":"https://invalid.example"}):
                pass
        with client.websocket_connect("/api/v1/ws", headers={"origin":settings.cors_origins[0]}) as ws:
            ws.send_json({"access_token":"invalid"})
            with pytest.raises(WebSocketDisconnect) as closed:
                ws.receive_json()
            assert closed.value.code == 4401
    assert not live.streams


def test_routing():
    with live.subscribe({"id":"a","role":"citizen"}) as a, live.subscribe(
        {"id":"b","role":"volunteer"}
    ) as b:
        live.broadcast("b", "assignment.updated")
        assert a.empty() and b.get_nowait() == "assignment.updated"
        live.broadcast("operations", "incident.updated")
        assert a.empty() and b.empty()


def test_inbox():
    tag = uuid4().hex
    emails = [f"{role}-{tag}@example.com" for role in ("operations", "citizen", "volunteer")]
    try:
        asyncio.run(flow(emails), loop_factory=asyncio.SelectorEventLoop)
    finally:
        with create_engine(settings.database_url).begin() as db:
            ids = select(users.c.id).where(users.c.email.in_(emails))
            db.execute(events.delete().where(events.c.actor_id.in_(ids)))
            db.execute(incidents.delete().where(incidents.c.citizen_id.in_(ids)))
            db.execute(users.delete().where(users.c.email.in_(emails)))


async def flow(emails):
    clients = []
    try:
        for email in emails:
            client = httpx.AsyncClient(transport=httpx.ASGITransport(app=app),
                                       base_url="https://localhost/api/v1/")
            clients.append(client)
            assert (await client.get("notifications")).status_code == 401
            credentials = dict(email=email, password=uuid4().hex)
            await register(Registration(display_name="Demo", **credentials), email.split("-")[0])
            token = (await client.post("auth/login", json=credentials)).json()["data"]["access_token"]
            client.headers["Authorization"] = "Bearer " + token
        ops, citizen, volunteer = clients
        report = dict(category="other", description="Demo report", location_label="Demo hall",
                      latitude=17, longitude=78)
        key = {"Idempotency-Key":str(uuid4())}
        for _ in range(2):
            result = await citizen.post("incidents", json=report, headers=key)
            incident_id = result.json()["data"]["id"]
        inbox = (await ops.get("notifications?unread=true")).json()["data"]
        assert inbox["unread_count"] == 1 and inbox["items"][0]["incident_id"] == incident_id
        path = "notifications/"+inbox["items"][0]["id"]
        assert (await citizen.patch(path,json={"read":True})).status_code == 404
        first = await ops.patch(path,json={"read":True})
        assert first.json() == (await ops.patch(path,json={"read":True})).json()
        assert (await ops.get("notifications?unread=true")).json()["data"]["items"] == []
        await ops.patch("incidents/"+incident_id+"/review",
                        json=dict(priority="medium", review_reason="private", version=1))
        notes = await citizen.get("notifications")
        assert notes.json()["data"]["unread_count"] == 1 and "private" not in notes.text
        assert (await volunteer.get("notifications")).json()["data"]["unread_count"] == 1
        await citizen.patch("notifications",json={"read":True})
        assert (await citizen.get("notifications")).json()["data"]["unread_count"] == 0
    finally:
        for client in clients:
            await client.aclose()
