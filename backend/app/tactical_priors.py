"""MeshMat Tactical Priors & Graph Chemistry Engine

Responsibilities:
1. Materialize SYNERGIZES_WITH and VULNERABLE_TO edges in Relate whenever:
   - Players are fielded (squad changes)
   - Captain / Vice-Captain is appointed
   - Players are added / edited
2. Seed TacticalSystem and OpponentBlock benchmark nodes with EXPLOITS_ZONE
   and COUNTERS relationships
3. Compute multi-hop triangle traversal scores that feed into the 4-tier
   pathway generator
4. Build the Judge-ready "chemistry chain" trace returned by /simulate

Chemistry scoring rules (all deterministic — no LLM):
  Playmaker → Speedster         +0.30 (through-ball combination)
  Playmaker → Clinical Finisher +0.25 (key-pass chain)
  Playmaker → Press Resistant   +0.20 (press-breaking triangle)
  Ball Winner → Playmaker        +0.22 (defensive pivot release)
  Captain (any pair)             +0.15 (leadership aura)
  Adjacent formation lanes       +0.12 (spatial proximity)
  CanAlsoPlay versatility overlap +0.08 per shared position
"""

import math
import time
from typing import Any, Dict, List, Optional, Tuple

from app.relate_client import get_relate_client
from app.graph import queries as gq


# ---------------------------------------------------------------------------
# Tactical System & Opponent Block seeds
# ---------------------------------------------------------------------------

TACTICAL_SYSTEMS = [
    {
        "id": "ts_tiki_taka",
        "name": "Tiki-Taka",
        "description": "Short-passing triangles and central overloads to maintain possession and progress through lines",
        "keyPrinciples": ["Third-man combinations", "Positional superiority", "Press triggers on loss"],
        "suitableAgainst": ["5_4_1", "4_4_2"],
    },
    {
        "id": "ts_gegenpressing",
        "name": "Gegenpressing",
        "description": "Immediate high-intensity counter-press after losing the ball to win it high up the pitch",
        "keyPrinciples": ["Immediate press on loss", "Vertical transitions", "Compact defensive block"],
        "suitableAgainst": ["4_3_3", "3_5_2"],
    },
    {
        "id": "ts_possession",
        "name": "Possession Control",
        "description": "Patient ball circulation exploiting width and depth to stretch opponent shape",
        "keyPrinciples": ["Width and depth", "CB inverted buildup", "Safe recycling outlets"],
        "suitableAgainst": ["4_3_3", "5_4_1"],
    },
    {
        "id": "ts_counter_attack",
        "name": "Counter-Attack",
        "description": "Compact defensive structure absorbing pressure then releasing pace behind defensive lines",
        "keyPrinciples": ["Low block compactness", "Transition speed", "Striker movement timing"],
        "suitableAgainst": ["4_3_3", "4_4_2"],
    },
    {
        "id": "ts_low_block",
        "name": "Low Block & Break",
        "description": "Deep 4-4-2 defensive shield with long target releases and set-piece threats",
        "keyPrinciples": ["Defensive compactness", "Aerial dominance", "Long target releases"],
        "suitableAgainst": ["5_4_1", "3_5_2"],
    },
]

OPPONENT_BLOCKS = [
    {
        "id": "ob_5_4_1",
        "name": "5-4-1 Low Block",
        "formation": "5-4-1",
        "defensiveShape": "Deep compact line denying central access",
        "weaknessZones": ["Wide channels behind wingbacks", "Far-post crosses", "Half-space runs"],
    },
    {
        "id": "ob_4_4_2",
        "name": "4-4-2 Mid-Block",
        "formation": "4-4-2",
        "defensiveShape": "Two rigid 4-player banks with centrally congested pivot",
        "weaknessZones": ["Half-space between midfield and defensive lines", "Third-man runs", "Switch of play"],
    },
    {
        "id": "ob_4_3_3",
        "name": "4-3-3 High Press",
        "formation": "4-3-3",
        "defensiveShape": "Aggressive front-three cutoff lines with midfield squeeze",
        "weaknessZones": ["Space in behind defensive line", "Quick 1-2 through press", "Wide channels"],
    },
    {
        "id": "ob_3_5_2",
        "name": "3-5-2 Compact",
        "formation": "3-5-2",
        "defensiveShape": "Wing-back overloads with congested central midfield trio",
        "weaknessZones": ["Outside the wingback positions", "Switching play quickly", "Central third-man"],
    },
]

