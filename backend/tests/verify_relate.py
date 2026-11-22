"""Phase 1 Relate Foundation Verification Script

Per BLUEPRINT.md Section 12:
'Build: relate_client.py, persistent store, script that writes, reads, restarts, reads again;
syntax notes in docs/relate-notes.md; schema for all node and edge types.
Done when: Relate runs locally, the client connects, data persists across a restart,
basic graph operations and a multi-hop query succeed, and errors are surfaced, not swallowed.'

Can be run directly: `python backend/tests/verify_relate.py`
"""

import os
import sys

# Ensure backend directory is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.relate_client import RelateClient, RelateQueryError
from app import queries
from app.schema import PlayerNode, StruggleReportNode, SymptomNode, TeamPatternNode


TEST_DB_PATH = "data/verify_restart.rl"


def clean_test_db():
    if os.path.exists(TEST_DB_PATH):
        try:
            os.remove(TEST_DB_PATH)
        except Exception:
            pass


def step1_write_initial_data():
    print("[1/5] Initializing fresh Relate persistent store...")
    clean_test_db()
    client = RelateClient(db_path=TEST_DB_PATH)
    client.connect()
    assert client.is_connected, "Client failed to connect"

    print("[2/5] Creating 3 players, symptoms, pattern, adjustment, principle, and drill...")
    # Create 3 distinct players (team 'fc_apex')
    client.execute(queries.CREATE_PLAYER, {
        "id": "p_marcus", "teamId": "fc_apex", "memberId": "m_1",
        "name": "Marcus", "number": 8, "position": "CM",
        "status": "starter", "playing": True
    })
    client.execute(queries.CREATE_PLAYER, {
        "id": "p_leo", "teamId": "fc_apex", "memberId": "m_2",
        "name": "Leo", "number": 9, "position": "ST",
        "status": "starter", "playing": True
    })
    client.execute(queries.CREATE_PLAYER, {
        "id": "p_sam", "teamId": "fc_apex", "memberId": "m_3",
        "name": "Sam", "number": 6, "position": "DM",
        "status": "starter", "playing": True
    })

    # Create symptoms
    client.execute(queries.CREATE_SYMPTOM, {
        "id": "sym_isolated", "name": "Isolated in midfield", "category": "Tactical"
    })
    client.execute(queries.CREATE_SYMPTOM, {
        "id": "sym_no_lanes", "name": "No forward passing lanes", "category": "Tactical"
    })

    # Create reports
    client.execute(queries.CREATE_STRUGGLE_REPORT, {
        "reportId": "rep_1", "teamId": "fc_apex", "playerId": "p_marcus",
        "situation": "Build-up under high press", "comment": "Too far from CBs",
        "visibility": "Team", "createdAt": "2026-11-22T10:00:00Z"
    })
    client.execute(queries.CREATE_STRUGGLE_REPORT, {
        "reportId": "rep_2", "teamId": "fc_apex", "playerId": "p_leo",
        "situation": "Build-up under high press", "comment": "No service received",
        "visibility": "Team", "createdAt": "2026-11-22T10:05:00Z"
    })
    client.execute(queries.CREATE_STRUGGLE_REPORT, {
        "reportId": "rep_3", "teamId": "fc_apex", "playerId": "p_sam",
        "situation": "Build-up under high press", "comment": "Pressed with no outlet",
        "visibility": "Leaders", "createdAt": "2026-11-22T10:10:00Z"
    })

    # Link reports to symptoms
    client.execute(queries.LINK_REPORT_TO_SYMPTOM, {
        "reportId": "rep_1", "teamId": "fc_apex", "symptomId": "sym_isolated"
    })
    client.execute(queries.LINK_REPORT_TO_SYMPTOM, {
        "reportId": "rep_2", "teamId": "fc_apex", "symptomId": "sym_no_lanes"
    })
    client.execute(queries.LINK_REPORT_TO_SYMPTOM, {
        "reportId": "rep_3", "teamId": "fc_apex", "symptomId": "sym_isolated"
    })

    # Create pattern, adjustment, principle, drill and link
    client.execute(queries.CREATE_TEAM_PATTERN, {
        "id": "pat_buildup", "teamId": "fc_apex",
        "name": "Build-up disconnection under pressure",
        "description": "Double pivot disconnected from central defenders"
    })
    client.execute(queries.LINK_SYMPTOM_TO_PATTERN, {
        "symptomId": "sym_isolated", "patternId": "pat_buildup", "teamId": "fc_apex"
    })
    client.execute(queries.LINK_SYMPTOM_TO_PATTERN, {
        "symptomId": "sym_no_lanes", "patternId": "pat_buildup", "teamId": "fc_apex"
    })

    client.execute(queries.CREATE_TACTICAL_ADJUSTMENT, {
        "id": "adj_drop_dm", "title": "Form back-3 in build-up",
        "description": "DM drops between or beside CBs to create numerical advantage",
        "formationBefore": "4-3-3", "formationAfter": "3-2-4-1"
    })
    client.execute(queries.LINK_PATTERN_TO_ADJUSTMENT, {
        "patternId": "pat_buildup", "adjustmentId": "adj_drop_dm", "teamId": "fc_apex"
    })

    client.execute(queries.CREATE_TACTICAL_PRINCIPLE, {
        "id": "pri_overload", "title": "Create +1 overload in first phase",
        "description": "Numerical superiority gives ball-carrier free time to scan"
    })
    client.execute(queries.LINK_ADJUSTMENT_TO_PRINCIPLE, {
        "adjustmentId": "adj_drop_dm", "principleId": "pri_overload"
    })

    client.execute(queries.CREATE_DRILL, {
        "id": "drill_3v2_rondo", "title": "3v2 Build-up Box",
        "setup": "15x15m grid with 2 CBs + 1 DM vs 2 pressing forwards",
        "coachingPoints": ["Body shape open to receive", "Play into front foot", "Commit defender before pass"],
        "durationMinutes": 15
    })
    client.execute(queries.LINK_PRINCIPLE_TO_DRILL, {
        "principleId": "pri_overload", "drillId": "drill_3v2_rondo"
    })

    print("[3/5] Closing connection (simulating process restart / shutdown)...")
    client.close()
    assert not client.is_connected, "Client connection failed to close"
    assert os.path.exists(TEST_DB_PATH), f"Store file {TEST_DB_PATH} missing on disk"


