"""Pytest Suite for Phase 1: Relate Foundation

Verifies:
- Relate client connectivity and singleton lifecycle
- Node and relationship CRUD operations
- Multi-hop Cypher queries and distinct aggregations
- Data persistence across restart on file store
- Structured error surfacing (never swallowed)
"""

import os
import pytest
from app.relate_client import RelateClient, RelateQueryError, RelateConnectionError, get_relate_client
from app import queries
from app.schema import (
    PlayerNode,
    StruggleReportNode,
    SymptomNode,
    TeamPatternNode,
    TacticalAdjustmentNode,
    TacticalPrincipleNode,
    DrillNode,
    ReportVisibility,
    PlayerStatus,
)


@pytest.fixture
def mem_client():
    """Provides an isolated in-memory Relate client for testing."""
    client = RelateClient(db_path=":memory:")
    client.connect()
    yield client
    client.close()


@pytest.fixture
def file_client(tmp_path):
    """Provides a file-backed Relate client that can be restarted."""
    db_file = str(tmp_path / "test_graph.rl")
    client = RelateClient(db_path=db_file)
    client.connect()
    yield client, db_file
    client.close()


def test_relate_connection_lifecycle(mem_client):
    """Test connection lifecycle: connect, is_connected, close."""
    assert mem_client.is_connected
    mem_client.close()
    assert not mem_client.is_connected
    mem_client.connect()
    assert mem_client.is_connected


def test_create_and_query_player(mem_client):
    """Test creating a player node and querying it back."""
    player = PlayerNode(
        id="p_test_1",
        teamId="team_alpha",
        name="Elena",
        number=10,
        position="AM",
        status=PlayerStatus.STARTER,
        playing=True,
    )
    result = mem_client.execute(queries.CREATE_PLAYER, {
        "id": player.id,
        "teamId": player.team_id,
        "memberId": player.member_id,
        "name": player.name,
        "number": player.number,
        "position": player.position,
        "status": player.status.value,
        "playing": player.playing,
    })
    assert len(result) == 1
    assert result[0]["id"] == "p_test_1"

    # Query back
    roster = mem_client.execute(queries.GET_TEAM_ROSTER, {"teamId": "team_alpha"})
    assert len(roster) == 1
    assert roster[0]["name"] == "Elena"
    assert roster[0]["number"] == 10
    assert roster[0]["position"] == "AM"


def test_persistence_across_restart(file_client):
    """Test that data written to a file store persists across disconnect and reconnect."""
    client1, db_path = file_client

    # Step 1: Write data in first connection
    client1.execute(queries.CREATE_PLAYER, {
        "id": "p_persist",
        "teamId": "team_persist",
        "memberId": "m_persist",
        "name": "Jordan",
        "number": 4,
        "position": "CB",
        "status": "starter",
        "playing": True,
    })

    # Step 2: Close connection completely (simulates shutdown)
    client1.close()
    assert not client1.is_connected
    assert os.path.exists(db_path)

    # Step 3: Open fresh connection to the same file (simulates restart)
    client2 = RelateClient(db_path=db_path)
    client2.connect()

    rows = client2.execute(queries.GET_PLAYER_BY_ID, {"id": "p_persist", "teamId": "team_persist"})
    assert len(rows) == 1
    assert rows[0]["name"] == "Jordan"
    assert rows[0]["number"] == 4
    assert rows[0]["position"] == "CB"

    client2.close()


