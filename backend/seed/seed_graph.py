"""MeshMat Knowledge Graph Seed Script

Per BLUEPRINT.md Section 7 & Section 12:
- 1 demo team ('Apex FC', code 'DEMO2026') with 15 players (11 starters plus 4 bench).
- Roster model allows growing past 15 players (up to 40).
- 10 struggle reports (3 build-up, 2 defensive, 2 finishing, 1 pressing, 2 spare).
- Complete tactical taxonomy: 14 symptoms, 5 patterns, 6 adjustments, 7 principles, 11 drills.
- Mappings connecting reports -> symptoms -> patterns -> adjustments -> principles -> drills.
- Action fragments assigned to players with status and feedback.
- Idempotent: running twice produces identical node and relationship counts with no duplicates.

Usage:
  python backend/seed/seed_graph.py [--db-path data/graph.rl]
"""

import argparse
from functools import lru_cache
import json
import os
import sys
from typing import Any, Dict, List, Optional

# Ensure backend directory is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.relate_client import DEFAULT_RUNTIME_GRAPH_PATH, RelateClient, get_relate_client
from app import queries


SEED_DATA_DIR = os.path.join(os.path.dirname(__file__), "data")


@lru_cache(maxsize=16)
def load_json(filename: str) -> Any:
    path = os.path.join(SEED_DATA_DIR, filename)
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


# Predefined domain taxonomy mappings
TAXONOMY_MAPPINGS = {
    "symptom_to_pattern": [
        ("sym_no_outlets", "pat_buildup"),
        ("sym_receiving_pressure", "pat_buildup"),
        ("sym_isolated_winger", "pat_buildup"),
        ("sym_central_congestion", "pat_buildup"),
        ("sym_space_behind_cb", "pat_rest_defense"),
        ("sym_turnover_rest_def", "pat_rest_defense"),
        ("sym_fullback_overload", "pat_wide_iso"),
        ("sym_slow_switch", "pat_wide_iso"),
        ("sym_disjointed_press", "pat_press_gaps"),
        ("sym_box_vacant", "pat_box_creation"),
        ("sym_rushed_finishing", "pat_box_creation"),
        ("sym_isolated_striker", "pat_box_creation"),
    ],
    "pattern_to_adjustment": [
        ("pat_buildup", "adj_drop_dm"),
        ("pat_buildup", "adj_staggered_pivot"),
        ("pat_rest_defense", "adj_invert_fb"),
        ("pat_wide_iso", "adj_wide_overload"),
        ("pat_press_gaps", "adj_compact_block"),
        ("pat_box_creation", "adj_striker_drop"),
    ],
    "adjustment_to_principle": [
        ("adj_drop_dm", "pri_overload_first"),
        ("adj_staggered_pivot", "pri_third_man"),
        ("adj_invert_fb", "pri_rest_defense"),
        ("adj_wide_overload", "pri_switch_tempo"),
        ("adj_compact_block", "pri_touchline_trap"),
        ("adj_striker_drop", "pri_half_space"),
        ("adj_striker_drop", "pri_box_occupation"),
    ],
    "principle_to_drill": [
        ("pri_overload_first", "drill_3v2_build"),
        ("pri_overload_first", "drill_first_phase_rondo"),
        ("pri_overload_first", "drill_5v5_diamond_pivot"),
        ("pri_overload_first", "drill_7v7_retreat_exit"),
        ("pri_third_man", "drill_4v3_rondo"),
        ("pri_third_man", "drill_9v9_third_man_wide"),
        ("pri_rest_defense", "drill_rest_def_counter"),
        ("pri_rest_defense", "drill_counter_press_3s"),
        ("pri_touchline_trap", "drill_touchline_press"),
        ("pri_touchline_trap", "drill_midblock_slide"),
        ("pri_box_occupation", "drill_box_delivery"),
        ("pri_switch_tempo", "drill_switch_play"),
        ("pri_switch_tempo", "drill_shadow_switch"),
        ("pri_half_space", "drill_false9_link"),
    ],
}