def step2_reconnect_and_verify():
    print("[4/5] Reconnecting to persistent store from clean client...")
    client = RelateClient(db_path=TEST_DB_PATH)
    client.connect()

    # Verify roster was persisted
    roster = client.execute(queries.GET_TEAM_ROSTER, {"teamId": "fc_apex"})
    assert len(roster) == 3, f"Expected 3 players, found {len(roster)}"
    player_names = {p["name"] for p in roster}
    assert player_names == {"Marcus", "Leo", "Sam"}, f"Unexpected roster: {player_names}"

    # Execute multi-hop pattern detection query
    patterns = client.execute(queries.DETECT_TEAM_PATTERNS, {"teamId": "fc_apex"})
    assert len(patterns) == 1, f"Expected 1 pattern detected, got {len(patterns)}"
    pat = patterns[0]
    assert pat["pattern_id"] == "pat_buildup"
    assert pat["distinct_players"] == 3, f"Expected 3 distinct players, got {pat['distinct_players']}"
    assert len(pat["symptoms"]) == 2, f"Expected 2 distinct symptoms, got {pat['symptoms']}"
    assert pat["adjustment_title"] == "Form back-3 in build-up"
    assert pat["principle_title"] == "Create +1 overload in first phase"
    assert pat["drill_title"] == "3v2 Build-up Box"

    print("Pattern successfully recovered across restart:")
    print(f"  Pattern: {pat['pattern_name']} ({pat['distinct_players']} distinct players)")
    print(f"  Symptoms: {pat['symptoms']}")
    print(f"  Fix: {pat['adjustment_title']} -> Drill: {pat['drill_title']}")

    print("[5/5] Testing error surfacing...")
    try:
        client.execute("MALFORMED CYPHER QUERY")
        assert False, "Should have raised RelateQueryError"
    except RelateQueryError as e:
        print(f"  Error correctly surfaced: {type(e).__name__}")

    client.close()
    clean_test_db()
    print("ALL VERIFICATION CHECKS PASSED: Write -> Read -> Restart -> Read -> Multi-Hop -> Errors")


if __name__ == "__main__":
    step1_write_initial_data()
    step2_reconnect_and_verify()