# EXPLOITS_ZONE links: (systemId, blockId, zoneType, effectiveness 0.0-1.0)
EXPLOITS_ZONE_LINKS = [
    ("ts_tiki_taka",    "ob_5_4_1", "half_space_overload",    0.88),
    ("ts_tiki_taka",    "ob_4_4_2", "third_man_combination",  0.82),
    ("ts_gegenpressing","ob_4_3_3", "immediate_press_trigger", 0.91),
    ("ts_gegenpressing","ob_3_5_2", "vertical_transition",    0.76),
    ("ts_possession",   "ob_4_3_3", "width_stretch",           0.84),
    ("ts_possession",   "ob_5_4_1", "patient_circulation",     0.79),
    ("ts_counter_attack","ob_4_3_3","transition_behind_line",  0.90),
    ("ts_counter_attack","ob_4_4_2","direct_pace_release",     0.85),
    ("ts_low_block",    "ob_5_4_1", "set_piece_aerial",        0.78),
    ("ts_low_block",    "ob_3_5_2", "long_target_break",       0.73),
]

# COUNTERS links: (systemId, blockId, counterMethod, winRateBoost 0.0-0.3)
COUNTERS_LINKS = [
    ("ts_tiki_taka",    "ob_4_3_3", "press_resistance_triangle", 0.18),
    ("ts_gegenpressing","ob_4_4_2", "counter_press_on_midfield",  0.22),
    ("ts_possession",   "ob_3_5_2", "wide_overload_switch",       0.19),
    ("ts_counter_attack","ob_5_4_1","exploit_wingback_space",     0.24),
    ("ts_low_block",    "ob_4_3_3", "set_piece_aerial_threat",    0.21),
]

# Synergy archetype pairs and base bonus
FACTOR_SYNERGY_BONUSES: Dict[Tuple[str, str], float] = {
    ("Playmaker", "Speedster"):          0.30,
    ("Speedster", "Playmaker"):          0.30,
    ("Playmaker", "Clinical Finisher"):  0.25,
    ("Clinical Finisher", "Playmaker"):  0.25,
    ("Playmaker", "Press Resistant"):    0.20,
    ("Press Resistant", "Playmaker"):    0.20,
    ("Ball Winner", "Playmaker"):        0.22,
    ("Playmaker", "Ball Winner"):        0.22,
    ("Speedster", "Clinical Finisher"):  0.18,
    ("Clinical Finisher", "Speedster"):  0.18,
    ("Ball Winner", "Aerial Threat"):    0.15,
    ("Aerial Threat", "Ball Winner"):    0.15,
    ("Press Resistant", "Ball Winner"):  0.16,
    ("Ball Winner", "Press Resistant"):  0.16,
}

SYSTEM_TO_STYLE_MAP: Dict[str, str] = {
    "ts_tiki_taka":    "tiki_taka",
    "ts_gegenpressing":"gegenpressing",
    "ts_possession":   "possession",
    "ts_counter_attack":"counter_attack",
    "ts_low_block":    "low_block",
}

BLOCK_TO_SHAPE_MAP: Dict[str, str] = {
    "ob_5_4_1": "5_4_1",
    "ob_4_4_2": "4_4_2",
    "ob_4_3_3": "4_3_3",
    "ob_3_5_2": "3_5_2",
}


# ---------------------------------------------------------------------------
# Benchmark node seeding
# ---------------------------------------------------------------------------

