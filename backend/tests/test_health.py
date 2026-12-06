from fastapi.testclient import TestClient
from app.main import app


def test_health():
    with TestClient(app) as client:
        response = client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert data["graph"]["backend"] == "relate_local"
        assert data["graph"]["connected"] is True
        assert isinstance(data["graph"]["node_count_check"], int)
        assert data["graph"]["node_count_check"] > 0


def test_api_health():
    with TestClient(app) as client:
        response = client.get("/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert data["graph"]["backend"] == "relate_local"
        assert data["graph"]["connected"] is True
        assert isinstance(data["graph"]["node_count_check"], int)
        assert data["graph"]["node_count_check"] > 0
