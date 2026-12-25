import asyncio
from uuid import uuid4

import httpx
from sqlalchemy import create_engine, select

from core.config import settings
from core.database import engine
from main import app
from models.assignment import assignments
from models.identity import users
from models.incident import events, incidents
from schemas.auth import Registration
from services.auth import register


def test_dispatch():
    emails = [f"dispatch-{uuid4()}@example.com" for _ in range(4)]
    try:
        asyncio.run(flow(emails), loop_factory=asyncio.SelectorEventLoop)
    finally:
        with create_engine(settings.database_url).begin() as db:
            ids = select(users.c.id).where(users.c.email.in_(emails))
            reports = select(incidents.c.id).where(incidents.c.citizen_id.in_(ids))
            db.execute(assignments.delete().where(assignments.c.incident_id.in_(reports)))
            db.execute(events.delete().where(events.c.incident_id.in_(reports)))
            db.execute(incidents.delete().where(incidents.c.citizen_id.in_(ids)))
            db.execute(users.delete().where(users.c.email.in_(emails)))


async def flow(emails):
    clients = []
    try:
        for role, email in zip(["citizen","operations","volunteer","volunteer"], emails):
            client = httpx.AsyncClient(transport=httpx.ASGITransport(app=app),
                                       base_url="https://localhost/api/v1/")
            clients.append(client)
            fields = dict(email=email, password=uuid4().hex)
            await register(Registration(display_name="Test", **fields), role)
            logged = (await client.post("auth/login", json=fields)).json()["data"]
            client.headers["Authorization"] = "Bearer " + logged["access_token"]
        citizen, ops, volunteer, other = clients
        vid = (await volunteer.get("users/me")).json()["data"]["id"]
        assert (await citizen.get("operations/queue")).status_code == 403
        assert (await volunteer.get("operations/queue")).status_code == 403
        report = dict(category="flood", description="Demo flooding", location_label="Demo hall",
                      latitude=17, longitude=78)
        paths = []
        for _ in range(2):
            response = await citizen.post("incidents", json=report, headers={"Idempotency-Key": str(uuid4())})
            path = "incidents/" + response.json()["data"]["id"]
            paths.append(path)
            review = dict(version=1, priority="high", review_reason="private note")
            assert (await citizen.get(path+"/analysis")).status_code == 403
            assert (await volunteer.post(path+"/analysis")).status_code == 403
            assert (await ops.get(path+"/analysis")).status_code == 200
            assert (await citizen.patch(path+"/review", json=review)).status_code == 403
            assert path.split("/")[-1] in (await volunteer.get("assignments")).text
            assert (await ops.patch(path+"/review", json=review)).status_code == 200
            assert (await ops.patch(path+"/review", json=review)).status_code == 409
            assert "private note" not in (await citizen.get(path)).text
            assert (await ops.get(path+"/analysis")).json()["data"]["decision"] == "manual"
            assert (await ops.post(path+"/analysis")).status_code == 409
        assert (await citizen.get("assignments")).status_code == 403
        assert (await volunteer.patch("volunteers/me", json={"available": True})).status_code == 200
        assert vid in (await ops.get("operations/queue")).text
        headers = [{"Idempotency-Key": str(uuid4())} for _ in paths]
        offer = dict(volunteer_id=vid, version=2)
        responses = await asyncio.gather(*(ops.post(path+"/assignments", json=offer, headers=h)
                                           for path, h in zip(paths, headers)))
        assert sorted(r.status_code for r in responses) == [201, 409]
        idx = next(i for i,r in enumerate(responses) if r.status_code == 201)
        path = paths[idx]
        retry = await ops.post(path+"/assignments", json=offer, headers=headers[idx])
        assert retry.json() == responses[idx].json()
        close = dict(version=3, public_summary="Done")
        assert (await ops.patch(path+"/resolve", json=close)).status_code == 403
        task = "assignments/" + retry.json()["data"]["id"]
        assert (await other.patch(task, json={"status":"accepted"})).status_code == 404
        assert (await volunteer.patch(task, json={"status":"completed"})).status_code == 409
        assert (await volunteer.patch(task, json={"status":"declined"})).status_code == 200
        assert (await citizen.get(path)).json()["data"]["status"] == "reviewed"
        response = await ops.post(path+"/assignments", json=dict(offer, version=4),
                                  headers={"Idempotency-Key": str(uuid4())})
        task = "assignments/" + response.json()["data"]["id"]
        for state in ("accepted", "in_progress", "completed"):
            result = await volunteer.patch(task, json={"status":state})
            assert result.status_code == 200
            version = result.json()["data"]["incident"]["version"]
            if state == "in_progress":
                assert (await ops.patch(path+"/resolve", json=dict(close, version=version))).status_code == 403
        assert "location_label" not in (await volunteer.get("assignments")).text
        assert (await citizen.patch(path+"/resolve", json=dict(close, version=version))).status_code == 200
        final = (await citizen.get(path)).json()["data"]
        assert final["status"] == "resolved" and final["events"][-1]["public_message"] == "Done"
        report.update(latitude=17.123456, longitude=78.234567)
        response = await citizen.post("incidents", json=report, headers={"Idempotency-Key": str(uuid4())})
        uid = response.json()["data"]["id"]
        board = (await volunteer.get("assignments")).json()["data"]["opportunities"]
        item = next(i for i in board if i["id"] == uid)
        assert item["latitude"] == 17.12 and item["longitude"] == 78.23
        assert not {"review_reason", "location_label", "citizen_id"}.intersection(item)
        url = f"opportunities/{uid}/claim"
        assert (await citizen.post(url, json={"version":1})).status_code == 403
        results = await asyncio.gather(*(c.post(url, json={"version":1}) for c in [volunteer, other]))
        assert all(r.status_code == 200 for r in results)
        assert (await volunteer.post(url, json={"version":1})).status_code == 409
        task = "assignments/" + results[0].json()["data"]["id"]
        comment = {"message":"Delivered supplies"}
        assert (await other.post(task+"/comments", json=comment)).status_code == 404
        assert (await volunteer.post(task+"/comments", json=comment)).status_code == 200
        assert "Delivered supplies" in (await other.get("assignments")).text
        assert "Delivered supplies" in (await citizen.get("incidents/"+uid)).text
        for state in ["in_progress","completed"]:
            assert (await volunteer.patch(task, json={"status":state})).status_code == 200
        assert (await citizen.get("incidents/"+uid)).json()["data"]["status"] != "resolved"
        assert (await citizen.patch(f"incidents/{uid}/resolve",json=close)).status_code == 200
        assert (await volunteer.post(task+"/comments", json=comment)).status_code == 409
        assert (await other.get("assignments")).json()["data"]["items"][0]["status"] == "closed"
    finally:
        for client in clients:
            await client.aclose()
        await engine.dispose()
