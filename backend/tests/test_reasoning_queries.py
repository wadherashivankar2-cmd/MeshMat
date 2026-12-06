"""Pytest Suite for Phase 3: Graph Reasoning Queries

Verifies:
- Explicit evidence strength computation per BLUEPRINT.md Section 4B (Strong: >=5, Moderate: 3-4, Insufficient: <3)
- Build-up connectivity pattern detection with >= 3 distinct players and >= 2 symptoms
- Repeated reports from one player do NOT inflate the player count
- Private reports are strictly excluded from pattern detection and evidence
- Adding a spare report dynamically changes the distinct player count in real time
- Below threshold returns 'insufficient evidence' with what is missing, and NEVER fabricates a pattern
- Evidence and query results are inspectable and expose actual Cypher queries
- Full 7-hop path (Player -> Report -> Symptom -> Pattern -> Adjustment -> Principle -> Drill)
- Action fragment decomposition from adjustments/patterns and status/feedback persistence
"""

import os
import pytest
from app.relate_client import RelateClient
from app.schema import EvidenceStrength, FragmentStatus, InsufficientEvidenceResult, ReportVisibility
from app import queries
from app.services import reasoning
from seed.seed_graph import seed_database


@pytest.fixture
def seeded_db(tmp_path):
    """Provides a freshly seeded test database file."""
    db_file = str(tmp_path / "test_reasoning.rl")
    client = RelateClient(db_path=db_file)
    seed_database(client=client, db_path=db_file)
    yield client, db_file
    client.close()


@pytest.fixture
def clean_db(tmp_path):
    """Provides a clean, unseeded database file for isolated threshold tests."""
    db_file = str(tmp_path / "test_isolated.rl")
    client = RelateClient(db_path=db_file)
    client.connect()
    yield client, db_file
    client.close()


def test_evidence_strength_calculation():
    """Verify explicit evidence strength calculation rules (Blueprint Section 4B)."""
    assert reasoning.compute_evidence_strength(5) == EvidenceStrength.STRONG
    assert reasoning.compute_evidence_strength(6) == EvidenceStrength.STRONG
    assert reasoning.compute_evidence_strength(10) == EvidenceStrength.STRONG

    assert reasoning.compute_evidence_strength(4) == EvidenceStrength.MODERATE
    assert reasoning.compute_evidence_strength(3) == EvidenceStrength.MODERATE

    assert reasoning.compute_evidence_strength(2) == EvidenceStrength.INSUFFICIENT
    assert reasoning.compute_evidence_strength(1) == EvidenceStrength.INSUFFICIENT
    assert reasoning.compute_evidence_strength(0) == EvidenceStrength.INSUFFICIENT


def test_build_up_pattern_detection(seeded_db):
    """Verify build-up connectivity pattern is detected with >= 3 distinct players and >= 2 symptoms."""
    client, _ = seeded_db

    results = reasoning.detect_team_patterns(team_id="team_demo", client=client)
    assert isinstance(results, list)
    assert len(results) >= 1

    buildup_patterns = [p for p in results if p.pattern_id == "pat_buildup"]
    assert len(buildup_patterns) > 0

    pat = buildup_patterns[0]
    assert pat.pattern_name == "Build-up connectivity breakdown"
    assert pat.distinct_players == 3
    assert pat.evidence_strength == EvidenceStrength.MODERATE
    assert len(pat.symptoms) >= 2
    assert "Lack of passing outlets in build-up" in pat.symptoms
    assert "Receiving back-to-goal under heavy pressure" in pat.symptoms

    # Check tactical adjustment, principle, drill linkage
    assert pat.adjustment_id in ["adj_drop_dm", "adj_staggered_pivot"]
    assert pat.principle_title is not None
    assert pat.drill_title is not None
    assert pat.cypher_query is not None
    assert "MATCH" in pat.cypher_query


