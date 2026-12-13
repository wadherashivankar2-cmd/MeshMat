"""Pytest Suite for Phase 2: Knowledge Graph Seed

Verifies:
- All required entities and relationships exist in seed JSON and graph
- Seed script runs twice with zero duplicates (idempotency)
- Entity counts in graph match JSON data files exactly
- Roster can grow past 15 players (tested up to 16+)
- Pattern detection detects build-up connectivity with >= 3 distinct players and >= 2 symptoms
- Live check: adding a report dynamically changes pattern evidence and player count
- Full graph path connects: Player -> StruggleReport -> Symptom -> Pattern -> Adjustment -> Principle -> Drill
"""

import json
import os
import pytest
from app.relate_client import RelateClient
from app import queries
from seed.seed_graph import seed_database, load_json, SEED_DATA_DIR


@pytest.fixture
def seeded_db(tmp_path):
    """Provides a freshly seeded test database file."""
    db_file = str(tmp_path / "test_seed.rl")
    client = RelateClient(db_path=db_file)
    stats = seed_database(client=client, db_path=db_file)
    yield client, db_file, stats
    client.close()


def test_seed_json_files_exist_and_valid():
    """Verify all required JSON seed files exist and have valid structure."""
    required_files = [
        "teams.json", "players.json", "members.json", "symptoms.json",
        "patterns.json", "adjustments.json", "principles.json",
        "drills.json", "reports.json", "fragments.json", "formations.json"
    ]
    for filename in required_files:
        path = os.path.join(SEED_DATA_DIR, filename)
        assert os.path.exists(path), f"Missing seed file: {filename}"
        data = load_json(filename)
        assert len(data) > 0, f"Seed file is empty: {filename}"


def test_seed_runs_twice_with_no_duplicates(tmp_path):
    """Verify seed_database is completely idempotent (running twice gives identical counts)."""
    db_file = str(tmp_path / "test_idempotent.rl")
    client = RelateClient(db_path=db_file)

    # First run
    stats_first = seed_database(client=client, db_path=db_file)
    nodes_1 = stats_first["total_nodes"]
    rels_1 = stats_first["total_relationships"]

    # Second run
    stats_second = seed_database(client=client, db_path=db_file)
    nodes_2 = stats_second["total_nodes"]
    rels_2 = stats_second["total_relationships"]

    assert nodes_1 == nodes_2, f"Node count changed on rerun: {nodes_1} -> {nodes_2}"
    assert rels_1 == rels_2, f"Relationship count changed on rerun: {rels_1} -> {rels_2}"
    assert nodes_1 == 76, f"Expected 76 nodes, got {nodes_1}"

    client.close()


def test_entity_counts_match_json_data(seeded_db):
    """Verify graph entity counts match the seed JSON records exactly."""
    client, _, stats = seeded_db

    teams = load_json("teams.json")
    players = load_json("players.json")
    symptoms = load_json("symptoms.json")
    patterns = load_json("patterns.json")
    adjustments = load_json("adjustments.json")
    principles = load_json("principles.json")
    drills = load_json("drills.json")
    reports = load_json("reports.json")
    fragments = load_json("fragments.json")

    counts = stats["node_counts_by_label"]
    assert counts["Team"] == len(teams) == 1
    assert counts["Player"] == len(players) == 15
    assert counts["Symptom"] == len(symptoms) == 14
    assert counts["TeamPattern"] == len(patterns) == 5
    assert counts["TacticalAdjustment"] == len(adjustments) == 6
    assert counts["TacticalPrinciple"] == len(principles) == 7
    assert counts["Drill"] == len(drills) == 14
    assert counts["StruggleReport"] == len(reports) == 10
    assert counts["ActionFragment"] == len(fragments) == 4

    all_drills = client.execute(queries.GET_ALL_DRILLS)
    tagged_formats = {fmt for d in all_drills for fmt in (d.get("formats") or [])}
    assert {"5v5", "7v7", "9v9", "11v11"}.issubset(tagged_formats)