def seed_tactical_benchmarks() -> Dict[str, int]:
    """Seed TacticalSystem and OpponentBlock nodes + their relationships.

    Safe to call multiple times (uses MERGE). Returns counts of nodes created.
    """
    client = get_relate_client()
    now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    created = {"systems": 0, "blocks": 0, "exploits": 0, "counters": 0}

    for ts in TACTICAL_SYSTEMS:
        client.execute(gq.MERGE_TACTICAL_SYSTEM, {
            "id": ts["id"],
            "name": ts["name"],
            "description": ts["description"],
            "keyPrinciples": str(ts["keyPrinciples"]),
            "suitableAgainst": str(ts["suitableAgainst"]),
        })
        created["systems"] += 1

    for ob in OPPONENT_BLOCKS:
        client.execute(gq.MERGE_OPPONENT_BLOCK, {
            "id": ob["id"],
            "name": ob["name"],
            "formation": ob["formation"],
            "defensiveShape": ob["defensiveShape"],
            "weaknessZones": str(ob["weaknessZones"]),
        })
        created["blocks"] += 1

    for (sys_id, blk_id, zone_type, effectiveness) in EXPLOITS_ZONE_LINKS:
        try:
            client.execute(gq.MERGE_SYSTEM_EXPLOITS_ZONE, {
                "systemId": sys_id,
                "blockId": blk_id,
                "zoneType": zone_type,
                "effectiveness": effectiveness,
            })
            created["exploits"] += 1
        except Exception:
            pass  # Node may not exist yet if called before seed

    for (sys_id, blk_id, counter_method, win_rate) in COUNTERS_LINKS:
        try:
            client.execute(gq.MERGE_SYSTEM_COUNTERS, {
                "systemId": sys_id,
                "blockId": blk_id,
                "counterMethod": counter_method,
                "winRateBoost": win_rate,
            })
            created["counters"] += 1
        except Exception:
            pass

    return created


# ---------------------------------------------------------------------------
# Chemistry scoring engine
# ---------------------------------------------------------------------------

FORMATION_LANE_PROXIMITY: Dict[str, List[str]] = {
    "GK":  ["CB", "LB", "RB"],
    "CB":  ["GK", "DM", "LB", "RB"],
    "LB":  ["CB", "LM", "LW", "DM"],
    "RB":  ["CB", "RM", "RW", "DM"],
    "DM":  ["CB", "LB", "RB", "CM"],
    "CM":  ["DM", "CAM", "LM", "RM"],
    "LM":  ["LB", "CM", "LW"],
    "RM":  ["RB", "CM", "RW"],
    "CAM": ["CM", "LW", "RW", "ST"],
    "LW":  ["LB", "LM", "CAM", "ST"],
    "RW":  ["RB", "RM", "CAM", "ST"],
    "ST":  ["CAM", "LW", "RW"],
}


def _base_chemistry(player_a: Dict[str, Any], player_b: Dict[str, Any]) -> Tuple[float, str]:
    """Return (base_score, link_type) for a pair of players."""
    fa = str(player_a.get("significantFactor") or "")
    fb = str(player_b.get("significantFactor") or "")
    pa = str(player_a.get("position") or "").upper()
    pb = str(player_b.get("position") or "").upper()
    la = str(player_a.get("leadershipRole") or "none").lower()
    lb = str(player_b.get("leadershipRole") or "none").lower()
    can_a = set(player_a.get("canAlsoPlay") or [])
    can_b = set(player_b.get("canAlsoPlay") or [])

    score = 0.50  # baseline
    link_type = "positional"

    # Factor archetype bonus
    pair_bonus = FACTOR_SYNERGY_BONUSES.get((fa, fb), 0.0)
    if pair_bonus > 0:
        score += pair_bonus
        if fa == "Playmaker" or fb == "Playmaker":
            link_type = "playmaker_channel"
        elif "Speedster" in (fa, fb):
            link_type = "speed_release"
        else:
            link_type = "factor_synergy"

    # Leadership aura bonus
    if la in ("captain", "vice_captain") or lb in ("captain", "vice_captain"):
        score += 0.15
        if link_type == "positional":
            link_type = "leadership_aura"

    # Adjacent lane bonus
    pos_a_root = pa.lstrip("L").lstrip("R")  # "LM" -> "M"
    adjacent = FORMATION_LANE_PROXIMITY.get(pa, [])
    if pb in adjacent:
        score += 0.12
        if link_type == "positional":
            link_type = "adjacent_lane"

    # CanAlsoPlay versatility overlap
    shared = can_a & can_b
    if shared:
        score += 0.08 * min(len(shared), 2)
        if link_type == "positional":
            link_type = "versatility_overlap"

    return round(min(score, 1.0), 3), link_type


