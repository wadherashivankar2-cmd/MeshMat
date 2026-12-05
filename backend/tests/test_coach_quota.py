"""Tests for POST /api/simulate/coach quota enforcement, validation, and persona defaults."""

from concurrent.futures import ThreadPoolExecutor
import socket
import sys
from pathlib import Path
from typing import Any, Dict, List

import httpx
import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402
from app.relate_client import get_relate_client  # noqa: E402
from app.routes import simulate as simulate_route  # noqa: E402
from app.routes.deps import get_access_service  # noqa: E402
from app.services.access import AccessService, AccessStore  # noqa: E402


class _FakeRelateClient:
    def connect(self) -> None:
        return None

    def close(self) -> None:
        return None

    def execute(self, *args: Any, **kwargs: Any) -> List[Dict[str, Any]]:
        return []


@pytest.fixture(autouse=True)
def block_real_network(monkeypatch: pytest.MonkeyPatch) -> None:
    """Fail immediately if any real socket or external HTTP connection is attempted."""
    import threading

    _in_socketpair = threading.local()
    orig_connect = socket.socket.connect
    orig_socketpair = socket.socketpair

    def _safe_socketpair(*args: Any, **kwargs: Any):
        _in_socketpair.active = True
        try:
            return orig_socketpair(*args, **kwargs)
        finally:
            _in_socketpair.active = False

    def _blocked_connect(self: socket.socket, *args: Any, **kwargs: Any) -> None:
        if getattr(_in_socketpair, "active", False):
            return orig_connect(self, *args, **kwargs)
        raise RuntimeError("Real network/socket connection is forbidden in tests")

    def _blocked(*args: Any, **kwargs: Any) -> None:
        raise RuntimeError("Real network/socket connection is forbidden in tests")

    monkeypatch.setattr(socket, "socketpair", _safe_socketpair)
    monkeypatch.setattr(socket.socket, "connect", _blocked_connect)
    monkeypatch.setattr(socket, "create_connection", _blocked)
    monkeypatch.setattr(httpx.HTTPTransport, "handle_request", _blocked)
    monkeypatch.setattr(httpx.AsyncHTTPTransport, "handle_async_request", _blocked)