def test_roster_can_grow_past_15_players(seeded_db):
    """Verify that the roster is not capped at 15 and can grow (e.g. to 16+ players)."""
    client, _, _ = seeded_db

    initial_roster = client.execute(queries.GET_TEAM_ROSTER, {"teamId": "team_demo"})
    assert len(initial_roster) == 15

    # Add 16th player live
    client.execute(queries.MERGE_PLAYER, {
        "id": "ply_16",
        "teamId": "team_demo",
        "memberId": None,
        "name": "Matteo Bianchi",
        "number": 16,
        "position": "RW",
        "status": "reserve",
        "playing": True,
    })
    client.execute(queries.MERGE_TEAM_PLAYER_EDGE, {
        "teamId": "team_demo",
        "playerId": "ply_16",
    })

    updated_roster = client.execute(queries.GET_TEAM_ROSTER, {"teamId": "team_demo"})
    assert len(updated_roster) == 16
    player_names = [p["name"] for p in updated_roster]
    assert "Matteo Bianchi" in player_names


def test_build_up_connectivity_pattern_detection(seeded_db):
    """Verify pattern detection query detects build-up connectivity with >= 3 distinct players and >= 2 symptoms."""
    client, _, _ = seeded_db

    patterns = client.execute(queries.DETECT_TEAM_PATTERNS, {"teamId": "team_demo"})
    assert len(patterns) >= 1

    buildup_patterns = [p for p in patterns if p["pattern_id"] == "pat_buildup"]
    assert len(buildup_patterns) > 0

    pat = buildup_patterns[0]
    assert pat["pattern_name"] == "Build-up connectivity breakdown"
    assert pat["distinct_players"] == 3
    assert len(pat["symptoms"]) >= 2
    # Verify expected symptoms in build-up
    assert "Lack of passing outlets in build-up" in pat["symptoms"]
    assert "Receiving back-to-goal under heavy pressure" in pat["symptoms"]

    # Verify link to tactical adjustment, principle, drill
    adjustments = {p["adjustment_title"] for p in buildup_patterns}
    assert "Drop DM between CBs (Back-3 Build-up)" in adjustments or "Staggered Double Pivot Progression" in adjustments


def test_live_check_adding_report_updates_evidence(seeded_db):
    """Verify live check: activating a spare report dynamically changes the pattern distinct player count."""
    client, _, _ = seeded_db

    # Initial pattern query: 3 distinct players
    initial_patterns = client.execute(queries.DETECT_TEAM_PATTERNS, {"teamId": "team_demo"})
    initial_buildup = next(p for p in initial_patterns if p["pattern_id"] == "pat_buildup")
    assert initial_buildup["distinct_players"] == 3

    # Activate spare report rep_09_spare (Yuki Tanaka, LW)
    client.execute("""
        MATCH (r:StruggleReport {id: 'rep_09_spare'})
        SET r.isSpare = false
    """)

    # Rerun pattern query: distinct players should now be 4
    updated_patterns = client.execute(queries.DETECT_TEAM_PATTERNS, {"teamId": "team_demo"})
    updated_buildup = next(p for p in updated_patterns if p["pattern_id"] == "pat_buildup")
    assert updated_buildup["distinct_players"] == 4, f"Expected 4 distinct players after activating spare report, got {updated_buildup['distinct_players']}"


def test_full_path_from_report_to_drill(seeded_db):
    """Verify the full 7-hop path from report to drill can be queried and inspected."""
    client, _, _ = seeded_db

    path_rows = client.execute(queries.GET_PATTERN_FULL_PATH, {
        "teamId": "team_demo",
        "patternId": "pat_buildup"
    })
    assert len(path_rows) > 0
    row = path_rows[0]
    assert "player_name" in row
    assert "situation" in row
    assert "symptom_name" in row
    assert "pattern_name" in row
    assert "adjustment_title" in row
    assert "principle_title" in row
    assert "drill_title" in row


def test_seeded_members_roles_consistency():
    """Verify seeded members have the required roles per Blueprint Section 4A."""
    members = load_json("members.json")
    roles = [m["role"] for m in members]

    assert roles.count("Owner") == 1
    assert roles.count("Coach") == 1
    assert roles.count("Captain") == 1
    assert roles.count("Vice-captain") == 1
    assert roles.count("Player") >= 11

    players = load_json("players.json")
    players_by_id = {p["id"]: p for p in players}

    owner = next(m for m in members if m["role"] == "Owner")
    assert isinstance(owner["name"], str) and owner["name"].strip() != ""
    assert owner["playerId"] in players_by_id
    assert owner["name"] == players_by_id[owner["playerId"]]["name"]

    coach = next(m for m in members if m["role"] == "Coach")
    assert isinstance(coach["name"], str) and coach["name"].strip() != ""
    assert coach["playerId"] is None  # Non-playing coach
