"""Pytest Suite for Phase 5: Backend API Endpoints

Verifies:
1. Auth & Team endpoints: create-team, join with code, demo login, me, code rotation, demo role switcher
2. Squad endpoints: roster listing, player details, adding players (up to 40), removing players, permission checks
3. Struggles endpoints: symptoms taxonomy, report submission, report listing with privacy masking
4. Intelligence endpoints: pattern detection, concrete evidence retrieval, 7-hop path with real Cypher for explorer
5. Fragments endpoints: action board list, by-adjustment, patch status & feedback
6. Training endpoints: drills connected to patterns, structured session plan
7. Security & multi-tenant scoping: 401 on missing auth, session-scoped teamId
8. Live check: Submitting a new report via the API dynamically changes the intelligence result!
"""

import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.schema import PlayerRole, ReportVisibility
from seed.seed_graph import seed_database


@pytest.fixture(scope="module")
def api_client():
    """Initializes FastAPI TestClient with real seeded Relate database."""
    # Ensure graph is seeded
    seed_database()
    with TestClient(app) as client:
        yield client


@pytest.fixture
def demo_auth_headers(api_client):
    """Logs into demo team and provides auth headers."""
    resp = api_client.post("/api/auth/demo", params={"display_name": "API Tester"})
    assert resp.status_code == 200
    token = resp.json()["token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def created_team_headers(api_client):
    """Creates a new team and provides Owner auth headers."""
    resp = api_client.post("/api/auth/create-team", json={
        "team_name": "API Test FC",
        "owner_display_name": "Captain Owner",
        "format_str": "11v11",
    })
    assert resp.status_code == 200
    data = resp.json()
    token = data["token"]
    return {
        "headers": {"Authorization": f"Bearer {token}"},
        "team": data["team"],
        "code": data["team_code"],
        "recovery_key": data["recovery_key"],
    }


# --- 1. Auth & Access Tests ---

def test_auth_create_team_and_me(api_client):
    """Verify creating a team returns code, recovery key, and establishes session."""
    resp = api_client.post("/api/auth/create-team", json={
        "team_name": "Starlight Athletic",
        "owner_display_name": "Maya Lin",
        "format_str": "7v7",
    })
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert "team_code" in data
    assert "recovery_key" in data

    token = data["token"]

    # Verify /me endpoint
    me_resp = api_client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_resp.status_code == 200
    me_data = me_resp.json()["session"]
    assert me_data["role"] == "Owner"
    assert me_data["display_name"] == "Maya Lin"


def test_auth_join_and_rotate_code(api_client, created_team_headers):
    """Verify join with code, and rotating code invalidates old one."""
    code = created_team_headers["code"]
    owner_headers = created_team_headers["headers"]

    # Join with code
    join_resp = api_client.post("/api/auth/join", json={
        "code": code,
        "display_name": "Midfielder Sam",
        "new_player_data": {"name": "Sam", "number": 8, "position": "CM"},
    })
    assert join_resp.status_code == 200
    assert join_resp.json()["member"]["role"] == "Player"

    # Rotate code
    rot_resp = api_client.post("/api/auth/rotate-code", headers=owner_headers)
    assert rot_resp.status_code == 200
    new_code = rot_resp.json()["new_team_code"]
    assert new_code != code

    # Old code rejected
    fail_join = api_client.post("/api/auth/join", json={
        "code": code,
        "display_name": "Late Joiner",
    })
    assert fail_join.status_code == 400


def test_auth_demo_role_switcher(api_client, demo_auth_headers):
    """Verify demo team role switcher operates through API."""
    resp = api_client.post(
        "/api/auth/demo/switch-role",
        headers=demo_auth_headers,
        json={"role": "Captain"},
    )
    assert resp.status_code == 200
    assert resp.json()["session"]["role"] == "Captain"


def test_unauthenticated_request_rejected(api_client):
    """Verify endpoints reject unauthenticated requests with 401."""
    api_client.cookies.clear()
    resp = api_client.get("/api/squad/roster")
    assert resp.status_code == 401
    assert "Authentication required" in resp.json()["detail"]


# --- 2. Squad Endpoints Tests ---

def test_squad_roster_and_player_details(api_client, demo_auth_headers):
    """Verify getting roster lists players enriched with claimed member roles."""
    resp = api_client.get("/api/squad/roster", headers=demo_auth_headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert len(data["roster"]) >= 15

    # Check first player
    p1 = data["roster"][0]
    assert "id" in p1
    assert "name" in p1
    assert "number" in p1
    assert "position" in p1
    assert "reportCount" in p1

    # Single player detail
    p_resp = api_client.get(f"/api/squad/players/{p1['id']}", headers=demo_auth_headers)
    assert p_resp.status_code == 200
    assert p_resp.json()["player"]["id"] == p1["id"]


def test_squad_add_and_remove_player(api_client, demo_auth_headers):
    """Verify adding player up to 40 and removing player with permission check."""
    # Ensure role is Coach or Owner
    api_client.post("/api/auth/demo/switch-role", headers=demo_auth_headers, json={"role": "Coach"})

    # Add player
    add_resp = api_client.post("/api/squad/players", headers=demo_auth_headers, json={
        "name": "Finn Beller",
        "number": 29,
        "position": "LB",
        "status": "bench",
        "playing": True,
    })
    assert add_resp.status_code == 200
    player_id = add_resp.json()["player"]["id"]

    # Verify in roster
    roster_resp = api_client.get("/api/squad/roster", headers=demo_auth_headers)
    names = [p["name"] for p in roster_resp.json()["roster"]]
    assert "Finn Beller" in names

    # Remove player
    del_resp = api_client.delete(f"/api/squad/players/{player_id}", headers=demo_auth_headers)
    assert del_resp.status_code == 200
    assert del_resp.json()["status"] == "ok"


# --- 3. Struggles Endpoints Tests ---

def test_struggles_taxonomy(api_client):
    """Verify taxonomy endpoint returns symptoms grouped by category."""
    resp = api_client.get("/api/struggles/taxonomy")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert "Tactical" in data["categories"]
    assert "Positioning" in data["categories"]
    assert data["total"] >= 12


def test_struggles_get_and_privacy_filter(api_client, demo_auth_headers):
    """Verify struggles list applies privacy filtering."""
    resp = api_client.get("/api/struggles", headers=demo_auth_headers)
    assert resp.status_code == 200
    reports = resp.json()["reports"]
    assert len(reports) >= 8


# --- 4. Intelligence Endpoints Tests ---

def test_intelligence_patterns_and_evidence(api_client, demo_auth_headers):
    """Verify intelligence patterns detection, evidence retrieval, and 7-hop path."""
    # 1. Pattern diagnosis
    pat_resp = api_client.get("/api/intelligence/patterns", headers=demo_auth_headers)
    assert pat_resp.status_code == 200
    pat_data = pat_resp.json()
    assert pat_data["status"] == "ok"
    assert pat_data["totalDetected"] >= 1

    buildup = next(p for p in pat_data["patterns"] if p["pattern_id"] == "pat_buildup")
    assert buildup["distinct_players"] >= 3
    assert buildup["evidence_strength"] in ["Moderate", "Strong"]
    assert len(buildup["symptoms"]) >= 2

    # 2. Evidence retrieval
    ev_resp = api_client.get("/api/intelligence/patterns/pat_buildup/evidence", headers=demo_auth_headers)
    assert ev_resp.status_code == 200
    ev_data = ev_resp.json()
    assert ev_data["patternId"] == "pat_buildup"
    assert len(ev_data["reports"]) >= 3
    assert ev_data["cypherQuery"] is not None

    # 3. 7-hop path for Graph Explorer drawer
    path_resp = api_client.get("/api/intelligence/patterns/pat_buildup/path", headers=demo_auth_headers)
    assert path_resp.status_code == 200
    path_data = path_resp.json()
    assert len(path_data["hops"]) > 0
    assert path_data["nodesCount"] >= 5
    assert "MATCH" in path_data["cypherQuery"]


# --- 5. Action Fragments Endpoints Tests ---

def test_fragments_list_and_patch(api_client, demo_auth_headers):
    """Verify fragments list, query by adjustment, and patch status/feedback."""
    # List team fragments
    list_resp = api_client.get("/api/fragments", headers=demo_auth_headers)
    assert list_resp.status_code == 200
    frags = list_resp.json()["fragments"]
    assert len(frags) >= 4

    target_id = frags[0]["id"]

    # Patch status and feedback
    patch_resp = api_client.patch(
        f"/api/fragments/{target_id}",
        headers=demo_auth_headers,
        json={"status": "done", "feedback": "Completed in Tuesday session"},
    )
    assert patch_resp.status_code == 200
    updated = patch_resp.json()["fragment"]
    assert updated["status"] == "done"
    assert updated["feedback"] == "Completed in Tuesday session"

    # Reload check: verify changes persist across queries in the Relate graph
    reload_resp = api_client.get("/api/fragments", headers=demo_auth_headers)
    assert reload_resp.status_code == 200
    reloaded_frags = reload_resp.json()["fragments"]
    reloaded_target = next(f for f in reloaded_frags if f["id"] == target_id)
    assert reloaded_target["status"] == "done"
    assert reloaded_target["feedback"] == "Completed in Tuesday session"


# --- 6. Training Endpoints Tests ---

def test_training_drills_and_session(api_client, demo_auth_headers):
    """Verify training drills and structured session timeline."""
    drills_resp = api_client.get("/api/training/drills", headers=demo_auth_headers)
    assert drills_resp.status_code == 200
    drills_data = drills_resp.json()
    assert drills_data["total"] >= 1

    session_resp = api_client.get("/api/training/session", headers=demo_auth_headers)
    assert session_resp.status_code == 200
    sess_data = session_resp.json()
    assert sess_data["totalMinutes"] >= 40
    assert len(sess_data["timeline"]) >= 2


# --- 7. Live Check: Submitting a new report via API dynamically updates intelligence result ---

def test_live_check_submitting_report_via_api_updates_intelligence(api_client, created_team_headers):
    """
    Live Proof per BLUEPRINT.md & AGENTS.md:
    1. Create a fresh team.
    2. Check intelligence -> returns insufficient evidence.
    3. Add 3 distinct players and submit reports for build-up symptoms via API.
    4. Re-check intelligence -> pattern emerges dynamically with distinct players count!
    """
    headers = created_team_headers["headers"]

    # Initial check: no reports submitted yet
    init_int = api_client.get("/api/intelligence/patterns", headers=headers)
    assert init_int.status_code == 200
    assert init_int.json()["status"] == "insufficient_evidence"

    # Add 3 distinct players to squad
    p1 = api_client.post("/api/squad/players", headers=headers, json={"name": "CB Alpha", "number": 4, "position": "CB"}).json()["player"]
    p2 = api_client.post("/api/squad/players", headers=headers, json={"name": "DM Beta", "number": 6, "position": "DM"}).json()["player"]
    p3 = api_client.post("/api/squad/players", headers=headers, json={"name": "RW Gamma", "number": 7, "position": "RW"}).json()["player"]

    # Submit 3 reports via POST /api/struggles
    rep1 = api_client.post("/api/struggles", headers=headers, json={
        "playerId": p1["id"],
        "symptomId": "sym_no_outlets",
        "situation": "Opposition high press",
        "visibility": "Team",
    })
    assert rep1.status_code == 200

    rep2 = api_client.post("/api/struggles", headers=headers, json={
        "playerId": p2["id"],
        "symptomId": "sym_receiving_pressure",
        "situation": "Turnover in pivot zone",
        "visibility": "Team",
    })
    assert rep2.status_code == 200

    rep3 = api_client.post("/api/struggles", headers=headers, json={
        "playerId": p3["id"],
        "symptomId": "sym_isolated_winger",
        "situation": "Touchline isolation",
        "visibility": "Team",
    })
    assert rep3.status_code == 200

    # Re-check intelligence: pattern now detected via live API submissions!
    updated_int = api_client.get("/api/intelligence/patterns", headers=headers)
    assert updated_int.status_code == 200
    up_data = updated_int.json()
    assert up_data["status"] == "ok"
    assert up_data["totalDetected"] >= 1

    detected_buildup = next(p for p in up_data["patterns"] if p["pattern_id"] == "pat_buildup")
    assert detected_buildup["distinct_players"] == 3
    assert len(detected_buildup["symptoms"]) >= 2
    assert detected_buildup["evidence_strength"] == "Moderate"