@pytest.fixture()
def coach_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Provide isolated tmp_path SQLite AccessService, fake LLM counter, and TestClient."""
    db_file = tmp_path / "test_access.db"
    store = AccessStore(db_path=str(db_file))
    access_service = AccessService(store=store)

    monkeypatch.setenv("GROQ_API_KEY", "test-mock-key-only")
    monkeypatch.delenv("GROQ_API_KEYS", raising=False)
    monkeypatch.delenv("COACH_GLOBAL_DAILY_LIMIT", raising=False)

    llm_calls = {"count": 0}

    def _fake_llm(**kwargs: Any):
        llm_calls["count"] += 1
        return (
            f"{kwargs.get('manager_name', 'AI Coach')}: Tactical Note",
            ["1. Keep shape.", "2. Press the ball.", "3. Attack space."],
        )

    monkeypatch.setattr(simulate_route, "_call_groq_coach_llm", _fake_llm)

    fake_relate = _FakeRelateClient()
    monkeypatch.setattr("app.main.get_relate_client", lambda: fake_relate)
    app.dependency_overrides[get_access_service] = lambda: access_service
    app.dependency_overrides[get_relate_client] = lambda: fake_relate
    try:
        yield TestClient(app), store, llm_calls
    finally:
        app.dependency_overrides.clear()


def test_per_ip_daily_limit_and_llm_call_count(coach_env) -> None:
    """(a) 5 requests succeed, 6th gets 429 daily_limit_reached, fake LLM called 5 times."""
    client, _, llm_calls = coach_env
    headers = {"X-Forwarded-For": "10.0.0.1"}

    for i in range(5):
        resp = client.post("/api/simulate/coach", json={"query": f"Question {i}"}, headers=headers)
        assert resp.status_code == 200
        assert resp.json()["quota"]["remaining"] == 4 - i

    sixth = client.post("/api/simulate/coach", json={"query": "Question 6"}, headers=headers)
    assert sixth.status_code == 429
    assert sixth.json() == {"detail": "daily_limit_reached", "remaining": 0, "limit": 5}
    assert llm_calls["count"] == 5


def test_different_client_ip_has_own_counter(coach_env) -> None:
    """(b) A different client IP has its own independent daily counter."""
    client, _, llm_calls = coach_env

    for _ in range(5):
        resp = client.post(
            "/api/simulate/coach",
            json={"query": "Break low block"},
            headers={"X-Forwarded-For": "10.0.0.2"},
        )
        assert resp.status_code == 200

    blocked = client.post(
        "/api/simulate/coach",
        json={"query": "One more"},
        headers={"X-Forwarded-For": "10.0.0.2"},
    )
    assert blocked.status_code == 429

    other_ip = client.post(
        "/api/simulate/coach",
        json={"query": "Fresh IP query"},
        headers={"X-Forwarded-For": "10.0.0.3"},
    )
    assert other_ip.status_code == 200
    assert other_ip.json()["quota"]["remaining"] == 4
    assert llm_calls["count"] == 6


def test_global_daily_cap_reached(coach_env, monkeypatch: pytest.MonkeyPatch) -> None:
    """(c) Global cap reached -> 429 coach_busy, zero extra LLM calls."""
    client, _, llm_calls = coach_env
    monkeypatch.setenv("COACH_GLOBAL_DAILY_LIMIT", "2")

    r1 = client.post("/api/simulate/coach", json={"query": "Q1"}, headers={"X-Forwarded-For": "10.0.1.1"})
    r2 = client.post("/api/simulate/coach", json={"query": "Q2"}, headers={"X-Forwarded-For": "10.0.1.2"})
    assert r1.status_code == 200
    assert r2.status_code == 200

    r3 = client.post("/api/simulate/coach", json={"query": "Q3"}, headers={"X-Forwarded-For": "10.0.1.3"})
    assert r3.status_code == 429
    assert r3.json() == {"detail": "coach_busy"}
    assert llm_calls["count"] == 2


def test_quota_db_error_fails_closed(coach_env, monkeypatch: pytest.MonkeyPatch) -> None:
    """(d) Quota DB error -> 503 coach_unavailable, zero LLM calls."""
    client, store, llm_calls = coach_env

    def _broken_conn():
        raise RuntimeError("sqlite disk I/O error")

    monkeypatch.setattr(store, "get_connection", _broken_conn)

    resp = client.post("/api/simulate/coach", json={"query": "How to press?"})
    assert resp.status_code == 503
    assert resp.json() == {"detail": "coach_unavailable"}
    assert llm_calls["count"] == 0


def test_missing_llm_key_returns_503_without_consuming_quota(
    coach_env, monkeypatch: pytest.MonkeyPatch
) -> None:
    """(e) Missing key -> 503 coach_unavailable, quota not consumed."""
    client, store, llm_calls = coach_env
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    monkeypatch.delenv("GROQ_API_KEYS", raising=False)

    resp = client.post(
        "/api/simulate/coach",
        json={"query": "How to counter?"},
        headers={"X-Forwarded-For": "10.0.2.1"},
    )
    assert resp.status_code == 503
    assert resp.json() == {"detail": "coach_unavailable"}
    assert llm_calls["count"] == 0

    # Verify quota was NOT consumed by restoring key and checking remaining == 4
    monkeypatch.setenv("GROQ_API_KEY", "test-mock-key-only")
    ok = client.post(
        "/api/simulate/coach",
        json={"query": "How to counter?"},
        headers={"X-Forwarded-For": "10.0.2.1"},
    )
    assert ok.status_code == 200
    assert ok.json()["quota"]["remaining"] == 4


def test_query_validation_empty_and_too_long(coach_env) -> None:
    """(f) 301-character query -> 422, empty query -> 422, zero LLM calls."""
    client, _, llm_calls = coach_env

    long_resp = client.post("/api/simulate/coach", json={"query": "a" * 301})
    assert long_resp.status_code == 422

    empty_resp = client.post("/api/simulate/coach", json={"query": "   "})
    assert empty_resp.status_code == 422

    assert llm_calls["count"] == 0


def test_default_persona_ai_coach_and_ai_generated_flag(coach_env) -> None:
    """(g) Default persona is 'AI Coach' and ai_generated is True."""
    client, _, llm_calls = coach_env

    resp = client.post("/api/simulate/coach", json={"query": "How to build from the back?"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["coach"] == "AI Coach"
    assert data["ai_generated"] is True
    assert llm_calls["count"] == 1


def test_concurrent_requests_for_last_slot(coach_env) -> None:
    """(h) Two concurrent requests for the last slot: exactly one succeeds."""
    client, _, llm_calls = coach_env
    headers = {"X-Forwarded-For": "10.0.3.1"}

    for i in range(4):
        r = client.post("/api/simulate/coach", json={"query": f"Warmup {i}"}, headers=headers)
        assert r.status_code == 200

    def _send_last(idx: int) -> int:
        thread_client = TestClient(app)
        r = thread_client.post("/api/simulate/coach", json={"query": f"Race {idx}"}, headers=headers)
        return r.status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        statuses = list(pool.map(_send_last, [1, 2]))

    assert sorted(statuses) == [200, 429]
    assert llm_calls["count"] == 5