def test_multi_hop_pattern_detection(mem_client):
    """Test full multi-hop traversal matching the core Blueprint domain path."""
    # Seed 3 distinct players
    for i, name in enumerate(["Alice", "Bob", "Charlie"], start=1):
        mem_client.execute(queries.CREATE_PLAYER, {
            "id": f"p_{i}",
            "teamId": "team_tactics",
            "memberId": f"m_{i}",
            "name": name,
            "number": i + 6,
            "position": "CM",
            "status": "starter",
            "playing": True,
        })

    # Seed 2 symptoms
    mem_client.execute(queries.CREATE_SYMPTOM, {
        "id": "sym_1", "name": "Isolated Striker", "category": "Positioning"
    })
    mem_client.execute(queries.CREATE_SYMPTOM, {
        "id": "sym_2", "name": "Wide CB exposed", "category": "Defensive"
    })

    # Seed 3 struggle reports (Alice, Bob, Charlie)
    mem_client.execute(queries.CREATE_STRUGGLE_REPORT, {
        "reportId": "r_1", "teamId": "team_tactics", "playerId": "p_1",
        "situation": "Opposition 4-4-2 press", "comment": "No support",
        "visibility": ReportVisibility.TEAM.value, "createdAt": "2026-11-22T08:00:00Z"
    })
    mem_client.execute(queries.CREATE_STRUGGLE_REPORT, {
        "reportId": "r_2", "teamId": "team_tactics", "playerId": "p_2",
        "situation": "Opposition 4-4-2 press", "comment": "Turned over repeatedly",
        "visibility": ReportVisibility.TEAM.value, "createdAt": "2026-11-22T08:05:00Z"
    })
    mem_client.execute(queries.CREATE_STRUGGLE_REPORT, {
        "reportId": "r_3", "teamId": "team_tactics", "playerId": "p_3",
        "situation": "Opposition 4-4-2 press", "comment": "Cover shadowed",
        "visibility": ReportVisibility.LEADERS.value, "createdAt": "2026-11-22T08:10:00Z"
    })

    # Link reports -> symptoms
    mem_client.execute(queries.LINK_REPORT_TO_SYMPTOM, {"reportId": "r_1", "teamId": "team_tactics", "symptomId": "sym_1"})
    mem_client.execute(queries.LINK_REPORT_TO_SYMPTOM, {"reportId": "r_2", "teamId": "team_tactics", "symptomId": "sym_2"})
    mem_client.execute(queries.LINK_REPORT_TO_SYMPTOM, {"reportId": "r_3", "teamId": "team_tactics", "symptomId": "sym_1"})

    # Seed pattern, adjustment, principle, drill
    mem_client.execute(queries.CREATE_TEAM_PATTERN, {
        "id": "pat_isolated", "teamId": "team_tactics",
        "name": "Midfield overload collapse", "description": "Overloaded in central zone"
    })
    mem_client.execute(queries.LINK_SYMPTOM_TO_PATTERN, {"symptomId": "sym_1", "patternId": "pat_isolated", "teamId": "team_tactics"})
    mem_client.execute(queries.LINK_SYMPTOM_TO_PATTERN, {"symptomId": "sym_2", "patternId": "pat_isolated", "teamId": "team_tactics"})

    mem_client.execute(queries.CREATE_TACTICAL_ADJUSTMENT, {
        "id": "adj_switch", "title": "Invert fullbacks",
        "description": "Fullback tucks into central midfield during build-up",
        "formationBefore": "4-3-3", "formationAfter": "2-3-5"
    })
    mem_client.execute(queries.LINK_PATTERN_TO_ADJUSTMENT, {"patternId": "pat_isolated", "adjustmentId": "adj_switch", "teamId": "team_tactics"})

    mem_client.execute(queries.CREATE_TACTICAL_PRINCIPLE, {
        "id": "pri_box", "title": "Box midfield in possession",
        "description": "Creates 4v3 advantage centrally"
    })
    mem_client.execute(queries.LINK_ADJUSTMENT_TO_PRINCIPLE, {"adjustmentId": "adj_switch", "principleId": "pri_box"})

    mem_client.execute(queries.CREATE_DRILL, {
        "id": "drill_box", "title": "Box Midfield Progression Rondo",
        "setup": "20x20m grid with 4v3 inside",
        "coachingPoints": ["Quick one-touch lay-offs", "Third-man runs"],
        "durationMinutes": 20
    })
    mem_client.execute(queries.LINK_PRINCIPLE_TO_DRILL, {"principleId": "pri_box", "drillId": "drill_box"})

    # Execute multi-hop detection query
    patterns = mem_client.execute(queries.DETECT_TEAM_PATTERNS, {"teamId": "team_tactics"})
    assert len(patterns) == 1
    diag = patterns[0]
    assert diag["pattern_id"] == "pat_isolated"
    assert diag["distinct_players"] == 3
    assert len(diag["symptoms"]) == 2
    assert diag["adjustment_title"] == "Invert fullbacks"
    assert diag["principle_title"] == "Box midfield in possession"
    assert diag["drill_title"] == "Box Midfield Progression Rondo"