def compute_and_store_synergy_edges(
    team_id: str,
    players: List[Dict[str, Any]],
    clear_existing: bool = True,
) -> List[Dict[str, Any]]:
    """Compute pairwise SYNERGIZES_WITH scores and persist to Relate graph.

    Args:
        team_id:        Team scope
        players:        List of player dicts (must have id, position, significantFactor,
                        leadershipRole, canAlsoPlay)
        clear_existing: If True, delete existing synergy edges first (re-materialize)

    Returns:
        List of edge dicts {from_id, to_id, chemistry_score, link_type}
    """
    client = get_relate_client()
    now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())

    if clear_existing:
        try:
            client.execute(gq.DELETE_TEAM_SYNERGY_EDGES, {"teamId": team_id})
        except Exception:
            pass

    edges = []
    for i, pa in enumerate(players):
        for j, pb in enumerate(players):
            if i >= j:
                continue
            score, link_type = _base_chemistry(pa, pb)
            if score < 0.55:
                continue  # skip weak pairs to avoid graph bloat
            try:
                client.execute(gq.MERGE_SYNERGY_EDGE, {
                    "teamId": team_id,
                    "fromPlayerId": pa["id"],
                    "toPlayerId": pb["id"],
                    "chemistryScore": score,
                    "linkType": link_type,
                    "createdAt": now,
                })
                edges.append({
                    "from_id": pa["id"],
                    "to_id": pb["id"],
                    "from_name": pa.get("name", ""),
                    "to_name": pb.get("name", ""),
                    "chemistry_score": score,
                    "link_type": link_type,
                })
            except Exception:
                pass  # Silently skip if either player node doesn't exist yet

    return edges


# ---------------------------------------------------------------------------
# Multi-hop triangle traversal
# ---------------------------------------------------------------------------

def get_passing_triangles(
    team_id: str,
    carrier_id: str,
    max_triangles: int = 5,
) -> List[Dict[str, Any]]:
    """Query Relate for multi-hop (1..3) passing triangles from a ball carrier.

    Returns list of triangle dicts with hop scores and Cypher trace.
    """
    client = get_relate_client()

    cypher_used = gq.TWO_HOP_TRIANGLE

    try:
        rows = client.execute(cypher_used, {
            "carrierId": carrier_id,
            "teamId": team_id,
            "limit": max_triangles,
        })
    except Exception:
        # Fallback: synergy edges may not exist yet — return empty
        rows = []

    triangles = []
    for row in rows:
        carrier_factor = str(row.get("carrier_factor") or "")
        support_factor = str(row.get("support_factor") or "")
        runner_factor  = str(row.get("runner_factor")  or "")

        # Build human-readable chain label
        chain_label = (
            f"#{row.get('carrier_number', '?')} {row.get('carrier_name', '')} "
            f"[{carrier_factor or 'Player'}] "
            f"—({row.get('hop1_score', 0):.2f} SYNERGIZES_WITH)→ "
            f"#{row.get('support_number', '?')} {row.get('support_name', '')} "
            f"[{support_factor or 'Player'}] "
            f"—({row.get('hop2_score', 0):.2f})→ "
            f"#{row.get('runner_number', '?')} {row.get('runner_name', '')} "
            f"[{runner_factor or 'Player'}]"
        )

        triangles.append({
            "carrier_id":    row.get("carrier_id"),
            "carrier_name":  row.get("carrier_name"),
            "carrier_number":row.get("carrier_number"),
            "carrier_factor":carrier_factor,
            "support_id":    row.get("support_id"),
            "support_name":  row.get("support_name"),
            "support_number":row.get("support_number"),
            "support_factor":support_factor,
            "runner_id":     row.get("runner_id"),
            "runner_name":   row.get("runner_name"),
            "runner_number": row.get("runner_number"),
            "runner_factor": runner_factor,
            "avg_chemistry": float(row.get("avg_chemistry") or 0.0),
            "hop1_score":    float(row.get("hop1_score") or 0.0),
            "hop2_score":    float(row.get("hop2_score") or 0.0),
            "hop1_link_type":str(row.get("hop1_link_type") or ""),
            "hop2_link_type":str(row.get("hop2_link_type") or ""),
            "chain_label":   chain_label,
        })

    return triangles


