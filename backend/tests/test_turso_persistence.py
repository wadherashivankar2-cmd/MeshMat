"""Tests for Turso / libSQL dual-driver adapter, SQLite fallback, and shared persistence."""

import base64
import json
import sqlite3
from typing import Any, Dict, List

import httpx
import pytest
from fastapi.testclient import TestClient

from app.db import (
    TursoConnection,
    TursoRelationalAdapter,
    get_adapter_health,
    get_db_mode,
    reset_db_adapter,
)
from app.main import app
from app.relate_client import RelateClient
from app.routes import deps
from app.services.access import AccessService, AccessStore, reset_access_store
from seed.seed_graph import seed_database


def _make_mock_turso_transport(remote_db: sqlite3.Connection) -> httpx.MockTransport:
    """In-process Hrana v2 HTTP /v2/pipeline server backed by a real SQLite connection."""
    remote_db.row_factory = sqlite3.Row

    def decode_arg(arg: Dict[str, Any]) -> Any:
        t = arg.get("type")
        if t == "null":
            return None
        if t == "integer":
            return int(arg["value"])
        if t == "float":
            return float(arg["value"])
        if t == "blob":
            return base64.b64decode(arg["base64"])
        return arg.get("value")

    def encode_cell(val: Any) -> Dict[str, Any]:
        if val is None:
            return {"type": "null"}
        if isinstance(val, bool):
            return {"type": "integer", "value": "1" if val else "0"}
        if isinstance(val, int):
            return {"type": "integer", "value": str(val)}
        if isinstance(val, float):
            return {"type": "float", "value": val}
        if isinstance(val, (bytes, bytearray)):
            return {"type": "blob", "base64": base64.b64encode(bytes(val)).decode("ascii")}
        return {"type": "text", "value": str(val)}

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/v2/pipeline"
        assert request.headers.get("Authorization") == "Bearer test-turso-token"
        body = json.loads(request.content.decode("utf-8"))
        results: List[Dict[str, Any]] = []
        baton = body.get("baton") or "baton_1"
        closed = False

        for req in body.get("requests", []):
            rtype = req.get("type")
            if rtype == "close":
                closed = True
                results.append({"type": "ok", "response": {"type": "close"}})
                continue
            if rtype == "execute":
                stmt = req["stmt"]
                sql = stmt["sql"]
                args = tuple(decode_arg(a) for a in stmt.get("args", []))
                try:
                    cur = remote_db.execute(sql, args)
                    cols = [{"name": d[0], "decltype": None} for d in (cur.description or [])]
                    rows = [[encode_cell(cell) for cell in tuple(row)] for row in cur.fetchall()]
                    if not remote_db.in_transaction:
                        remote_db.commit()
                    results.append(
                        {
                            "type": "ok",
                            "response": {
                                "type": "execute",
                                "result": {
                                    "cols": cols,
                                    "rows": rows,
                                    "affected_row_count": cur.rowcount if cur.rowcount >= 0 else 0,
                                    "last_insert_rowid": cur.lastrowid,
                                },
                            },
                        }
                    )
                except Exception as exc:
                    results.append({"type": "error", "error": {"message": str(exc)}})

        if remote_db.in_transaction and closed:
            remote_db.commit()

        return httpx.Response(
            200,
            json={
                "baton": None if closed else baton,
                "base_url": str(request.url).replace("/v2/pipeline", ""),
                "results": results,
            },
        )

    return httpx.MockTransport(handler)


def test_db_mode_defaults_to_local_sqlite(monkeypatch):
    monkeypatch.delenv("TURSO_DATABASE_URL", raising=False)
    monkeypatch.delenv("TURSO_AUTH_TOKEN", raising=False)
    reset_db_adapter()
    assert get_db_mode() == "local_sqlite"
    health = get_adapter_health()
    assert health["db_mode"] == "local_sqlite"
    assert health["relational"]["db_mode"] == "local_sqlite"
    assert health["relational"]["backend"] == "sqlite"
    reset_db_adapter()