def test_repeated_reports_from_one_player_do_not_inflate(clean_db):
    """Verify repeated reports from one player never inflate distinct player counts."""
    client, _ = clean_db

    # Create 2 players
    client.execute(queries.CREATE_PLAYER, {"id": "p_single", "teamId": "t_rep", "memberId": "m1", "name": "Player 1", "number": 1, "position": "CB", "status": "starter", "playing": True})
    client.execute(queries.CREATE_PLAYER, {"id": "p_second", "teamId": "t_rep", "memberId": "m2", "name": "Player 2", "number": 2, "position": "CM", "status": "starter", "playing": True})

    # Create symptoms & pattern
    client.execute(queries.CREATE_SYMPTOM, {"id": "sym_a", "name": "Symptom A", "category": "Tactical"})
    client.execute(queries.CREATE_SYMPTOM, {"id": "sym_b", "name": "Symptom B", "category": "Positioning"})
    client.execute(queries.CREATE_TEAM_PATTERN, {"id": "pat_test", "teamId": "t_rep", "name": "Test Pattern", "description": "Test"})
    client.execute(queries.LINK_SYMPTOM_TO_PATTERN, {"symptomId": "sym_a", "patternId": "pat_test", "teamId": "t_rep"})
    client.execute(queries.LINK_SYMPTOM_TO_PATTERN, {"symptomId": "sym_b", "patternId": "pat_test", "teamId": "t_rep"})

    # Player 1 submits 5 reports
    for i in range(1, 6):
        rep_id = f"r_rep_{i}"
        client.execute(queries.CREATE_STRUGGLE_REPORT, {
            "reportId": rep_id, "teamId": "t_rep", "playerId": "p_single",
            "situation": f"Situation {i}", "comment": "",
            "visibility": ReportVisibility.TEAM.value, "createdAt": f"2026-11-22T10:0{i}:00Z"
        })
        client.execute(queries.LINK_REPORT_TO_SYMPTOM, {"reportId": rep_id, "teamId": "t_rep", "symptomId": "sym_a"})

    # Player 2 submits 1 report
    client.execute(queries.CREATE_STRUGGLE_REPORT, {
        "reportId": "r_sec_1", "teamId": "t_rep", "playerId": "p_second",
        "situation": "Situation P2", "comment": "",
        "visibility": ReportVisibility.TEAM.value, "createdAt": "2026-11-22T10:10:00Z"
    })
    client.execute(queries.LINK_REPORT_TO_SYMPTOM, {"reportId": "r_sec_1", "teamId": "t_rep", "symptomId": "sym_b"})

    # Total reports = 6, but distinct players = 2 (< 3 threshold)
    result = reasoning.detect_team_patterns(team_id="t_rep", client=client)
    assert isinstance(result, InsufficientEvidenceResult)
    assert result.status == "insufficient_evidence"

    # Verify candidate explains missing player
    cand = next(c for c in result.candidate_patterns if c.pattern_id == "pat_test")
    assert cand.distinct_players == 2
    assert cand.missing_players == 1
    assert "1 more distinct player report(s)" in cand.reason


def test_private_reports_are_strictly_excluded(clean_db):
    """Verify Private reports are excluded and cannot trigger pattern detection."""
    client, _ = clean_db

    # Create 3 players
    for i in range(1, 4):
        client.execute(queries.CREATE_PLAYER, {"id": f"p_priv_{i}", "teamId": "t_priv", "memberId": f"m{i}", "name": f"P{i}", "number": i, "position": "CM", "status": "starter", "playing": True})

    client.execute(queries.CREATE_SYMPTOM, {"id": "sym_p1", "name": "Sym 1", "category": "Tactical"})
    client.execute(queries.CREATE_SYMPTOM, {"id": "sym_p2", "name": "Sym 2", "category": "Defensive"})
    client.execute(queries.CREATE_TEAM_PATTERN, {"id": "pat_priv", "teamId": "t_priv", "name": "Priv Pattern", "description": ""})
    client.execute(queries.LINK_SYMPTOM_TO_PATTERN, {"symptomId": "sym_p1", "patternId": "pat_priv", "teamId": "t_priv"})
    client.execute(queries.LINK_SYMPTOM_TO_PATTERN, {"symptomId": "sym_p2", "patternId": "pat_priv", "teamId": "t_priv"})

    # Player 1: Team report
    client.execute(queries.CREATE_STRUGGLE_REPORT, {"reportId": "r_pub_1", "teamId": "t_priv", "playerId": "p_priv_1", "situation": "Public", "comment": "", "visibility": ReportVisibility.TEAM.value, "createdAt": "2026-11-22T00:00:00Z"})
    client.execute(queries.LINK_REPORT_TO_SYMPTOM, {"reportId": "r_pub_1", "teamId": "t_priv", "symptomId": "sym_p1"})

    # Players 2 and 3: Private reports
    client.execute(queries.CREATE_STRUGGLE_REPORT, {"reportId": "r_priv_2", "teamId": "t_priv", "playerId": "p_priv_2", "situation": "Private 2", "comment": "", "visibility": ReportVisibility.PRIVATE.value, "createdAt": "2026-11-22T00:01:00Z"})
    client.execute(queries.LINK_REPORT_TO_SYMPTOM, {"reportId": "r_priv_2", "teamId": "t_priv", "symptomId": "sym_p2"})
    client.execute(queries.CREATE_STRUGGLE_REPORT, {"reportId": "r_priv_3", "teamId": "t_priv", "playerId": "p_priv_3", "situation": "Private 3", "comment": "", "visibility": ReportVisibility.PRIVATE.value, "createdAt": "2026-11-22T00:02:00Z"})
    client.execute(queries.LINK_REPORT_TO_SYMPTOM, {"reportId": "r_priv_3", "teamId": "t_priv", "symptomId": "sym_p1"})

    # Pattern should NOT be detected (only 1 public player)
    result = reasoning.detect_team_patterns(team_id="t_priv", client=client)
    assert isinstance(result, InsufficientEvidenceResult)
    cand = next(c for c in result.candidate_patterns if c.pattern_id == "pat_priv")
    assert cand.distinct_players == 1


