"""Regression test for POST /api/auth/demo returning 200 with Coach role."""

from fastapi.testclient import TestClient

from app.main import app
from app.schema import PlayerRole


def test_post_auth_demo_returns_coach_member_and_token():
    with TestClient(app) as client:
        resp = client.post("/api/auth/demo")
        assert resp.status_code == 200, resp.text
        data = resp.json()
        assert data["status"] == "ok"
        assert data["is_demo"] is True
        assert isinstance(data.get("token"), str) and len(data["token"]) > 0
        assert data["member"]["role"] == PlayerRole.COACH.value
