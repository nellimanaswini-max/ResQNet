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
from models.resource import allocations, resources
from schemas.auth import Registration
from services.auth import register


def test_inventory():
    tag = uuid4().hex
    emails = [f"{role}-{tag}@example.com" for role in ("operations", "citizen", "volunteer")]
    try:
        asyncio.run(flow(emails, tag), loop_factory=asyncio.SelectorEventLoop)
    finally:
        with create_engine(settings.database_url).begin() as db:
            ids = select(users.c.id).where(users.c.email.in_(emails))
            reports = select(incidents.c.id).where(incidents.c.citizen_id.in_(ids))
            for table in (allocations, assignments, events):
                db.execute(table.delete().where(table.c.incident_id.in_(reports)))
            db.execute(resources.delete().where(resources.c.depot == tag))
            db.execute(incidents.delete().where(incidents.c.citizen_id.in_(ids)))
            db.execute(users.delete().where(users.c.email.in_(emails)))


async def flow(emails, tag):
    clients = []
    try:
        for email in emails:
            client = httpx.AsyncClient(transport=httpx.ASGITransport(app=app),
                                       base_url="https://localhost/api/v1/")
            clients.append(client)
            assert (await client.get("resources")).status_code == 401
            credentials = dict(email=email, password=uuid4().hex)
            await register(Registration(display_name="Demo", **credentials), email.split("-")[0])
            token = (await client.post("auth/login", json=credentials)).json()["data"]["access_token"]
            client.headers["Authorization"] = "Bearer " + token
        ops, citizen, volunteer = clients
        stock = dict(name="Water", unit="bottles", depot=tag, on_hand=10)
        for client in (citizen, volunteer):
            assert (await client.get("resources")).status_code == 403
            assert (await client.post("resources", json=stock)).status_code == 403
        assert (await ops.post("resources", json=dict(stock, on_hand=-1))).status_code == 422
        item = (await ops.post("resources", json=stock)).json()["data"]
        assert (await ops.post("resources", json=stock)).status_code == 409
        stock_path = "resources/" + item["id"]
        request = dict(resource_id=item["id"], quantity=7, version=2)
        paths = []
        for _ in range(2):
            report = dict(category="flood", description="Demo flooding", location_label="Demo hall",
                          latitude=17, longitude=78)
            row = await citizen.post("incidents", json=report, headers={"Idempotency-Key": str(uuid4())})
            path = "incidents/" + row.json()["data"]["id"]
            paths.append(path)
            review = dict(version=1, priority="high", review_reason="Demo")
            await ops.patch(path+"/review", json=review)
        headers = [{"Idempotency-Key": str(uuid4())} for _ in paths]
        responses = await asyncio.gather(*(ops.post(p+"/allocations", json=request, headers=h)
                                           for p, h in zip(paths, headers)))
        assert sorted(r.status_code for r in responses) == [201, 409]
        i = next(i for i,r in enumerate(responses) if r.status_code == 201)
        path = paths[i]
        retry = await ops.post(path+"/allocations", json=request, headers=headers[i])
        assert retry.json() == responses[i].json()
        assert (await ops.patch(stock_path, json=dict(version=2, on_hand=6))).status_code == 409
        assert (await ops.patch(stock_path, json=dict(version=1, on_hand=15))).status_code == 409
        target = "allocations/" + retry.json()["data"]["id"]
        release = await ops.patch(target, json={"status":"released"})
        assert release.json()["data"]["resource"]["available"] == 10
        assert (await ops.patch(target, json={"status":"consumed"})).status_code == 409
        reserve = await ops.post(path+"/allocations", json=dict(request,version=4),
                                 headers={"Idempotency-Key": str(uuid4())})
        target = "allocations/" + reserve.json()["data"]["id"]
        vid = (await volunteer.get("users/me")).json()["data"]["id"]
        await volunteer.patch("volunteers/me", json={"available": True})
        task = await ops.post(path+"/assignments", json=dict(volunteer_id=vid, version=5),
                              headers={"Idempotency-Key": str(uuid4())})
        for status in ("accepted", "in_progress", "completed"):
            await volunteer.patch("assignments/"+task.json()["data"]["id"], json=dict(status=status))
        close = dict(version=9, public_summary="Done")
        blocked = await ops.patch(path+"/resolve", json=close)
        assert blocked.status_code == 409 and "reservations" in blocked.text
        used = (await ops.patch(target, json={"status":"consumed"})).json()["data"]["resource"]
        assert used["on_hand"] == used["available"] == 3 and used["reserved"] == 0
        assert (await ops.patch(path+"/resolve", json=dict(close, version=10))).status_code == 200
        assert len((await ops.get(path+"/allocations")).json()["data"]["items"]) == 2
        assert (await citizen.get(path+"/allocations")).status_code == 403
    finally:
        for client in clients:
            await client.aclose()
        await engine.dispose()