def test_adding_spare_report_changes_evidence_count_live(seeded_db):
    """Verify live check: activating a spare report dynamically changes the detected pattern's evidence."""
    client, _ = seeded_db

    # Initial check: 3 distinct players (Moderate)
    initial_results = reasoning.detect_team_patterns(team_id="team_demo", client=client)
    initial_pat = next(p for p in initial_results if p.pattern_id == "pat_buildup")
    assert initial_pat.distinct_players == 3
    assert initial_pat.evidence_strength == EvidenceStrength.MODERATE

    # Activate spare report rep_09_spare (Yuki Tanaka, LW)
    client.execute("""
        MATCH (r:StruggleReport {id: 'rep_09_spare'})
        SET r.isSpare = false
    """)

    # Rerun query: distinct players count dynamically updates to 4
    updated_results = reasoning.detect_team_patterns(team_id="team_demo", client=client)
    updated_pat = next(p for p in updated_results if p.pattern_id == "pat_buildup")
    assert updated_pat.distinct_players == 4
    assert updated_pat.evidence_strength == EvidenceStrength.MODERATE
    assert "ply_11" in updated_pat.player_ids


def test_below_threshold_returns_insufficient_evidence_and_no_fabricated_pattern(clean_db):
    """Verify below threshold returns insufficient evidence with missing requirements and zero fabricated patterns."""
    client, _ = clean_db

    # Test completely empty team
    empty_result = reasoning.detect_team_patterns(team_id="team_empty", client=client)
    assert isinstance(empty_result, InsufficientEvidenceResult)
    assert empty_result.status == "insufficient_evidence"
    assert len(empty_result.candidate_patterns) == 0
    assert empty_result.manual_flow_available is True

    # Test candidate with 1 player and 1 symptom
    client.execute(queries.CREATE_PLAYER, {"id": "p_one", "teamId": "t_sub", "memberId": "m1", "name": "Solo", "number": 7, "position": "LW", "status": "starter", "playing": True})
    client.execute(queries.CREATE_SYMPTOM, {"id": "sym_sub", "name": "Under Pressure", "category": "Tactical"})
    client.execute(queries.CREATE_TEAM_PATTERN, {"id": "pat_sub", "teamId": "t_sub", "name": "Sub Pattern", "description": "Descr"})
    client.execute(queries.LINK_SYMPTOM_TO_PATTERN, {"symptomId": "sym_sub", "patternId": "pat_sub", "teamId": "t_sub"})
    client.execute(queries.CREATE_STRUGGLE_REPORT, {"reportId": "r_sub_1", "teamId": "t_sub", "playerId": "p_one", "situation": "Trapped", "comment": "", "visibility": ReportVisibility.TEAM.value, "createdAt": "2026-11-22T00:00:00Z"})
    client.execute(queries.LINK_REPORT_TO_SYMPTOM, {"reportId": "r_sub_1", "teamId": "t_sub", "symptomId": "sym_sub"})

    sub_result = reasoning.detect_team_patterns(team_id="t_sub", client=client)
    assert isinstance(sub_result, InsufficientEvidenceResult)
    cand = next(c for c in sub_result.candidate_patterns if c.pattern_id == "pat_sub")
    assert cand.distinct_players == 1
    assert cand.missing_players == 2
    assert cand.missing_symptoms == 1
    assert "Requires 2 more distinct player report(s) and 1 more distinct symptom(s)" in cand.reason


