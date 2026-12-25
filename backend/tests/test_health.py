from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient

from main import app
from services import health


@pytest.mark.parametrize("ready,code", [(True, 200), (False, 503)])
def test_health(monkeypatch, ready, code):
    monkeypatch.setattr("main.listen", AsyncMock())
    monkeypatch.setattr("main.worker", AsyncMock())
    monkeypatch.setattr(health, "ready", AsyncMock(return_value=ready))
    with TestClient(app) as client:
        result = client.get("/api/v1/health", headers={"Origin": "http://localhost:3000"})
        assert result.status_code == code
        assert result.json()["success"] is ready
        assert result.headers["access-control-allow-origin"] == "http://localhost:3000"