def seed_database(client: Optional[RelateClient] = None, db_path: Optional[str] = None) -> Dict[str, Any]:
    """
    Seeds the Relate graph database idempotently with all entities and relationships.
    Safe to run repeatedly; uses MERGE throughout.
    """
    if client is None:
        client = get_relate_client(db_path=db_path)
    client.connect()

    # 1. Teams
    teams_data = load_json("teams.json")
    for team in teams_data:
        client.execute(queries.MERGE_TEAM, {
            "id": team["id"],
            "name": team["name"],
            "code": team["code"],
            "format": team["format"],
            "createdAt": team["createdAt"],
        })

    # 2. Players & Team-Player edges
    players_data = load_json("players.json")
    for player in players_data:
        client.execute(queries.MERGE_PLAYER, {
            "id": player["id"],
            "teamId": player["teamId"],
            "memberId": player.get("memberId"),
            "name": player["name"],
            "number": player["number"],
            "position": player["position"],
            "status": player["status"],
            "playing": player["playing"],
            "preferredFoot": player.get("preferredFoot", "Right"),
            "canAlsoPlay": player.get("canAlsoPlay", []),
            "avatarUrl": player.get("avatarUrl"),
            "strengths": player.get("strengths", []),
            "weaknesses": player.get("weaknesses", []),
            "leadershipRole": player.get("leadershipRole", "none"),
            "significantFactor": player.get("significantFactor"),
            "pitchX": player.get("pitchX"),
            "pitchY": player.get("pitchY"),
            "slotId": player.get("slotId"),
            "slotLabel": player.get("slotLabel"),
        })
        client.execute(queries.MERGE_TEAM_PLAYER_EDGE, {
            "teamId": player["teamId"],
            "playerId": player["id"],
        })

    # 2b. Default Demo Squad Layout
    starters = [p for p in players_data if p.get("slotId")]
    if starters:
        layout_items = [
            {"slotId": p["slotId"], "playerId": p["id"], "x": p["pitchX"], "y": p["pitchY"], "label": p.get("slotLabel", p["position"])}
            for p in starters
        ]
        client.execute(queries.SAVE_TEAM_SQUAD_LAYOUT, {
            "teamId": "team_demo",
            "formation": "4-3-3",
            "squadLayout": json.dumps(layout_items),
        })

    # 2c. Materialize :SYNERGIZES_WITH chemistry edges in Relate graph
    try:
        from app.tactical_priors import compute_and_store_synergy_edges, seed_tactical_benchmarks
        compute_and_store_synergy_edges("team_demo", players_data, clear_existing=False)
        seed_tactical_benchmarks()
    except Exception as e:
        print(f"[!] Chemistry materialization note: {e}")

    # 3. Symptoms
    symptoms_data = load_json("symptoms.json")
    for symptom in symptoms_data:
        client.execute(queries.MERGE_SYMPTOM, {
            "id": symptom["id"],
            "name": symptom["name"],
            "category": symptom["category"],
        })

    # 4. Team Patterns
    patterns_data = load_json("patterns.json")
    for pattern in patterns_data:
        client.execute(queries.MERGE_TEAM_PATTERN, {
            "id": pattern["id"],
            "teamId": pattern["teamId"],
            "name": pattern["name"],
            "description": pattern["description"],
            "formats": pattern.get("formats", ["11v11"]),
        })

    # 5. Tactical Adjustments
    adjustments_data = load_json("adjustments.json")
    for adj in adjustments_data:
        client.execute(queries.MERGE_TACTICAL_ADJUSTMENT, {
            "id": adj["id"],
            "title": adj["title"],
            "description": adj["description"],
            "formationBefore": adj.get("formationBefore", "4-3-3"),
            "formationAfter": adj.get("formationAfter", "3-2-4-1"),
            "lanes": json.dumps(adj.get("lanes", [])),
            "moves": json.dumps(adj.get("moves", [])),
        })

    # 6. Tactical Principles
    principles_data = load_json("principles.json")
    for pri in principles_data:
        client.execute(queries.MERGE_TACTICAL_PRINCIPLE, {
            "id": pri["id"],
            "title": pri["title"],
            "description": pri["description"],
        })

    # 7. Drills
    drills_data = load_json("drills.json")
    for drill in drills_data:
        client.execute(queries.MERGE_DRILL, {
            "id": drill["id"],
            "title": drill["title"],
            "setup": drill["setup"],
            "coachingPoints": drill.get("coachingPoints", []),
            "durationMinutes": drill.get("durationMinutes", 20),
            "formats": drill.get("formats", ["11v11"]),
        })

    # 8. Struggle Reports & Player/Symptom Links
    reports_data = load_json("reports.json")
    for rep in reports_data:
        client.execute(queries.MERGE_STRUGGLE_REPORT, {
            "id": rep["id"],
            "teamId": rep["teamId"],
            "situation": rep["situation"],
            "comment": rep.get("comment", ""),
            "visibility": rep["visibility"],
            "createdAt": rep["createdAt"],
            "isSpare": rep.get("isSpare", False),
        })
        client.execute(queries.MERGE_PLAYER_SUBMITTED_REPORT, {
            "playerId": rep["playerId"],
            "reportId": rep["id"],
        })
        client.execute(queries.MERGE_REPORT_SYMPTOM_EDGE, {
            "reportId": rep["id"],
            "symptomId": rep["symptomId"],
        })

    # 9. Taxonomy Relationships
    for sym_id, pat_id in TAXONOMY_MAPPINGS["symptom_to_pattern"]:
        client.execute(queries.MERGE_SYMPTOM_PATTERN_EDGE, {
            "symptomId": sym_id,
            "patternId": pat_id,
        })

    for pat_id, adj_id in TAXONOMY_MAPPINGS["pattern_to_adjustment"]:
        client.execute(queries.MERGE_PATTERN_ADJUSTMENT_EDGE, {
            "patternId": pat_id,
            "adjustmentId": adj_id,
        })

    for adj_id, pri_id in TAXONOMY_MAPPINGS["adjustment_to_principle"]:
        client.execute(queries.MERGE_ADJUSTMENT_PRINCIPLE_EDGE, {
            "adjustmentId": adj_id,
            "principleId": pri_id,
        })

    for pri_id, drill_id in TAXONOMY_MAPPINGS["principle_to_drill"]:
        client.execute(queries.MERGE_PRINCIPLE_DRILL_EDGE, {
            "principleId": pri_id,
            "drillId": drill_id,
        })

    # 10. Action Fragments
    fragments_data = load_json("fragments.json")
    for frag in fragments_data:
        client.execute(queries.MERGE_ACTION_FRAGMENT, {
            "id": frag["id"],
            "teamId": frag["teamId"],
            "task": frag["task"],
            "kind": frag.get("kind", "player"),
            "status": frag.get("status", "todo"),
            "feedback": frag.get("feedback", ""),
            "updatedAt": frag.get("updatedAt", "2026-11-21T12:00:00Z"),
        })
        client.execute(queries.MERGE_FRAGMENT_EDGES, {
            "adjustmentId": frag["adjustmentId"],
            "fragmentId": frag["id"],
            "playerId": frag["playerId"],
        })

    # 11. Collect Verification Statistics
    total_nodes = client.execute(queries.COUNT_ALL_NODES)[0]["count"]
    total_rels = client.execute(queries.COUNT_ALL_RELATIONSHIPS)[0]["count"]
    node_counts = {row["label"]: row["count"] for row in client.execute(queries.COUNT_NODES_BY_LABEL)}

    stats = {
        "teams": len(teams_data),
        "players": len(players_data),
        "symptoms": len(symptoms_data),
        "patterns": len(patterns_data),
        "adjustments": len(adjustments_data),
        "principles": len(principles_data),
        "drills": len(drills_data),
        "reports": len(reports_data),
        "fragments": len(fragments_data),
        "total_nodes": total_nodes,
        "total_relationships": total_rels,
        "node_counts_by_label": node_counts,
    }

    return stats