def get_cypher_trace_for_carrier(carrier_id: str, team_id: str) -> str:
    """Return the Cypher string used for the triangle traversal (for Judge Drawer)."""
    # Substitute params for display — not for execution
    return (
        gq.TWO_HOP_TRIANGLE
        .replace("$carrierId", f'"{carrier_id}"')
        .replace("$teamId",   f'"{team_id}"')
        .replace("$limit",    "5")
        .strip()
    )


# ---------------------------------------------------------------------------
# Elite System Alignment scoring
# ---------------------------------------------------------------------------

def compute_elite_alignment(
    playstyle: str,
    opponent_shape: str,
    cosine_fit: float,
    triangles: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Compute Elite System Alignment % combining graph chemistry + cosine fit.

    Returns:
        {
            alignment_pct: int,       # 0-100
            system_name: str,
            block_name: str,
            graph_bonus: float,
            exploits_zone: str | None,
            counters_method: str | None,
        }
    """
    # Map playstyle -> system id
    style_to_sys = {v: k for k, v in SYSTEM_TO_STYLE_MAP.items()}
    sys_id = style_to_sys.get(playstyle, "")
    blk_id_map = {"5_4_1": "ob_5_4_1", "4_4_2": "ob_4_4_2", "4_3_3": "ob_4_3_3", "3_5_2": "ob_3_5_2"}
    blk_id = blk_id_map.get(opponent_shape, "")

    # Lookup EXPLOITS_ZONE effectiveness
    exploits_zone = None
    exploits_effectiveness = 0.0
    for (s, b, zone_type, eff) in EXPLOITS_ZONE_LINKS:
        if s == sys_id and b == blk_id:
            exploits_zone = zone_type.replace("_", " ").title()
            exploits_effectiveness = eff
            break

    counters_method = None
    counters_boost = 0.0
    for (s, b, method, boost) in COUNTERS_LINKS:
        if s == sys_id and b == blk_id:
            counters_method = method.replace("_", " ").title()
            counters_boost = boost
            break

    # Graph chemistry bonus from best triangle avg
    graph_bonus = 0.0
    if triangles:
        best = max(t["avg_chemistry"] for t in triangles)
        graph_bonus = round(best * 0.15, 3)  # Up to 15% boost

    # Combine: cosine_fit (0-1) + exploits_effectiveness bonus + counters_boost + graph
    raw = (
        cosine_fit * 0.55
        + exploits_effectiveness * 0.25
        + counters_boost * 0.10
        + graph_bonus
    )
    alignment_pct = int(min(99, max(50, round(raw * 100))))

    system_name = next((ts["name"] for ts in TACTICAL_SYSTEMS if ts["id"] == sys_id), playstyle.replace("_", " ").title())
    block_name  = next((ob["name"] for ob in OPPONENT_BLOCKS  if ob["id"] == blk_id),  opponent_shape.replace("_", "-"))

    return {
        "alignment_pct":    alignment_pct,
        "system_name":      system_name,
        "block_name":       block_name,
        "graph_bonus":      graph_bonus,
        "exploits_zone":    exploits_zone,
        "counters_method":  counters_method,
        "cosine_fit":       round(cosine_fit, 3),
    }


# ---------------------------------------------------------------------------
# Public entry-point for simulate route
# ---------------------------------------------------------------------------

def enrich_simulation_with_graph(
    team_id: str,
    carrier_id: str,
    players: List[Dict[str, Any]],
    playstyle: str,
    opponent_shape: str,
    cosine_fit: float,
) -> Dict[str, Any]:
    """Main integration point called by simulate.py.

    Returns the graphTrace dict appended to the /simulate response:
    {
        chemistry_chain: [...],
        best_triangle: {...},
        elite_alignment: {...},
        cypher_query: str,
        passing_triangles: [...],
    }
    """
    # Lazily materialize synergy edges (re-use cached if present)
    # Only recompute if no edges exist for this team (cheap check)
    client = get_relate_client()
    existing_check: List[Dict[str, Any]] = []
    try:
        existing_check = client.execute(
            "MATCH (p:Player {teamId: $teamId})-[r:SYNERGIZES_WITH]->() RETURN count(r) AS c LIMIT 1",
            {"teamId": team_id},
        )
    except Exception:
        pass

    edge_count = int(existing_check[0].get("c", 0)) if existing_check else 0
    if edge_count == 0 and players:
        compute_and_store_synergy_edges(team_id, players, clear_existing=False)

    # Get chemistry chain for this carrier
    chem_chain: List[Dict[str, Any]] = []
    try:
        chem_rows = client.execute(gq.GET_CHEMISTRY_CHAIN_FOR_CARRIER, {
            "carrierId": carrier_id,
            "teamId": team_id,
        })
        for row in chem_rows:
            chem_chain.append({
                "carrier_id":     row.get("carrier_id"),
                "carrier_name":   row.get("carrier_name"),
                "carrier_number": row.get("carrier_number"),
                "carrier_factor": row.get("carrier_factor"),
                "mate_id":        row.get("mate_id"),
                "mate_name":      row.get("mate_name"),
                "mate_number":    row.get("mate_number"),
                "mate_factor":    row.get("mate_factor"),
                "chemistry_score":float(row.get("chemistry_score") or 0.0),
                "link_type":      row.get("link_type"),
            })
    except Exception:
        pass

    # Get passing triangles
    triangles = get_passing_triangles(team_id, carrier_id)

    # Elite alignment
    alignment = compute_elite_alignment(playstyle, opponent_shape, cosine_fit, triangles)

    # Cypher trace (displayed in Judge Drawer)
    cypher_trace = get_cypher_trace_for_carrier(carrier_id, team_id)

    # Build chain label string from chemistry_chain
    chain_label = ""
    if chem_chain:
        first = chem_chain[0]
        chain_label = (
            f"#{first.get('carrier_number', '?')} {first.get('carrier_name', '')} "
            f"[{first.get('carrier_factor') or 'Player'}] "
            f"—({first.get('chemistry_score', 0):.2f} SYNERGIZES_WITH)→ "
            f"#{first.get('mate_number', '?')} {first.get('mate_name', '')}"
        )
        if len(chem_chain) > 1:
            second = chem_chain[1]
            chain_label += (
                f" [{first.get('mate_factor') or 'Player'}] "
                f"—({second.get('chemistry_score', 0):.2f})→ "
                f"#{second.get('mate_number', '?')} {second.get('mate_name', '')}"
            )

    best_triangle = triangles[0] if triangles else None

    return {
        "chemistry_chain":  chem_chain,
        "chain_label":      chain_label,
        "best_triangle":    best_triangle,
        "passing_triangles":triangles,
        "elite_alignment":  alignment,
        "cypher_query":     cypher_trace,
    }