def test_turso_connection_and_adapter_hrana_v2(monkeypatch):
    remote_sqlite = sqlite3.connect(":memory:", check_same_thread=False)
    transport = _make_mock_turso_transport(remote_sqlite)
    client = httpx.Client(
        base_url="https://meshmat-test.turso.io",
        headers={"Authorization": "Bearer test-turso-token"},
        transport=transport,
    )

    conn = TursoConnection("libsql://meshmat-test.turso.io", "test-turso-token", http_client=client)
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS items (
            id TEXT PRIMARY KEY,
            count INTEGER NOT NULL,
            label TEXT
        );
    """)
    with conn:
        conn.execute("INSERT INTO items (id, count, label) VALUES (?, ?, ?)", ("a1", 7, "5v5"))
    row = conn.execute("SELECT id, count, label FROM items WHERE id = ?", ("a1",)).fetchone()
    assert row is not None
    assert row["id"] == "a1"
    assert row[1] == 7
    assert row["label"] == "5v5"
    assert list(row.keys()) == ["id", "count", "label"]

    adapter = TursoRelationalAdapter(
        "libsql://meshmat-test.turso.io",
        "test-turso-token",
        http_client=client,
    )
    health = adapter.health()
    assert health["backend"] == "turso"
    assert health["db_mode"] == "turso"
    assert health["status"] == "ok"
    assert health["table_count"] >= 1
    conn.close()
    remote_sqlite.close()


def test_turso_mode_reported_in_health_and_readyz(monkeypatch):
    remote_sqlite = sqlite3.connect(":memory:", check_same_thread=False)
    transport = _make_mock_turso_transport(remote_sqlite)
    mock_http = httpx.Client(
        base_url="https://meshmat-test.turso.io",
        headers={"Authorization": "Bearer test-turso-token"},
        transport=transport,
    )

    monkeypatch.setenv("TURSO_DATABASE_URL", "libsql://meshmat-test.turso.io")
    monkeypatch.setenv("TURSO_AUTH_TOKEN", "test-turso-token")
    monkeypatch.setattr("app.db.adapters._get_turso_http_client", lambda _u, _t: mock_http)
    reset_db_adapter()

    try:
        with TestClient(app) as client:
            h = client.get("/health")
            assert h.status_code == 200
            h_data = h.json()
            assert h_data["db_mode"] == "turso"
            assert h_data["relational"]["backend"] == "turso"

            r = client.get("/readyz")
            assert r.status_code == 200, r.text
            r_data = r.json()
            assert r_data["status"] == "ready"
            assert r_data["db_mode"] == "turso"
    finally:
        reset_db_adapter()
        mock_http.close()
        remote_sqlite.close()


def test_shared_persistence_across_store_restart_and_replicas(tmp_path, monkeypatch):
    """Verify teams (with format), 30d tokens, chat logs, training sessions, and weaknesses persist across restarts."""
    db_file = str(tmp_path / "shared_access.db")
    graph_file = str(tmp_path / "shared_graph.rl")
    monkeypatch.setenv("ACCESS_DB_PATH", db_file)

    relate_client = RelateClient(db_path=graph_file)
    seed_database(client=relate_client, db_path=graph_file)

    # Replica 1: Create 5v5 team (gets 30d token), verify format persists
    store1 = AccessStore(db_path=db_file)
    service1 = AccessService(store=store1, relate_client=relate_client)
    team_info, member_info, code, rec_key, token = service1.create_team(
        team_name="Eastside 5s",
        owner_display_name="Coach Alex",
        format_str="5v5",
    )
    assert token.startswith("mm_30d_")
    assert team_info.format == "5v5"

    # Persist chat log, training session, and weakness via API against Replica 1
    orig_service = deps._access_service
    deps._access_service = service1
    try:
        with TestClient(app) as client:
            headers = {"Authorization": f"Bearer {token}"}

            chat_post = client.post(
                f"/api/teams/{team_info.id}/chat",
                headers=headers,
                json={"senderName": "Coach Alex", "senderRole": "owner", "text": "Press high on kick-in!"},
            )
            assert chat_post.status_code == 200

            plan_post = client.post(
                "/api/training/sessions/plan",
                headers=headers,
                json={"title": "5v5 Fixo Rotation", "targetDate": "Friday 19:00", "theme": "Diamond build-up"},
            )
            assert plan_post.status_code == 200
            plan_id = plan_post.json()["plan"]["id"]

            log_post = client.post(
                "/api/training/sessions/log",
                headers=headers,
                json={"title": "Midweek Futsal Rondo", "theme": "One-touch triangles"},
            )
            assert log_post.status_code == 200

            wk_post = client.post(
                "/api/improve/weaknesses",
                headers=headers,
                json={
                    "playerId": "ply_f5_1",
                    "playerName": "Sammy Pivo",
                    "position": "PIVO",
                    "weaknessText": "Back-to-goal reception under tight press",
                    "matchedDrillId": "press-resistance",
                    "matchedDrillTitle": "Press Resistance",
                },
            )
            assert wk_post.status_code == 200
            wk_id = wk_post.json()["weakness"]["id"]

        # Simulate container restart / Replica 2 pointing to same DB file
        store2 = AccessStore(db_path=db_file)
        service2 = AccessService(store=store2, relate_client=relate_client)
        deps._access_service = service2

        verified = service2.verify_session(token)
        assert verified.team_id == team_info.id
        assert verified.format == "5v5"
        reloaded_team = service2.get_team_info(team_info.id)
        assert reloaded_team is not None
        assert reloaded_team["format"] == "5v5"

        with TestClient(app) as client2:
            headers = {"Authorization": f"Bearer {token}"}

            me_resp = client2.get("/api/auth/me", headers=headers)
            assert me_resp.status_code == 200
            assert me_resp.json()["team"]["format"] == "5v5"

            chat_get = client2.get(f"/api/teams/{team_info.id}/chat", headers=headers)
            assert chat_get.status_code == 200
            msgs = chat_get.json()["messages"]
            assert any(m["text"] == "Press high on kick-in!" for m in msgs)

            sess_get = client2.get("/api/training/sessions", headers=headers)
            assert sess_get.status_code == 200
            sess_data = sess_get.json()
            assert any(p["id"] == plan_id for p in sess_data["upcoming"])
            assert any(c["title"] == "Midweek Futsal Rondo" for c in sess_data["completed"])

            wk_get = client2.get("/api/improve/weaknesses", headers=headers)
            assert wk_get.status_code == 200
            assert any(w["id"] == wk_id for w in wk_get.json()["weaknesses"])

            # Patch status on Replica 2
            wk_patch = client2.patch(
                f"/api/improve/weaknesses/{wk_id}",
                headers=headers,
                json={"status": "resolved"},
            )
            assert wk_patch.status_code == 200
            wk_get2 = client2.get("/api/improve/weaknesses", headers=headers)
            matched = next(w for w in wk_get2.json()["weaknesses"] if w["id"] == wk_id)
            assert matched["status"] == "resolved"
    finally:
        deps._access_service = orig_service
        reset_access_store()
        relate_client.close()


def test_all_relational_tables_execute_over_turso_hrana(tmp_path, monkeypatch):
    """Confirm teams(format), sessions, chat, weekly_logs, training_sessions, weaknesses, and coach_quota run on Turso Hrana."""
    remote_sqlite = sqlite3.connect(":memory:", check_same_thread=False)
    transport = _make_mock_turso_transport(remote_sqlite)
    mock_http = httpx.Client(
        base_url="https://meshmat-test.turso.io",
        headers={"Authorization": "Bearer test-turso-token"},
        transport=transport,
    )

    monkeypatch.setenv("TURSO_DATABASE_URL", "libsql://meshmat-test.turso.io")
    monkeypatch.setenv("TURSO_AUTH_TOKEN", "test-turso-token")
    monkeypatch.setattr("app.db.adapters._get_turso_http_client", lambda _u, _t: mock_http)
    reset_db_adapter()

    graph_file = str(tmp_path / "turso_graph.rl")
    relate_client = RelateClient(db_path=graph_file)
    seed_database(client=relate_client, db_path=graph_file)

    store = AccessStore()
    assert store.db_mode == "turso"
    service = AccessService(store=store, relate_client=relate_client)

    orig_service = deps._access_service
    deps._access_service = service
    try:
        team_info, _, _, _, token = service.create_team(
            team_name="Turso 7s",
            owner_display_name="Coach Sam",
            format_str="7v7",
        )
        assert team_info.format == "7v7"

        with TestClient(app) as client:
            headers = {"Authorization": f"Bearer {token}"}
            assert client.post(
                f"/api/teams/{team_info.id}/chat",
                headers=headers,
                json={"senderName": "Coach Sam", "senderRole": "owner", "text": "Hold diamond shape"},
            ).status_code == 200
            assert client.post(
                f"/api/teams/{team_info.id}/weekly-logs",
                headers=headers,
                json={"authorName": "Coach Sam", "authorRole": "owner", "weekLabel": "W1", "focusArea": "Pressing"},
            ).status_code == 200
            assert client.post(
                "/api/training/sessions/plan",
                headers=headers,
                json={"title": "7v7 Build", "targetDate": "Saturday 09:00", "theme": "Width"},
            ).status_code == 200
            assert client.post(
                "/api/improve/weaknesses",
                headers=headers,
                json={
                    "playerId": "ply_7_1",
                    "playerName": "Leo",
                    "position": "CM",
                    "weaknessText": "Scanning before receiving",
                    "matchedDrillId": "rondo-scan",
                    "matchedDrillTitle": "Rondo Scan",
                },
            ).status_code == 200

            from app.services.coach_quota import consume_coach_quota

            remaining, limit = consume_coach_quota("10.0.0.1", service)
            assert limit == 5
            assert remaining == 4
    finally:
        deps._access_service = orig_service
        reset_access_store()
        reset_db_adapter()
        relate_client.close()
        mock_http.close()
        remote_sqlite.close()


def test_render_startup_warning_when_local_sqlite(monkeypatch, caplog):
    """Log clear startup warning when RENDER=true and db_mode == 'local_sqlite'."""
    monkeypatch.setenv("RENDER", "true")
    monkeypatch.delenv("TURSO_DATABASE_URL", raising=False)
    monkeypatch.delenv("TURSO_AUTH_TOKEN", raising=False)
    reset_db_adapter()

    with caplog.at_level("WARNING", logger="meshmat"):
        with TestClient(app):
            pass

    assert any("RENDER=true" in rec.message and "local_sqlite" in rec.message for rec in caplog.records)

    caplog.clear()
    remote_sqlite = sqlite3.connect(":memory:", check_same_thread=False)
    mock_http = httpx.Client(
        base_url="https://meshmat-test.turso.io",
        headers={"Authorization": "Bearer test-turso-token"},
        transport=_make_mock_turso_transport(remote_sqlite),
    )
    monkeypatch.setenv("TURSO_DATABASE_URL", "libsql://meshmat-test.turso.io")
    monkeypatch.setenv("TURSO_AUTH_TOKEN", "test-turso-token")
    monkeypatch.setattr("app.db.adapters._get_turso_http_client", lambda _u, _t: mock_http)
    reset_db_adapter()
    try:
        with caplog.at_level("WARNING", logger="meshmat"):
            with TestClient(app):
                pass
        assert not any("local_sqlite" in rec.message for rec in caplog.records)
    finally:
        reset_db_adapter()
        mock_http.close()
        remote_sqlite.close()