def main():
    parser = argparse.ArgumentParser(description="Seed Relate graph with football intelligence demo data")
    parser.add_argument("--db-path", default=os.getenv("RELATE_GRAPH_PATH", str(DEFAULT_RUNTIME_GRAPH_PATH)), help="Path to Relate database file")
    args = parser.parse_args()

    print(f"[*] Seeding Relate database at: {args.db_path}")
    stats_first = seed_database(db_path=args.db_path)
    print(f"[*] First run complete: {stats_first['total_nodes']} nodes, {stats_first['total_relationships']} relationships.")

    print("[*] Running seed second time to verify idempotency (zero duplicates)...")
    stats_second = seed_database(db_path=args.db_path)
    print(f"[*] Second run complete: {stats_second['total_nodes']} nodes, {stats_second['total_relationships']} relationships.")

    assert stats_first["total_nodes"] == stats_second["total_nodes"], "Idempotency failed: node count changed"
    assert stats_first["total_relationships"] == stats_second["total_relationships"], "Idempotency failed: relationship count changed"

    print("\n--- Seed Verification Summary ---")
    for k, v in stats_second["node_counts_by_label"].items():
        print(f"  {k}: {v}")
    print(f"Total Nodes: {stats_second['total_nodes']}")
    print(f"Total Relationships: {stats_second['total_relationships']}")

    # Pattern check
    client = get_relate_client(db_path=args.db_path)
    patterns = client.execute(queries.DETECT_TEAM_PATTERNS, {"teamId": "team_demo"})
    print(f"\n[*] Detected Patterns: {len(patterns)}")
    for p in patterns:
        print(f"  - {p['pattern_name']}: {p['distinct_players']} distinct players, symptoms: {p['symptoms']}")
        print(f"    Fix: {p['adjustment_title']} -> Drill: {p['drill_title']}")

    client.close()
    print("\n[SUCCESS] Knowledge graph seed completed and verified.")


if __name__ == "__main__":
    main()