def test_evidence_retrieval_and_inspectability(seeded_db):
    """Verify evidence retrieval returns concrete reports, players, symptoms, and actual Cypher."""
    client, _ = seeded_db

    evidence = reasoning.get_pattern_evidence(team_id="team_demo", pattern_id="pat_buildup", client=client)
    assert evidence.pattern_id == "pat_buildup"
    assert evidence.distinct_players == 3
    assert evidence.evidence_strength == EvidenceStrength.MODERATE
    assert len(evidence.symptoms) >= 2
    assert len(evidence.reports) >= 3

    # Check report fields
    from seed.seed_graph import load_json
    players_by_id = {p["id"]: p["name"] for p in load_json("players.json")}
    expected_player_names = {
        players_by_id[r["playerId"]]
        for r in load_json("reports.json")
        if not r.get("isSpare", False)
    }
    first_report = evidence.reports[0]
    assert first_report.report_id.startswith("rep_")
    assert first_report.player_name in expected_player_names
    assert first_report.visibility in ["Leaders", "Team"]
    assert first_report.symptom_name in evidence.symptoms
    assert first_report.symptom_category in ["Tactical", "Positioning", "Defensive", "Attacking", "Physical"]

    # Check query transparency
    assert evidence.cypher_query is not None
    assert "MATCH" in evidence.cypher_query
    assert "pat:TeamPattern {id: $patternId" in evidence.cypher_query


def test_full_path_query_pattern_to_drill(seeded_db):
    """Verify the full 7-hop path connects Player -> Report -> Symptom -> Pattern -> Adjustment -> Principle -> Drill."""
    client, _ = seeded_db

    explorer_data = reasoning.get_pattern_full_path(team_id="team_demo", pattern_id="pat_buildup", client=client)
    assert explorer_data.pattern_id == "pat_buildup"
    assert len(explorer_data.hops) > 0
    assert explorer_data.nodes_count >= 5
    assert explorer_data.edges_count >= 6
    assert "MATCH" in explorer_data.cypher_query

    first_hop = explorer_data.hops[0]
    assert first_hop.player_name != ""
    assert first_hop.situation != ""
    assert first_hop.symptom_name != ""
    assert first_hop.pattern_name == "Build-up connectivity breakdown"
    assert first_hop.adjustment_title != ""
    assert first_hop.principle_title != ""
    assert first_hop.drill_title != ""
    assert first_hop.drill_duration > 0


def test_action_fragment_decomposition_and_persistence(seeded_db):
    """Verify action fragment decomposition from adjustments and real persistence of status/feedback updates."""
    client, _ = seeded_db

    # 1. Retrieve fragments for adj_drop_dm
    adj_frags = reasoning.get_adjustment_fragments(adjustment_id="adj_drop_dm", client=client)
    assert len(adj_frags) == 4
    frag_ids = [f.id for f in adj_frags]
    assert "frag_01" in frag_ids
    assert "frag_02" in frag_ids

    # 2. Retrieve fragments for pattern
    pat_frags = reasoning.get_pattern_fragments(pattern_id="pat_buildup", client=client)
    assert len(pat_frags) >= 4

    # 3. Retrieve team fragments (Action Board)
    team_frags = reasoning.get_team_fragments(team_id="team_demo", client=client)
    assert len(team_frags) == 4

    # 4. Update fragment status and feedback
    target_frag_id = "frag_02"
    updated = reasoning.update_action_fragment(
        fragment_id=target_frag_id,
        status="in_progress",
        feedback="Helped immediately in training match",
        client=client,
    )
    assert updated.status == FragmentStatus.IN_PROGRESS
    assert updated.feedback == "Helped immediately in training match"

    # 5. Verify persistence in graph
    refetched = reasoning.get_adjustment_fragments(adjustment_id="adj_drop_dm", client=client)
    f2 = next(f for f in refetched if f.id == target_frag_id)
    assert f2.status == FragmentStatus.IN_PROGRESS
    assert f2.feedback == "Helped immediately in training match"

    # 6. Verify invalid status raises error
    with pytest.raises(ValueError, match="Invalid fragment status"):
        reasoning.update_action_fragment(fragment_id=target_frag_id, status="invalid_status", client=client)