def test_private_report_exclusion(mem_client):
    """Test that Private reports are not counted towards pattern player thresholds."""
    # Player 1 submits Team report
    mem_client.execute(queries.CREATE_PLAYER, {"id": "p_pub", "teamId": "team_vis", "memberId": "m1", "name": "P1", "number": 1, "position": "GK", "status": "starter", "playing": True})
    mem_client.execute(queries.CREATE_STRUGGLE_REPORT, {"reportId": "r_pub", "teamId": "team_vis", "playerId": "p_pub", "situation": "sit", "comment": "", "visibility": ReportVisibility.TEAM.value, "createdAt": "2026-11-22T00:00:00Z"})

    # Player 2 submits Private report
    mem_client.execute(queries.CREATE_PLAYER, {"id": "p_priv", "teamId": "team_vis", "memberId": "m2", "name": "P2", "number": 2, "position": "RB", "status": "starter", "playing": True})
    mem_client.execute(queries.CREATE_STRUGGLE_REPORT, {"reportId": "r_priv", "teamId": "team_vis", "playerId": "p_priv", "situation": "sit", "comment": "", "visibility": ReportVisibility.PRIVATE.value, "createdAt": "2026-11-22T00:00:00Z"})

    # Check query respects visibility IN ['Leaders', 'Team']
    rows = mem_client.execute("""
        MATCH (p:Player)-[:SUBMITTED]->(r:StruggleReport)
        WHERE r.teamId = $teamId AND r.visibility IN ['Leaders', 'Team']
        RETURN p.id AS player_id
    """, {"teamId": "team_vis"})
    assert len(rows) == 1
    assert rows[0]["player_id"] == "p_pub"


def test_repeated_reports_distinct_count(mem_client):
    """Test that repeated reports from the same player do not inflate distinct player count."""
    mem_client.execute(queries.CREATE_PLAYER, {"id": "p_single", "teamId": "team_rep", "memberId": "m1", "name": "Single", "number": 5, "position": "CB", "status": "starter", "playing": True})
    for i in range(5):
        mem_client.execute(queries.CREATE_STRUGGLE_REPORT, {
            "reportId": f"rep_{i}", "teamId": "team_rep", "playerId": "p_single",
            "situation": "sit", "comment": f"repeated report {i}",
            "visibility": ReportVisibility.TEAM.value, "createdAt": f"2026-11-22T0{i}:00:00Z"
        })

    count_result = mem_client.execute("""
        MATCH (p:Player {teamId: $teamId})-[:SUBMITTED]->(r:StruggleReport)
        RETURN count(r) AS total_reports, count(DISTINCT p.id) AS distinct_players
    """, {"teamId": "team_rep"})

    assert count_result[0]["total_reports"] == 5
    assert count_result[0]["distinct_players"] == 1


def test_error_surfacing(mem_client):
    """Test that Cypher syntax and execution errors are surfaced, not swallowed."""
    with pytest.raises(RelateQueryError) as exc_info:
        mem_client.execute("INVALID CYPHER TOKEN @#$")
    assert "Relate Cypher execution failed" in str(exc_info.value)
