"""MeshMat Refined Hybrid ML Tactical & Set-Piece Engine

Zero-external-API, fast mathematical/ML models implemented in Python & NumPy:
1. 14D L2-Normalized Cosine Similarity (Player-Role & Playstyle Fit)
2. Graph-Weighted Markov Pass Matrix + Softmax Transition Probability
3. 2D Gaussian Pitch Control Model (vacated half-space pocket finder)
4. Set-Piece Role Assignment Optimizer (Throw-Ins & 4 Free-Kick types)
5. Multi-Step Synchronized 22-Player Trajectory Generator with LRU Caching
"""

from functools import lru_cache
import math
import time
from typing import Any, Dict, List, Optional, Tuple
import numpy as np

# --- 14D Feature Names ---
# 0: central_vs_wide (GK/CB/DM/CM/CAM/ST = 1.0; LB/RB/LWB/RWB/LM/RM/LW/RW = 0.0)
# 1: defensive_anchor (GK/CB/DM, Ball Winner, Interceptions)
# 2: buildup_passing (Playmaker, Vision, Passing Range, First Touch)
# 3: press_resistance (Press Resistant, Agility, Close Control, Dribbling)
# 4: vertical_pace (Speedster, Pace, Acceleration, Counter-Attack)
# 5: aerial_dominance (Aerial Threat, Heading, Jumping, Target Man)
# 6: clinical_finishing (Clinical Finisher, Long Shots, Composure, Poacher)
# 7: work_rate_stamina (High Stamina, Relentless Press, Work Rate)
# 8: foot_left (1.0 for Left, 0.5 for Both, 0.0 for Right)
# 9: foot_right (1.0 for Right, 0.5 for Both, 0.0 for Left)
# 10: versatility_depth (can_also_play count / 4.0)
# 11: weakness_integrity (1.0 - penalty for severe weaknesses)
# 12: leadership_aura (1.0 for Captain, 0.6 for Vice Captain, 0.0 otherwise)
# 13: tactical_iq (Tactical Intelligence, Anticipation, Positioning)

PLAYSTYLE_ARCHETYPES = {
    "tiki_taka": np.array([0.6, 0.4, 0.95, 0.90, 0.4, 0.3, 0.7, 0.8, 0.5, 0.5, 0.7, 0.85, 0.6, 0.95], dtype=np.float32),
    "gegenpressing": np.array([0.5, 0.85, 0.65, 0.80, 0.90, 0.5, 0.75, 0.95, 0.5, 0.5, 0.6, 0.80, 0.75, 0.85], dtype=np.float32),
    "possession": np.array([0.5, 0.6, 0.90, 0.85, 0.5, 0.4, 0.65, 0.75, 0.5, 0.5, 0.8, 0.90, 0.65, 0.90], dtype=np.float32),
    "counter_attack": np.array([0.4, 0.75, 0.70, 0.60, 0.95, 0.8, 0.85, 0.80, 0.5, 0.5, 0.5, 0.75, 0.6, 0.75], dtype=np.float32),
    "low_block": np.array([0.7, 0.95, 0.50, 0.45, 0.70, 0.90, 0.70, 0.85, 0.5, 0.5, 0.5, 0.90, 0.8, 0.80], dtype=np.float32),
}

OPPONENT_SHAPE_MODIFIERS = {
    "5_4_1": np.array([0.4, 0.3, 0.9, 0.85, 0.6, 0.7, 0.85, 0.7, 0.5, 0.5, 0.7, 0.8, 0.6, 0.9], dtype=np.float32),  # Need wide overloads & composure
    "4_4_2": np.array([0.6, 0.6, 0.8, 0.8, 0.8, 0.6, 0.75, 0.8, 0.5, 0.5, 0.6, 0.8, 0.6, 0.8], dtype=np.float32),    # Need half-space line-breaking
    "4_3_3": np.array([0.5, 0.8, 0.75, 0.9, 0.75, 0.5, 0.7, 0.9, 0.5, 0.5, 0.7, 0.85, 0.7, 0.85], dtype=np.float32),   # Need press resistance under high press
    "3_5_2": np.array([0.3, 0.5, 0.85, 0.75, 0.85, 0.6, 0.7, 0.8, 0.5, 0.5, 0.8, 0.8, 0.6, 0.8], dtype=np.float32),   # Need wide switches behind wingbacks
}


# --- 12x8 Expected Threat (xT) Grid & Net xT Gain Model ---
# Modeled after Karun Singh's 12x8 spatial Expected Threat framework.
# x: 12 zones from own goal (col 0) to opponent goal (col 11).
# y: 8 zones from left touchline (row 0) to right touchline (row 7).
# Values rise smoothly from ~0.005 (deep defensive corners) to 0.028 (Zone 14 central attacking third)
# and peaking at 0.25+ inside the central 6-yard box.
XT_GRID_12X8: np.ndarray = np.array([
    # col 0 (own 18yd) -> col 11 (opp 6yd box)
    [0.005, 0.007, 0.009, 0.012, 0.015, 0.018, 0.024, 0.033, 0.048, 0.068, 0.088, 0.105], # row 0 (wide left)
    [0.006, 0.008, 0.010, 0.013, 0.017, 0.021, 0.028, 0.040, 0.062, 0.095, 0.138, 0.170], # row 1 (left flank)
    [0.007, 0.009, 0.012, 0.016, 0.020, 0.026, 0.036, 0.054, 0.088, 0.142, 0.215, 0.245], # row 2 (left half-space)
    [0.008, 0.010, 0.013, 0.018, 0.023, 0.030, 0.044, 0.070, 0.115, 0.185, 0.265, 0.295], # row 3 (central goal mouth)
    [0.008, 0.010, 0.013, 0.018, 0.023, 0.030, 0.044, 0.070, 0.115, 0.185, 0.265, 0.295], # row 4 (central goal mouth)
    [0.007, 0.009, 0.012, 0.016, 0.020, 0.026, 0.036, 0.054, 0.088, 0.142, 0.215, 0.245], # row 5 (right half-space)
    [0.006, 0.008, 0.010, 0.013, 0.017, 0.021, 0.028, 0.040, 0.062, 0.095, 0.138, 0.170], # row 6 (right flank)
    [0.005, 0.007, 0.009, 0.012, 0.015, 0.018, 0.024, 0.033, 0.048, 0.068, 0.088, 0.105], # row 7 (wide right)
], dtype=np.float32)


def get_expected_threat_at(x: float, y: float) -> float:
    """Computes continuous bilinear interpolation of Expected Threat (xT) on [0, 100] coordinates."""
    clamped_x = max(0.0, min(100.0, float(x)))
    clamped_y = max(0.0, min(100.0, float(y)))

    # Map pitch percentage (0..100) to grid fractional index:
    # 12 columns: index in [0, 11]
    # 8 rows: index in [0, 7]
    gx = (clamped_x / 100.0) * 11.0
    gy = (clamped_y / 100.0) * 7.0

    x0 = int(math.floor(gx))
    x1 = min(x0 + 1, 11)
    y0 = int(math.floor(gy))
    y1 = min(y0 + 1, 7)

    wx = gx - x0
    wy = gy - y0

    v00 = float(XT_GRID_12X8[y0, x0])
    v01 = float(XT_GRID_12X8[y0, x1])
    v10 = float(XT_GRID_12X8[y1, x0])
    v11 = float(XT_GRID_12X8[y1, x1])

    # Bilinear interpolation
    top = (1.0 - wx) * v00 + wx * v01
    bot = (1.0 - wx) * v10 + wx * v11
    val = (1.0 - wy) * top + wy * bot

    return round(val, 4)


def compute_net_xt_gain(
    from_coords: Dict[str, float],
    to_coords: Dict[str, float],
    prob_percent: float,
) -> Dict[str, float]:
    """Calculates start xT, target xT, net gain, and expected value weighted by completion prob."""
    xt_start = get_expected_threat_at(from_coords.get("x", 50.0), from_coords.get("y", 50.0))
    xt_end = get_expected_threat_at(to_coords.get("x", 50.0), to_coords.get("y", 50.0))
    net_gain = round(xt_end - xt_start, 3)
    p = max(0.0, min(1.0, prob_percent / 100.0))
    expected_threat = round(p * net_gain, 4)

    return {
        "xtStart": xt_start,
        "xtEnd": xt_end,
        "netXtGain": net_gain,
        "expectedThreatValue": expected_threat,
    }


# --- Graph Centrality & Build-Up Bottleneck Detection ---

def compute_centrality_analysis(
    players: List[Dict[str, Any]],
    playstyle: str = "tiki_taka",
    opponent_shape: str = "4_4_2",
) -> Dict[str, Any]:
    """Computes PageRank and Brandes Shortest-Path Betweenness Centrality on the 11x11 Markov + Synergy matrix.

    Identifies:
    - Primary network hub player (build-up bottleneck)
    - Vulnerability score under opponent press
    - Press trap warning if high press or mid-block target the hub
    - 3-player bypass triangle with maximum synergy around the marked hub
    """
    n = len(players)
    if n < 3:
        return {
            "hubPlayer": None,
            "isIsolatedWarning": False,
            "warningMessage": "",
            "bypassTriangle": [],
            "centralityMetrics": {},
        }

    # 1. Build row-normalized Markov transition + Synergy adjacency matrix A
    adj = np.zeros((n, n), dtype=np.float32)
    for i in range(n):
        pi = players[i]
        xi = float(pi.get("x", 20.0))
        yi = float(pi.get("y", 50.0))
        pos_i = str(pi.get("position", "")).upper()
        vi = encode_player_14d(pi)

        for j in range(n):
            if i == j:
                continue
            pj = players[j]
            xj = float(pj.get("x", 30.0))
            yj = float(pj.get("y", 50.0))
            vj = encode_player_14d(pj)

            dist = math.hypot(xj - xi, yj - yi)
            syn = cosine_similarity(vi, vj)

            # Proximity weight: distance penalty
            w = max(0.05, syn) / max(1.0, (dist / 22.0) ** 1.2)

            # Central midfield/pivot connection boost
            if "DM" in pos_i or "CM" in pos_i:
                w *= 1.45
            if "CB" in pos_i and ("DM" in str(pj.get("position", "")).upper() or "CM" in str(pj.get("position", "")).upper()):
                w *= 1.35

            adj[i, j] = w

        row_sum = adj[i].sum()
        if row_sum > 1e-6:
            adj[i] /= row_sum
        else:
            adj[i] = 1.0 / (n - 1)
            adj[i, i] = 0.0

    # 2. PageRank via Power Iteration (damping d = 0.85)
    d = 0.85
    pr = np.full(n, 1.0 / n, dtype=np.float32)
    teleport = (1.0 - d) / n

    for _ in range(40):
        pr_next = np.full(n, teleport, dtype=np.float32)
        for i in range(n):
            pr_next += d * pr[i] * adj[i]
        pr = pr_next / pr_next.sum()

    # 3. Brandes' Algorithm for Betweenness Centrality on -log(P_ij) distances
    betweenness = np.zeros(n, dtype=np.float32)
    dist_matrix = np.full((n, n), 1e9, dtype=np.float32)
    for i in range(n):
        for j in range(n):
            if i != j and adj[i, j] > 1e-6:
                dist_matrix[i, j] = -math.log(max(1e-4, float(adj[i, j])))

    for s in range(n):
        # Dijkstra from s
        S = []
        P: Dict[int, List[int]] = {w: [] for w in range(n)}
        sigma = np.zeros(n, dtype=np.float32)
        sigma[s] = 1.0
        d_val = np.full(n, 1e9, dtype=np.float32)
        d_val[s] = 0.0
        visited = set()

        while len(visited) < n:
            min_u = -1
            min_d = 1e9
            for u in range(n):
                if u not in visited and d_val[u] < min_d:
                    min_d = d_val[u]
                    min_u = u
            if min_u == -1 or min_d >= 1e8:
                break
            visited.add(min_u)
            S.append(min_u)

            for v in range(n):
                if v == min_u or v in visited:
                    continue
                weight = dist_matrix[min_u, v]
                if weight >= 1e8:
                    continue
                if d_val[min_u] + weight < d_val[v] - 1e-5:
                    d_val[v] = d_val[min_u] + weight
                    sigma[v] = sigma[min_u]
                    P[v] = [min_u]
                elif abs(d_val[min_u] + weight - d_val[v]) <= 1e-5:
                    sigma[v] += sigma[min_u]
                    P[v].append(min_u)

        delta = np.zeros(n, dtype=np.float32)
        while S:
            w = S.pop()
            for v in P[w]:
                if sigma[w] > 1e-6:
                    delta[v] += (sigma[v] / sigma[w]) * (1.0 + delta[w])
            if w != s:
                betweenness[w] += delta[w]

    # Normalize betweenness to [0, 1]
    denom = max(1e-6, (n - 1) * (n - 2))
    norm_bet = betweenness / denom
    if norm_bet.max() > 0:
        norm_bet = norm_bet / norm_bet.max()

    # 4. Composite Hub / Vulnerability Score
    metrics: Dict[str, Dict[str, Any]] = {}
    best_hub_idx = 0
    highest_vuln = -1.0

    for i, p in enumerate(players):
        pid = str(p.get("id"))
        p_pr = float(pr[i])
        p_bet = float(norm_bet[i])
        pos = str(p.get("position", "")).upper()
        factor = str(p.get("significantFactor", ""))

        # Central pivots or deep playmakers carry the highest operational bottleneck risk
        pos_multiplier = 1.35 if any(x in pos for x in ["DM", "CM", "CB"]) else 0.9
        factor_bonus = 0.15 if factor in ("Deep-Lying Playmaker", "Playmaker", "Press Resistant") else 0.0

        vuln_score = round(float(np.clip((p_pr * 2.8 + p_bet * 0.45 + factor_bonus) * pos_multiplier, 0.05, 0.98)), 3)

        metrics[pid] = {
            "pageRank": round(p_pr, 4),
            "betweenness": round(p_bet, 4),
            "vulnerabilityScore": vuln_score,
        }

        if vuln_score > highest_vuln:
            highest_vuln = vuln_score
            best_hub_idx = i

    hub = players[best_hub_idx]
    hub_id = str(hub.get("id"))
    hub_name = hub.get("name", "Deep Pivot")
    hub_num = hub.get("number", 13)
    hub_metrics = metrics[hub_id]

    # 5. Press Trap Alert: Trigger if opponent plays 4-3-3 High Press or 4-4-2 Mid-Block and vulnerability >= 0.42
    is_opp_press = (
        opponent_shape in ["4_3_3", "4-3-3", "4_4_2", "4-4-2"]
        or "press" in playstyle.lower()
    )
    is_isolated_warning = bool(is_opp_press and highest_vuln >= 0.42)

    progression_pct = int(round(highest_vuln * 65.0))
    short_hub_name = hub_name.split()[-1]
    warning_msg = (
        f"Press Trap Alert: #{hub_num} {short_hub_name} carries {progression_pct}% of build-up progression — use 3rd-man bypass triangle"
        if is_isolated_warning
        else f"Network Anchor: #{hub_num} {short_hub_name} orchestrates progression (vulnerability: {highest_vuln})"
    )

    # 6. Bypass Triangle: Pick 3 highest-synergy teammates around the hub to bypass pressing line
    teammates = [p for i, p in enumerate(players) if i != best_hub_idx]
    hub_vec = encode_player_14d(hub)

    # Score each non-hub pair + anchor
    def teammate_score(p: Dict[str, Any]) -> float:
        pv = encode_player_14d(p)
        pos = str(p.get("position", "")).upper()
        bonus = 0.4 if any(x in pos for x in ["LB", "RB", "CB", "CM", "AM"]) else 0.1
        return cosine_similarity(hub_vec, pv) + bonus

    sorted_teammates = sorted(teammates, key=teammate_score, reverse=True)
    bypass_triangle = [hub_id] + [str(p["id"]) for p in sorted_teammates[:2]]

    return {
        "hubPlayer": {
            "id": hub_id,
            "name": hub_name,
            "number": hub_num,
            "position": hub.get("position", "DM"),
            "pageRank": hub_metrics["pageRank"],
            "betweenness": hub_metrics["betweenness"],
            "vulnerabilityScore": highest_vuln,
        },
        "isIsolatedWarning": is_isolated_warning,
        "warningMessage": warning_msg,
        "bypassTriangle": bypass_triangle,
        "centralityMetrics": metrics,
    }


def l2_normalize(vec: np.ndarray) -> np.ndarray:
    norm = np.linalg.norm(vec)
    if norm < 1e-9:
        return vec
    return vec / norm


def cosine_similarity(u: np.ndarray, v: np.ndarray) -> float:
    u_norm = l2_normalize(u)
    v_norm = l2_normalize(v)
    dot = float(np.dot(u_norm, v_norm))
    # Map [-1, 1] to [0.00, 1.00] with tactical calibration
    return float(np.clip((dot + 1.0) / 2.0, 0.0, 1.0))


def encode_player_14d(player: Dict[str, Any]) -> np.ndarray:
    """Encodes a player dictionary into an L2-normalized 14-dimensional tactical vector."""
    v = np.zeros(14, dtype=np.float32)

    pos = str(player.get("position", "")).upper()
    sf = str(player.get("significantFactor") or "")
    strengths = [s.lower() for s in (player.get("strengths") or [])]
    weaknesses = [w.lower() for w in (player.get("weaknesses") or [])]
    can_also_play = player.get("canAlsoPlay") or []
    foot = str(player.get("preferredFoot") or "Right").capitalize()
    leadership = str(player.get("leadershipRole") or "none").lower()

    # 0: Central vs Wide
    if any(p in pos for p in ["GK", "CB", "DM", "CM", "CAM", "ST"]):
        v[0] = 1.0
    elif any(p in pos for p in ["LB", "RB", "LWB", "RWB", "LM", "RM", "LW", "RW"]):
        v[0] = 0.1
    else:
        v[0] = 0.5

    # 1: Defending
    def_score = 0.2
    if "GK" in pos:
        def_score = 1.0
    elif "CB" in pos:
        def_score = 0.95
    elif "DM" in pos:
        def_score = 0.85
    elif "LB" in pos or "RB" in pos:
        def_score = 0.70
    elif "CM" in pos:
        def_score = 0.55
    if sf == "Ball Winner":
        def_score += 0.25
    if any("tackl" in s or "intercept" in s or "defen" in s for s in strengths):
        def_score += 0.15
    v[1] = min(def_score, 1.0)

    # 2: Buildup Passing
    pass_score = 0.3
    if any(p in pos for p in ["CM", "DM", "CAM"]):
        pass_score = 0.75
    elif "CB" in pos:
        pass_score = 0.55
    if sf == "Playmaker":
        pass_score += 0.30
    if any("pass" in s or "vision" in s or "range" in s or "touch" in s for s in strengths):
        pass_score += 0.20
    v[2] = min(pass_score, 1.0)

    # 3: Press Resistance
    press_score = 0.35
    if sf == "Press Resistant":
        press_score += 0.35
    if any("dribbl" in s or "agil" in s or "control" in s or "retention" in s for s in strengths):
        press_score += 0.25
    v[3] = min(press_score, 1.0)

    # 4: Vertical Pace
    pace_score = 0.35
    if any(p in pos for p in ["LW", "RW", "ST", "LWB", "RWB"]):
        pace_score = 0.70
    if sf == "Speedster":
        pace_score += 0.35
    if any("pace" in s or "speed" in s or "sprint" in s or "accelerat" in s for s in strengths):
        pace_score += 0.25
    v[4] = min(pace_score, 1.0)

    # 5: Aerial Dominance
    aerial_score = 0.3
    if any(p in pos for p in ["CB", "ST", "GK"]):
        aerial_score = 0.65
    if sf == "Aerial Threat":
        aerial_score += 0.40
    if any("head" in s or "aerial" in s or "jump" in s or "physic" in s for s in strengths):
        aerial_score += 0.25
    v[5] = min(aerial_score, 1.0)

    # 6: Clinical Finishing
    fin_score = 0.2
    if any(p in pos for p in ["ST", "CAM", "LW", "RW"]):
        fin_score = 0.70
    if sf == "Clinical Finisher":
        fin_score += 0.40
    if any("finish" in s or "shot" in s or "goal" in s or "poach" in s for s in strengths):
        fin_score += 0.25
    v[6] = min(fin_score, 1.0)

    # 7: Work Rate & Stamina
    stamina_score = 0.6
    if any("stamina" in s or "work" in s or "press" in s or "box-to-box" in s for s in strengths):
        stamina_score += 0.3
    v[7] = min(stamina_score, 1.0)

    # 8 & 9: Preferred Foot
    if foot == "Left":
        v[8] = 1.0
        v[9] = 0.1
    elif foot == "Both":
        v[8] = 0.85
        v[9] = 0.85
    else:  # Right default
        v[8] = 0.1
        v[9] = 1.0

    # 10: Versatility Depth
    v[10] = min(len(can_also_play) / 4.0, 1.0)

    # 11: Weakness Integrity (1.0 - penalties)
    penalty = 0.0
    for w in weaknesses:
        if any(term in w for term in ["watch", "slow", "heavy", "panic", "touch", "stamina"]):
            penalty += 0.15
    v[11] = max(0.2, 1.0 - penalty)

    # 12: Leadership Aura
    if leadership == "captain":
        v[12] = 1.0
    elif leadership == "vice_captain":
        v[12] = 0.65
    else:
        v[12] = 0.1

    # 13: Tactical IQ
    iq_score = 0.5
    if sf in ["Playmaker", "Ball Winner", "Press Resistant"]:
        iq_score += 0.25
    if any("tact" in s or "anticipat" in s or "position" in s for s in strengths):
        iq_score += 0.25
    v[13] = min(iq_score, 1.0)

    return l2_normalize(v)


@lru_cache(maxsize=32)
def _get_target_style_vector(playstyle: str, opp_shape: str) -> np.ndarray:
    style_vec = PLAYSTYLE_ARCHETYPES.get(playstyle, PLAYSTYLE_ARCHETYPES["tiki_taka"])
    shape_mod = OPPONENT_SHAPE_MODIFIERS.get(opp_shape, OPPONENT_SHAPE_MODIFIERS["4_4_2"])
    return l2_normalize(style_vec * 0.7 + shape_mod * 0.3)


def compute_squad_tactical_fits(
    players: List[Dict[str, Any]],
    playstyle: str = "tiki_taka",
    opp_shape: str = "4_4_2",
) -> Dict[str, Any]:
    """Computes exact 14D Cosine Similarity fits for all players against playstyle & opponent."""
    if not players:
        return {
            "overallFit": 0.85,
            "overallFitPercent": 85,
            "playerFits": {},
        }

    target_vec = _get_target_style_vector(playstyle, opp_shape)

    fits = {}
    total_score = 0.0
    for idx, p in enumerate(players):
        pid = str(p.get("id") or p.get("number") or f"p_{idx}")
        p_vec = encode_player_14d(p)
        score = float(cosine_similarity(p_vec, target_vec))
        # Scaled realistic match fitness (0.60 to 0.99)
        scaled_fit = round(float(np.clip(0.60 + score * 0.38, 0.60, 0.99)), 3)
        fits[pid] = {
            "fitScore": scaled_fit,
            "fitPercent": int(round(scaled_fit * 100)),
            "vector14D": [round(float(x), 3) for x in p_vec.tolist()],
        }
        total_score += scaled_fit

    avg_fit = round(total_score / max(len(players), 1), 3)
    return {
        "overallFit": avg_fit,
        "overallFitPercent": int(round(avg_fit * 100)),
        "playerFits": fits,
    }


# --- 2. Graph-Weighted Markov Pass Matrix + Softmax Probability ---


def _extract_attr_score(player: Dict[str, Any], keys: Tuple[str, ...], default: float = 70.0) -> float:
    attrs = player.get("attributes") if isinstance(player.get("attributes"), dict) else {}
    vals: List[float] = []
    for k in keys:
        v = player.get(k, attrs.get(k))
        if isinstance(v, (int, float)) and math.isfinite(float(v)):
            vals.append(max(1.0, min(100.0, float(v))))
    if vals:
        return sum(vals) / len(vals)
    return default


def resolve_tactical_pass_outcome(completion_prob: float, roll: float = 0.5) -> str:
    """Enforces >50% pass completion guarantee: any pass > 0.50 always completes."""
    if completion_prob > 0.50:
        return "completed"
    return "completed" if roll < completion_prob else "intercepted"


def evaluate_tactical_pass_completion(
    passer: Dict[str, Any],
    receiver: Dict[str, Any],
    opponents: List[Dict[str, Any]],
    playstyle: str = "possession",
    opponent_formation: str = "4_4_2",
    squad_formation: str = "4-3-3",
    opponent_playstyle: str = "",
    tempo: str = "normal",
    pass_risk: str = "balanced",
    pass_mode: str = "pass",
) -> float:
    """Multi-factor pass completion probability in [0.05, 0.99]."""
    hx = float(passer.get("x", 40.0))
    hy = float(passer.get("y", 50.0))
    rx = float(receiver.get("x", 55.0))
    ry = float(receiver.get("y", 50.0))
    dx = rx - hx
    dy = ry - hy
    dist = math.sqrt(dx * dx + dy * dy)

    # Base distance curve: short open passes start ~0.86, long balls ~0.62
    prob = 0.89 - min(0.36, max(0.0, (dist - 12.0) * 0.0065))
    if pass_mode == "through_ball":
        prob -= 0.14

    # 1. Passer attributes (Passing, Vision, Composure, Technique)
    passer_skill = _extract_attr_score(passer, ("passing", "vision", "composure", "technique"), 70.0)
    prob += ((passer_skill - 70.0) / 100.0) * 0.16

    # 2. Receiver attributes (First Touch / Ball Control, Positioning / Off-Ball)
    recv_skill = _extract_attr_score(
        receiver, ("firstTouch", "ballControl", "offBallMovement", "positioning"), 70.0
    )
    prob += ((recv_skill - 70.0) / 100.0) * 0.11

    # 3. Team formation & shape
    form_l = (squad_formation or "4-3-3").lower()
    if any(k in form_l for k in ("4-3-3", "4-2-3-1", "3-5-2")):
        prob += 0.02
    elif "5-4-1" in form_l:
        prob -= 0.015

    # 4. Opposition formation & defensive lane coverage
    opp_l = (opponent_formation or "4_4_2").lower().replace("-", "_")
    if "5_4_1" in opp_l or "5_3_2" in opp_l:
        prob -= 0.03
    elif "4_4_2" in opp_l:
        prob -= 0.015
    elif "4_3_3" in opp_l:
        prob -= 0.01

    corridor_defenders = 0
    intercept_sum = 0.0
    seg_len = max(dist, 1e-4)
    for opp in opponents:
        if str(opp.get("position", "")).upper() == "GK":
            continue
        ox = float(opp.get("x", 50.0))
        oy = float(opp.get("y", 50.0))
        proj = ((ox - hx) * dx + (oy - hy) * dy) / (seg_len * seg_len)
        if 0.08 <= proj <= 0.92:
            near_x = hx + proj * dx
            near_y = hy + proj * dy
            opp_dist = math.sqrt((ox - near_x) ** 2 + (oy - near_y) ** 2)
            if opp_dist <= 6.5:
                corridor_defenders += 1
                intercept_sum += _extract_attr_score(opp, ("interceptions", "marking", "tackling"), 68.0)

    if corridor_defenders > 0:
        avg_int = intercept_sum / corridor_defenders
        prob -= corridor_defenders * (0.075 + max(0.0, avg_int - 60.0) * 0.0018)

    # 5. Team & opposition playstyles
    style_l = (playstyle or "possession").lower()
    if style_l in ("tiki_taka", "possession") and dist <= 28.0:
        prob += 0.035
    elif style_l == "gegenpressing" and dist > 35.0:
        prob -= 0.015

    opp_style_l = (opponent_playstyle or "").lower()
    passer_pos = str(passer.get("position", "")).upper()
    if ("high_press" in opp_style_l or "gegenpress" in opp_style_l) and passer_pos in (
        "GK", "CB", "LCB", "RCB", "LB", "RB", "DM", "CDM"
    ):
        prob -= 0.035
    if "low_block" in opp_style_l and rx >= 66.0 and abs(ry - 50.0) <= 22.0:
        prob -= 0.045

    # 6. Tempo
    tempo_l = (tempo or "normal").lower()
    if tempo_l == "controlled":
        prob += 0.025
    elif tempo_l == "high":
        prob -= 0.04 if (dist > 28.0 or corridor_defenders > 0) else 0.02

    # 7. Pass Risk
    risk_l = (pass_risk or "balanced").lower()
    if risk_l == "safe":
        prob += 0.045
    elif risk_l == "high":
        prob -= 0.08 if (dist > 26.0 or corridor_defenders > 0) else 0.05

    return max(0.05, min(0.99, round(prob, 4)))


def compute_markov_pass_matrix(
    players: List[Dict[str, Any]],
    ball_holder_idx: int,
    playstyle: str,
    opponents: List[Dict[str, Any]],
    temperature: float = 0.85,
) -> Tuple[np.ndarray, List[Dict[str, Any]]]:
    """Computes an 11x11 Markov pass transition matrix and top-3 ranked pass options."""
    n = len(players)
    if n == 0 or ball_holder_idx >= n:
        return np.zeros((1, 1)), []

    logits = np.full(n, -999.0, dtype=np.float32)
    holder = players[ball_holder_idx]
    h_x = float(holder.get("x", 20))
    h_y = float(holder.get("y", 50))
    h_vec = encode_player_14d(holder)
    h_sf = str(holder.get("significantFactor") or "")
    h_lead = str(holder.get("leadershipRole") or "").lower()

    options = []
    for j, receiver in enumerate(players):
        if j == ball_holder_idx:
            continue

        r_x = float(receiver.get("x", 30))
        r_y = float(receiver.get("y", 50))
        r_vec = encode_player_14d(receiver)
        r_sf = str(receiver.get("significantFactor") or "")
        r_lead = str(receiver.get("leadershipRole") or "").lower()

        # Euclidean distance on pitch (0..100)
        dx = r_x - h_x
        dy = r_y - h_y
        dist = math.sqrt(dx * dx + dy * dy)

        # 1. Cosine Synergy between passer and receiver
        synergy = cosine_similarity(h_vec, r_vec)

        # 2. Geometry & Playstyle Suitability
        geom_score = 0.0
        if playstyle == "tiki_taka":
            # Prefers short-mid distance triangles (12-32%)
            dist_pref = math.exp(-((dist - 22.0) ** 2) / (2.0 * 8.0 * 8.0))
            geom_score = dist_pref * 2.0
            if "M" in str(receiver.get("position", "")):
                geom_score += 0.6
        elif playstyle == "gegenpressing":
            # Prefers forward vertical breaks
            forward_pref = max(dx / 30.0, -0.5)
            geom_score = forward_pref * 2.2
        elif playstyle == "counter_attack":
            # Prefers direct long sprint releases
            if dx > 15:
                geom_score = (dx / 25.0) * 2.5
        elif playstyle == "possession":
            # Prefers safe circulation angles
            safe_pref = math.exp(-((dist - 26.0) ** 2) / (2.0 * 12.0 * 12.0))
            geom_score = safe_pref * 1.8
        else:  # low_block
            # Prefers long target releases or safe resets
            if dx > 25 or dx < -10:
                geom_score = 1.8

        # 3. Line-Breaking Clearance & Interception Risk
        intercept_risk = 0.0
        for opp in opponents:
            ox = float(opp.get("x", 50))
            oy = float(opp.get("y", 50))
            # Distance from opponent point to segment (h -> r)
            seg_len = max(dist, 1e-4)
            proj = ((ox - h_x) * dx + (oy - h_y) * dy) / (seg_len * seg_len)
            if 0.1 <= proj <= 0.9:
                near_x = h_x + proj * dx
                near_y = h_y + proj * dy
                opp_dist = math.sqrt((ox - near_x) ** 2 + (oy - near_y) ** 2)
                if opp_dist < 6.0:  # In defensive shadow radius
                    intercept_risk += (6.0 - opp_dist) * 0.45

        # 4. Captaincy Aura & Role Bonuses
        aura_bonus = 0.0
        if h_lead == "captain" or r_lead == "captain":
            aura_bonus += 0.4
        elif h_lead == "vice_captain" or r_lead == "vice_captain":
            aura_bonus += 0.2

        if h_sf == "Playmaker":
            aura_bonus += 0.35
        if r_sf in ["Speedster", "Clinical Finisher", "Press Resistant"]:
            aura_bonus += 0.25

        # Composite logit
        z = (synergy * 2.5) + geom_score - intercept_risk + aura_bonus
        logits[j] = z

        calibrated_synergy = int(np.clip(60 + (synergy * 25) + (aura_bonus * 8) - (intercept_risk * 4), 62, 98))

        # Tactical reason
        if r_sf == "Playmaker":
            reason = "Central Playmaker anchor"
        elif r_sf == "Speedster" and dx > 12:
            reason = "Behind-the-line sprint channel"
        elif r_lead == "captain":
            reason = "Captain leadership triangle"
        elif r_sf == "Press Resistant":
            reason = "Press-resistant pocket release"
        elif dx > 15:
            reason = "Line-breaking forward penetration"
        else:
            reason = "Synchronized triangle recycle"

        options.append({
            "targetPlayerId": receiver.get("id"),
            "targetIndex": j,
            "targetPlayer": receiver,
            "logit": float(z),
            "synergy": calibrated_synergy,
            "completionProbability": int(
                round(
                    evaluate_tactical_pass_completion(
                        passer=holder,
                        receiver=receiver,
                        opponents=opponents,
                        playstyle=playstyle,
                    )
                    * 100
                )
            ),
            "reason": reason,
        })

    # Softmax with temperature
    valid_mask = logits > -500.0
    probs = np.zeros(n, dtype=np.float32)
    if np.any(valid_mask):
        sub_logits = logits[valid_mask]
        max_l = np.max(sub_logits)
        exp_l = np.exp((sub_logits - max_l) / temperature)
        sub_probs = exp_l / np.sum(exp_l)
        probs[valid_mask] = sub_probs

    # Rank options
    for opt in options:
        opt["probability"] = round(float(probs[opt["targetIndex"]] * 100.0), 1)

    options.sort(key=lambda o: (o["probability"], o["synergy"]), reverse=True)
    top_3 = options[:3]
    for idx, opt in enumerate(top_3):
        opt["rank"] = idx + 1
        opt["arrowType"] = "solid_gold" if idx == 0 else "dashed_cyan"

    # Full nxn transition matrix where row ball_holder_idx is filled
    full_matrix = np.zeros((n, n), dtype=np.float32)
    full_matrix[ball_holder_idx] = probs

    return full_matrix, top_3


# --- 3. 2D Gaussian Pitch Control Model ---

def compute_pitch_control_pockets(
    user_players: List[Dict[str, Any]],
    opp_players: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Evaluates 2D Gaussian pitch control to identify vacated attacking half-space pockets."""
    # Pitch grid evaluation (105m x 68m represented as 0..100)
    # Target attacking half-spaces: left half-space [60..82, 20..38], right half-space [60..82, 62..80]
    candidate_pockets = [
        {"name": "Left Half-Space Pocket", "x": 68.0, "y": 28.0},
        {"name": "Right Half-Space Pocket", "x": 68.0, "y": 72.0},
        {"name": "Central Zone 14 Hole", "x": 74.0, "y": 50.0},
        {"name": "Weak-Side Flank Channel", "x": 60.0, "y": 85.0},
    ]

    pockets_evaluated = []
    for pocket in candidate_pockets:
        px = pocket["x"]
        py = pocket["y"]

        # Opponent influence (Gaussian decay sigma = 14)
        opp_control = 0.0
        for opp in opp_players:
            ox = float(opp.get("x", 50))
            oy = float(opp.get("y", 50))
            dist_sq = (px - ox) ** 2 + (py - oy) ** 2
            opp_control += math.exp(-dist_sq / (2.0 * 14.0 * 14.0))

        # User proximity
        user_prox = 0.0
        for u in user_players:
            ux = float(u.get("x", 50))
            uy = float(u.get("y", 50))
            dist_sq = (px - ux) ** 2 + (py - uy) ** 2
            user_prox += math.exp(-dist_sq / (2.0 * 16.0 * 16.0))

        vacated_ratio = round(max(0.0, 1.0 - (opp_control / (user_prox + opp_control + 1e-4))), 2)
        pockets_evaluated.append({
            "pocket": pocket["name"],
            "x": px,
            "y": py,
            "vacatedRatio": vacated_ratio,
            "isOpen": vacated_ratio > 0.40,
        })

    best_pocket = max(pockets_evaluated, key=lambda p: p["vacatedRatio"])
    return {
        "bestVacatedPocket": best_pocket,
        "allPockets": pockets_evaluated,
    }


# --- 4. Set-Piece Role Assignment Optimizer ---

def optimize_set_piece(
    players: List[Dict[str, Any]],
    mode: str,  # "throw_in" or "free_kick"
    sub_type: str,  # throw_in: attacking_third, midfield, defensive_escape; free_kick: direct, indirect, cross, trick
    opp_shape: str = "4_4_2",
) -> Dict[str, Any]:
    """Computes mathematically optimal player role assignments for throw-ins and free-kicks."""
    # Ensure at least 4 valid players, filling placeholders if needed
    pool = [dict(p) for p in (players or [])]
    while len(pool) < 4:
        idx = len(pool)
        pool.append({
            "id": f"p_fill_{idx+1}",
            "name": f"Squad Player {idx+1}",
            "number": idx + 1,
            "position": "CM" if idx % 2 == 0 else "CB",
            "significantFactor": "Playmaker" if idx == 0 else ("Aerial Threat" if idx == 1 else "Speedster"),
            "leadershipRole": "none",
            "preferredFoot": "Right" if idx % 2 == 0 else "Left",
        })

    assignments = {}

    if mode == "throw_in":
        # Throw-in roles:
        # 1. Thrower: Fullback / wide player with good passing
        # 2. Bounce Receiver: Playmaker or Press-Resistant midfielder
        # 3. Decoy Runner: Speedster or Winger
        # 4. Weak-Side / Safety: Captain, CB, or opposite pivot

        # Find best thrower: prefer LB/RB or wide position
        thrower = next(
            (p for p in pool if any(pos in str(p.get("position", "")).upper() for pos in ["LB", "RB", "LWB", "RWB"])),
            pool[1] if len(pool) > 1 else pool[0]
        )

        remaining = [p for p in pool if p.get("id") != thrower.get("id")]

        # Bounce Receiver: prefer Playmaker or Press Resistant
        bounce = next(
            (p for p in remaining if p.get("significantFactor") in ["Playmaker", "Press Resistant"]),
            remaining[0] if remaining else pool[0]
        )
        remaining = [p for p in remaining if p.get("id") != bounce.get("id")]

        # Decoy Runner: prefer Speedster or Winger
        decoy = next(
            (p for p in remaining if p.get("significantFactor") == "Speedster" or any(w in str(p.get("position", "")).upper() for w in ["LW", "RW", "LM", "RM"])),
            remaining[0] if remaining else pool[0]
        )
        remaining = [p for p in remaining if p.get("id") != decoy.get("id")]

        # Safety / Weak-side switch: prefer Captain or DM/CB
        safety = next(
            (p for p in remaining if p.get("leadershipRole") in ["captain", "vice_captain"] or "DM" in str(p.get("position", "")).upper()),
            remaining[0] if remaining else pool[0]
        )

        assignments = {
            "thrower": {
                "playerId": thrower.get("id"),
                "name": thrower.get("name"),
                "number": thrower.get("number"),
                "preferredFoot": thrower.get("preferredFoot", "Right"),
                "roleLabel": "Taker (Thrower)",
                "reason": f"{thrower.get('position', 'DEF')} touchline delivery angle",
            },
            "bounceReceiver": {
                "playerId": bounce.get("id"),
                "name": bounce.get("name"),
                "number": bounce.get("number"),
                "preferredFoot": bounce.get("preferredFoot", "Right"),
                "roleLabel": "Short Triangle Pivot",
                "reason": f"{bounce.get('significantFactor') or 'Midfielder'} 1-touch return",
            },
            "decoyRunner": {
                "playerId": decoy.get("id"),
                "name": decoy.get("name"),
                "number": decoy.get("number"),
                "preferredFoot": decoy.get("preferredFoot", "Left"),
                "roleLabel": "Decoy Channel Runner",
                "reason": f"{decoy.get('significantFactor') or 'Winger'} drags defensive fullback",
            },
            "safetySwitch": {
                "playerId": safety.get("id"),
                "name": safety.get("name"),
                "number": safety.get("number"),
                "preferredFoot": safety.get("preferredFoot", "Right"),
                "roleLabel": "Weak-Side Switch Outlet",
                "reason": f"{safety.get('leadershipRole') or 'Pivot'} recycling safety",
            },
        }

    else:  # free_kick
        # Free-kick roles:
        # Direct: Left/Right specialist, Wall Decoy, Rebound Poacher, Edge Screen
        # Indirect: Disguised Taker, Strike Finisher, Wall Seam Disruptor, Cover
        # Cross: Delivery Specialist, Near-Post Flick, Far-Post Aerial Target, Edge Recycle
        # Trick: Dummy Runner, Disguised Passer, Third-Man Infiltrator, Box Screen

        # Finisher / Direct taker
        direct_taker = next(
            (p for p in pool if p.get("significantFactor") == "Clinical Finisher" or any("shot" in s.lower() or "finish" in s.lower() for s in (p.get("strengths") or []))),
            pool[0]
        )
        remaining = [p for p in pool if p.get("id") != direct_taker.get("id")]

        # Aerial Threat
        aerial_target = next(
            (p for p in remaining if p.get("significantFactor") == "Aerial Threat" or any("head" in s.lower() or "aerial" in s.lower() for s in (p.get("strengths") or []))),
            remaining[0] if remaining else pool[0]
        )
        remaining = [p for p in remaining if p.get("id") != aerial_target.get("id")]

        # Decoy / Playmaker
        decoy_playmaker = next(
            (p for p in remaining if p.get("significantFactor") in ["Playmaker", "Speedster"]),
            remaining[0] if remaining else pool[0]
        )
        remaining = [p for p in remaining if p.get("id") != decoy_playmaker.get("id")]

        # Edge of box rebounder
        rebounder = next(
            (p for p in remaining if p.get("leadershipRole") in ["captain", "vice_captain"] or "M" in str(p.get("position", "")).upper()),
            remaining[0] if remaining else pool[0]
        )

        assignments = {
            "primaryTaker": {
                "playerId": direct_taker.get("id"),
                "name": direct_taker.get("name"),
                "number": direct_taker.get("number"),
                "preferredFoot": direct_taker.get("preferredFoot", "Right"),
                "roleLabel": "Primary Specialist",
                "reason": f"{direct_taker.get('preferredFoot', 'Right')} Foot | {direct_taker.get('significantFactor') or 'Technique'}",
            },
            "wallDecoy": {
                "playerId": decoy_playmaker.get("id"),
                "name": decoy_playmaker.get("name"),
                "number": decoy_playmaker.get("number"),
                "preferredFoot": decoy_playmaker.get("preferredFoot", "Left"),
                "roleLabel": "Decoy / Feint Stance",
                "reason": "Opposite foot angle freezes goalkeeper initial reaction",
            },
            "aerialTarget": {
                "playerId": aerial_target.get("id"),
                "name": aerial_target.get("name"),
                "number": aerial_target.get("number"),
                "preferredFoot": aerial_target.get("preferredFoot", "Right"),
                "roleLabel": "Box Aerial Dominator",
                "reason": f"{aerial_target.get('significantFactor') or 'Target Man'} back-post matchup",
            },
            "edgeRebounder": {
                "playerId": rebounder.get("id"),
                "name": rebounder.get("name"),
                "number": rebounder.get("number"),
                "preferredFoot": rebounder.get("preferredFoot", "Right"),
                "roleLabel": "Edge Rebound Poacher",
                "reason": "Locks second-ball clearance at 18-yard semi-circle",
            },
        }

    return assignments


# --- 5. Multi-Step Trajectory Generator ---

DEFAULT_OPPONENTS_CONFIG = {
    "5_4_1": [
        {"id": "opp_gk", "name": "Opp GK", "number": 1, "position": "GK", "x": 95, "y": 50},
        {"id": "opp_rwb", "name": "Opp RWB", "number": 2, "position": "RWB", "x": 82, "y": 14},
        {"id": "opp_rcb", "name": "Opp RCB", "number": 4, "position": "CB", "x": 84, "y": 32},
        {"id": "opp_cb", "name": "Opp CB", "number": 3, "position": "CB", "x": 85, "y": 50},
        {"id": "opp_lcb", "name": "Opp LCB", "number": 5, "position": "CB", "x": 84, "y": 68},
        {"id": "opp_lwb", "name": "Opp LWB", "number": 19, "position": "LWB", "x": 82, "y": 86},
        {"id": "opp_rm", "name": "Opp RM", "number": 7, "position": "RM", "x": 68, "y": 24},
        {"id": "opp_rcm", "name": "Opp RCM", "number": 10, "position": "CM", "x": 70, "y": 40},
        {"id": "opp_lcm", "name": "Opp LCM", "number": 8, "position": "CM", "x": 70, "y": 60},
        {"id": "opp_lm", "name": "Opp LM", "number": 11, "position": "LM", "x": 68, "y": 76},
        {"id": "opp_st", "name": "Opp ST", "number": 9, "position": "ST", "x": 52, "y": 50},
    ],
    "4_4_2": [
        {"id": "opp_gk", "name": "Opp GK", "number": 1, "position": "GK", "x": 94, "y": 50},
        {"id": "opp_rb", "name": "Opp RB", "number": 2, "position": "RB", "x": 78, "y": 20},
        {"id": "opp_rcb", "name": "Opp RCB", "number": 4, "position": "CB", "x": 82, "y": 38},
        {"id": "opp_lcb", "name": "Opp LCB", "number": 5, "position": "CB", "x": 82, "y": 62},
        {"id": "opp_lb", "name": "Opp LB", "number": 19, "position": "LB", "x": 78, "y": 80},
        {"id": "opp_rm", "name": "Opp RM", "number": 7, "position": "RM", "x": 60, "y": 22},
        {"id": "opp_rcm", "name": "Opp RCM", "number": 10, "position": "CM", "x": 62, "y": 40},
        {"id": "opp_lcm", "name": "Opp LCM", "number": 8, "position": "CM", "x": 62, "y": 60},
        {"id": "opp_lm", "name": "Opp LM", "number": 11, "position": "LM", "x": 60, "y": 78},
        {"id": "opp_rst", "name": "Opp RST", "number": 9, "position": "ST", "x": 48, "y": 42},
        {"id": "opp_lst", "name": "Opp LST", "number": 18, "position": "ST", "x": 48, "y": 58},
    ],
    "4_3_3": [
        {"id": "opp_gk", "name": "Opp GK", "number": 1, "position": "GK", "x": 94, "y": 50},
        {"id": "opp_rb", "name": "Opp RB", "number": 2, "position": "RB", "x": 76, "y": 18},
        {"id": "opp_rcb", "name": "Opp RCB", "number": 4, "position": "CB", "x": 80, "y": 38},
        {"id": "opp_lcb", "name": "Opp LCB", "number": 5, "position": "CB", "x": 80, "y": 62},
        {"id": "opp_lb", "name": "Opp LB", "number": 19, "position": "LB", "x": 76, "y": 82},
        {"id": "opp_dm", "name": "Opp DM", "number": 6, "position": "DM", "x": 66, "y": 50},
        {"id": "opp_rcm", "name": "Opp RCM", "number": 10, "position": "CM", "x": 56, "y": 34},
        {"id": "opp_lcm", "name": "Opp LCM", "number": 8, "position": "CM", "x": 56, "y": 66},
        {"id": "opp_rw", "name": "Opp RW", "number": 7, "position": "RW", "x": 42, "y": 18},
        {"id": "opp_st", "name": "Opp ST", "number": 9, "position": "ST", "x": 44, "y": 50},
        {"id": "opp_lw", "name": "Opp LW", "number": 11, "position": "LW", "x": 42, "y": 82},
    ],
    "3_5_2": [
        {"id": "opp_gk", "name": "Opp GK", "number": 1, "position": "GK", "x": 94, "y": 50},
        {"id": "opp_rcb", "name": "Opp RCB", "number": 4, "position": "CB", "x": 82, "y": 30},
        {"id": "opp_cb", "name": "Opp CB", "number": 3, "position": "CB", "x": 84, "y": 50},
        {"id": "opp_lcb", "name": "Opp LCB", "number": 5, "position": "CB", "x": 82, "y": 70},
        {"id": "opp_rwb", "name": "Opp RWB", "number": 2, "position": "RWB", "x": 62, "y": 12},
        {"id": "opp_rcm", "name": "Opp RCM", "number": 10, "position": "CM", "x": 64, "y": 35},
        {"id": "opp_dm", "name": "Opp DM", "number": 6, "position": "DM", "x": 68, "y": 50},
        {"id": "opp_lcm", "name": "Opp LCM", "number": 8, "position": "CM", "x": 64, "y": 65},
        {"id": "opp_lwb", "name": "Opp LWB", "number": 19, "position": "LWB", "x": 62, "y": 88},
        {"id": "opp_rst", "name": "Opp RST", "number": 9, "position": "ST", "x": 46, "y": 42},
        {"id": "opp_lst", "name": "Opp LST", "number": 11, "position": "ST", "x": 46, "y": 58},
    ],
}


def apply_player_repulsion(
    user_players: List[Dict[str, Any]],
    opp_players: List[Dict[str, Any]],
    min_dist: float = 6.5,
    iterations: int = 6,
) -> None:
    """Enforces a strict minimum separation repulsion pass (min_dist >= 6.5) across all 22 players.

    Prevents player bunching, collision, and stacking inside the penalty box or midfield.
    """
    all_players = (user_players or []) + (opp_players or [])
    n = len(all_players)
    if n < 2:
        return

    for _ in range(iterations):
        changed = False
        for i in range(n):
            p1 = all_players[i]
            x1 = float(p1.get("x", 50.0))
            y1 = float(p1.get("y", 50.0))
            for j in range(i + 1, n):
                p2 = all_players[j]
                x2 = float(p2.get("x", 50.0))
                y2 = float(p2.get("y", 50.0))

                dx = x2 - x1
                dy = y2 - y1
                dist = math.hypot(dx, dy)

                if dist < min_dist:
                    changed = True
                    if dist < 1e-4:
                        dx, dy = 1.0, 0.5
                        dist = math.hypot(dx, dy)
                    overlap = min_dist - dist
                    half_overlap = overlap * 0.5
                    ux = dx / dist
                    uy = dy / dist

                    x1 -= ux * half_overlap
                    y1 -= uy * half_overlap
                    x2 += ux * half_overlap
                    y2 += uy * half_overlap

                    p1["x"] = round(float(np.clip(x1, 2.0, 98.0)), 1)
                    p1["y"] = round(float(np.clip(y1, 4.0, 96.0)), 1)
                    p2["x"] = round(float(np.clip(x2, 2.0, 98.0)), 1)
                    p2["y"] = round(float(np.clip(y2, 4.0, 96.0)), 1)
        if not changed:
            break


def build_simulation_steps(
    user_players: List[Dict[str, Any]],
    mode: str = "open_play",
    playstyle: str = "tiki_taka",
    opp_shape: str = "4_4_2",
    set_piece_zone: str = "midfield",
    set_piece_type: str = "direct",
) -> List[Dict[str, Any]]:
    """Builds 4-5 synchronized tactical time-steps with 22-player coordinates and ball vectors."""
    opp_template = DEFAULT_OPPONENTS_CONFIG.get(opp_shape, DEFAULT_OPPONENTS_CONFIG["4_4_2"])
    opp_players = [dict(opp) for opp in opp_template]

    # Ensure 11 user players with valid coordinates in [2.0, 98.0] and [4.0, 96.0]
    sim_users = []
    for idx, raw_u in enumerate(user_players[:11]):
        u = dict(raw_u)
        raw_x = u.get("x")
        raw_y = u.get("y")
        try:
            u["x"] = round(float(np.clip(float(raw_x), 2.0, 98.0)), 1) if raw_x is not None else 30.0 + (idx % 4) * 15.0
        except (ValueError, TypeError):
            u["x"] = 30.0 + (idx % 4) * 15.0
        try:
            u["y"] = round(float(np.clip(float(raw_y), 4.0, 96.0)), 1) if raw_y is not None else 20.0 + (idx // 4) * 25.0
        except (ValueError, TypeError):
            u["y"] = 20.0 + (idx // 4) * 25.0
        sim_users.append(u)

    while len(sim_users) < 11:
        idx = len(sim_users)
        sim_users.append({
            "id": f"fill_{idx}",
            "name": f"Player {idx + 1}",
            "number": idx + 1,
            "position": "CM" if idx % 2 == 0 else "CB",
            "x": round(float(np.clip(25.0 + (idx % 4) * 16.0, 2.0, 98.0)), 1),
            "y": round(float(np.clip(18.0 + (idx // 4) * 26.0, 4.0, 96.0)), 1),
            "leadershipRole": "none",
            "significantFactor": "Playmaker" if idx % 3 == 0 else ("Speedster" if idx % 3 == 1 else "Ball Winner"),
            "preferredFoot": "Right" if idx % 2 == 0 else "Left",
        })

    steps = []

    if mode == "throw_in":
        assignments = optimize_set_piece(sim_users, "throw_in", set_piece_zone, opp_shape)
        t_id = assignments["thrower"]["playerId"]
        b_id = assignments["bounceReceiver"]["playerId"]
        d_id = assignments["decoyRunner"]["playerId"]
        s_id = assignments["safetySwitch"]["playerId"]

        zone_x = 76.0 if set_piece_zone == "attacking_third" else (50.0 if set_piece_zone == "midfield" else 26.0)
        touch_y = 6.0  # Top touchline throw-in

        # Step 0: Setup
        u0 = [dict(u) for u in sim_users]
        for u in u0:
            if u["id"] == t_id:
                u["x"], u["y"] = zone_x, touch_y
            elif u["id"] == b_id:
                u["x"], u["y"] = zone_x + 6, touch_y + 12
            elif u["id"] == d_id:
                u["x"], u["y"] = zone_x + 12, touch_y + 8
            elif u["id"] == s_id:
                u["x"], u["y"] = zone_x - 12, touch_y + 22

        steps.append({
            "step": 0,
            "phase": "Throw-In Stance & Setup",
            "userPlayers": u0,
            "opponentPlayers": opp_players,
            "ballPos": {"x": zone_x, "y": touch_y},
            "ballHolderId": t_id,
            "passingOptions": [{
                "targetPlayerId": b_id,
                "targetPlayer": next(u for u in u0 if u["id"] == b_id),
                "synergy": 94,
                "probability": 72.5,
                "rank": 1,
                "arrowType": "solid_gold",
                "reason": "Direct 1-2 bounce pivot release",
            }],
            "insight": f"Setup at {set_piece_zone.replace('_', ' ').title()}: {assignments['thrower']['name']} spots {assignments['bounceReceiver']['name']} creating the near triangle.",
        })

        # Step 1: Decoy Run
        u1 = [dict(u) for u in u0]
        for u in u1:
            if u["id"] == d_id:
                u["x"] += 14
                u["y"] += 2
        steps.append({
            "step": 1,
            "phase": "Decoy Sprint Drags Marker",
            "userPlayers": u1,
            "opponentPlayers": opp_players,
            "ballPos": {"x": zone_x, "y": touch_y},
            "ballHolderId": t_id,
            "passingOptions": [{
                "targetPlayerId": b_id,
                "targetPlayer": next(u for u in u1 if u["id"] == b_id),
                "synergy": 96,
                "probability": 84.0,
                "rank": 1,
                "arrowType": "solid_gold",
                "reason": "Vacated pocket after decoy run",
            }],
            "insight": f"{assignments['decoyRunner']['name']} sprints down the touchline, clearing 12m of space for the bounce pass.",
        })

        # Step 2: Bounce Pass into Feet
        u2 = [dict(u) for u in u1]
        for u in u2:
            if u["id"] == t_id:
                u["x"] += 4
                u["y"] += 5  # Enters pitch
        steps.append({
            "step": 2,
            "phase": "Short Bounce Pass Executed",
            "userPlayers": u2,
            "opponentPlayers": opp_players,
            "ballPos": {"x": zone_x + 6, "y": touch_y + 12},
            "ballHolderId": b_id,
            "passingOptions": [{
                "targetPlayerId": t_id,
                "targetPlayer": next(u for u in u2 if u["id"] == t_id),
                "synergy": 92,
                "probability": 68.0,
                "rank": 1,
                "arrowType": "solid_gold",
                "reason": "Return 1-touch pass to entering fullback",
            }],
            "insight": f"{assignments['bounceReceiver']['name']} cushions the ball with a first-time touch back into the advancing fullback's stride.",
        })

        # Step 3: Turn & Penetration / Weak-side Switch
        u3 = [dict(u) for u in u2]
        for u in u3:
            if u["id"] == s_id:
                u["x"] += 6
                u["y"] += 10
        steps.append({
            "step": 3,
            "phase": "Central Penetration or Switch",
            "userPlayers": u3,
            "opponentPlayers": opp_players,
            "ballPos": {"x": zone_x + 4, "y": touch_y + 5},
            "ballHolderId": t_id,
            "passingOptions": [{
                "targetPlayerId": s_id,
                "targetPlayer": next(u for u in u3 if u["id"] == s_id),
                "synergy": 98,
                "probability": 88.5,
                "rank": 1,
                "arrowType": "solid_gold",
                "reason": "Weak-side switch into open half-space",
            }],
            "insight": f"Press broken! {assignments['safetySwitch']['name']} receives the switch with full forward vision.",
        })

    elif mode == "free_kick":
        assignments = optimize_set_piece(sim_users, "free_kick", set_piece_type, opp_shape)
        p_id = assignments["primaryTaker"]["playerId"]
        d_id = assignments["wallDecoy"]["playerId"]
        a_id = assignments["aerialTarget"]["playerId"]
        r_id = assignments["edgeRebounder"]["playerId"]

        fk_x = 74.0
        fk_y = 42.0

        # Step 0: Stance & Wall Setup
        u0 = [dict(u) for u in sim_users]
        for u in u0:
            if u["id"] == p_id:
                u["x"], u["y"] = fk_x - 3, fk_y - 2
            elif u["id"] == d_id:
                u["x"], u["y"] = fk_x - 2, fk_y + 3
            elif u["id"] == a_id:
                u["x"], u["y"] = fk_x + 14, fk_y + 12
            elif u["id"] == r_id:
                u["x"], u["y"] = fk_x + 4, fk_y + 20

        # Opponent wall placement
        o0 = [dict(opp) for opp in opp_players]
        wall_ids = ["opp_rcm", "opp_lcm", "opp_rm", "opp_rcb"]
        for idx, w_id in enumerate(wall_ids):
            for opp in o0:
                if opp["id"] == w_id:
                    opp["x"] = fk_x + 9.15
                    opp["y"] = fk_y - 4 + (idx * 2.5)

        steps.append({
            "step": 0,
            "phase": "Free-Kick Routine Setup",
            "userPlayers": u0,
            "opponentPlayers": o0,
            "ballPos": {"x": fk_x, "y": fk_y},
            "ballHolderId": p_id,
            "passingOptions": [{
                "targetPlayerId": a_id if set_piece_type == "cross" else p_id,
                "targetPlayer": next(u for u in u0 if u["id"] == (a_id if set_piece_type == "cross" else p_id)),
                "synergy": 95,
                "probability": 76.0,
                "rank": 1,
                "arrowType": "solid_gold",
                "reason": f"{set_piece_type.title()} execution channel",
            }],
            "insight": f"Free-Kick ({set_piece_type.title()}): {assignments['primaryTaker']['name']} and {assignments['wallDecoy']['name']} stand over the dead ball.",
        })

        # Step 1: Feint / Decoy Movement
        u1 = [dict(u) for u in u0]
        for u in u1:
            if u["id"] == d_id:
                u["x"] = fk_x + 8
                u["y"] = fk_y + 8  # Decoy steps over ball
            if u["id"] == a_id:
                u["x"] += 4
                u["y"] -= 3
        steps.append({
            "step": 1,
            "phase": "Decoy Feint Freezes Goalkeeper",
            "userPlayers": u1,
            "opponentPlayers": o0,
            "ballPos": {"x": fk_x, "y": fk_y},
            "ballHolderId": p_id,
            "passingOptions": [{
                "targetPlayerId": p_id,
                "targetPlayer": next(u for u in u1 if u["id"] == p_id),
                "synergy": 96,
                "probability": 86.0,
                "rank": 1,
                "arrowType": "solid_gold",
                "reason": "Targeted execution window opened",
            }],
            "insight": f"{assignments['wallDecoy']['name']} dummies over the ball, shifting the goalkeeper's weight balance.",
        })

        # Step 2: Strike / Delivery in Flight
        u2 = [dict(u) for u in u1]
        for u in u2:
            if u["id"] == a_id:
                u["x"] = 92.0
                u["y"] = 48.0
        target_ball_x = 94.0 if set_piece_type in ["direct", "indirect"] else 91.0
        target_ball_y = 48.0 if set_piece_type in ["direct", "indirect"] else 52.0

        steps.append({
            "step": 2,
            "phase": "Delivery / Strike In Flight",
            "userPlayers": u2,
            "opponentPlayers": o0,
            "ballPos": {"x": target_ball_x, "y": target_ball_y},
            "ballHolderId": p_id if set_piece_type != "indirect" else d_id,
            "passingOptions": [{
                "targetPlayerId": a_id,
                "targetPlayer": next(u for u in u2 if u["id"] == a_id),
                "synergy": 98,
                "probability": 91.0,
                "rank": 1,
                "arrowType": "solid_gold",
                "reason": "Scoring contest at 6-yard box",
            }],
            "insight": f"{assignments['primaryTaker']['name']} curls the ball with exact spin toward the top corner!",
        })

        # Step 3: Rebound Contest / Finish
        u3 = [dict(u) for u in u2]
        for u in u3:
            if u["id"] == r_id:
                u["x"] = 82.0
                u["y"] = 50.0  # Moves to edge of box
        steps.append({
            "step": 3,
            "phase": "Goal / Rebound Lock",
            "userPlayers": u3,
            "opponentPlayers": o0,
            "ballPos": {"x": 97.0, "y": 50.0},
            "ballHolderId": "",
            "passingOptions": [],
            "insight": f"⚽ Clinical routine! {assignments['aerialTarget']['name']} dominates the contest with {assignments['edgeRebounder']['name']} locking second balls.",
        })

    else:  # open_play
        # 4 dynamic open-play steps using Markov matrix and 2D Pitch Control
        u_curr = [dict(u) for u in sim_users]
        o_curr = [dict(opp) for opp in opp_players]

        # Ball starts with deep playmaker or CB
        holder_idx = next(
            (i for i, u in enumerate(u_curr) if "M" in str(u.get("position", "")).upper() or u.get("significantFactor") == "Playmaker"),
            len(u_curr) // 2
        )

        for step_idx in range(4):
            holder = u_curr[holder_idx]
            b_x = float(holder.get("x", 35))
            b_y = float(holder.get("y", 50))

            # Markov pass calculation
            _, top_options = compute_markov_pass_matrix(u_curr, holder_idx, playstyle, o_curr)

            # Pitch control calculation
            pc = compute_pitch_control_pockets(u_curr, o_curr)
            best_pocket = pc["bestVacatedPocket"]

            step_pathways = compute_tactical_pathways(
                ball_holder_id=holder.get("id"),
                user_players=[dict(p) for p in u_curr],
                opp_players=[dict(opp) for opp in o_curr],
                playstyle=playstyle,
                opponent_formation=opp_shape,
            )

            steps.append({
                "step": step_idx,
                "phase": f"Buildup Phase {step_idx + 1}",
                "userPlayers": [dict(p) for p in u_curr],
                "opponentPlayers": [dict(opp) for opp in o_curr],
                "ballPos": {"x": b_x, "y": b_y},
                "ballHolderId": holder.get("id"),
                "passingOptions": top_options,
                "pathways": step_pathways,
                "pitchControl": pc,
                "insight": f"Phase {step_idx + 1}: {holder.get('name')} controls the ball under {playstyle.replace('_', ' ').title()}; {best_pocket['pocket']} is vacated (ratio {best_pocket['vacatedRatio']}).",
            })

            # Transition ball to best option
            if top_options:
                next_receiver_id = top_options[0]["targetPlayerId"]
                receiver_idx = next((i for i, u in enumerate(u_curr) if u.get("id") == next_receiver_id), 0)
                holder_idx = receiver_idx
                rec = u_curr[receiver_idx]

                # Advance players forward
                for u in u_curr:
                    if u.get("id") != rec.get("id"):
                        u["x"] = min(float(u.get("x", 30)) + 5.0, 90.0)
                        # Off-ball runner drifts into best pocket
                        if u.get("significantFactor") in ["Speedster", "Playmaker"]:
                            u["x"] = float(u.get("x", 50)) * 0.7 + best_pocket["x"] * 0.3
                            u["y"] = float(u.get("y", 50)) * 0.7 + best_pocket["y"] * 0.3

                # Shift opponents toward ball
                for opp in o_curr:
                    opp["x"] = max(float(opp.get("x", 70)) - 3.5, 35.0)
                    opp["y"] = float(opp.get("y", 50)) * 0.8 + float(rec.get("y", 50)) * 0.2

    # Enforce minimum separation repulsion pass (min_dist >= 6.5) across all 22 players at every step
    for stp in steps:
        apply_player_repulsion(stp.get("userPlayers", []), stp.get("opponentPlayers", []), min_dist=6.5)
        for u in stp.get("userPlayers", []):
            try:
                u["x"] = round(float(np.clip(float(u.get("x", 50.0)), 2.0, 98.0)), 1)
                u["y"] = round(float(np.clip(float(u.get("y", 50.0)), 4.0, 96.0)), 1)
            except Exception:
                u["x"], u["y"] = 50.0, 50.0
        for opp in stp.get("opponentPlayers", []):
            try:
                opp["x"] = round(float(np.clip(float(opp.get("x", 50.0)), 2.0, 98.0)), 1)
                opp["y"] = round(float(np.clip(float(opp.get("y", 50.0)), 4.0, 96.0)), 1)
            except Exception:
                opp["x"], opp["y"] = 50.0, 50.0
        bp = stp.get("ballPos")
        if bp and "x" in bp and "y" in bp:
            bp["x"] = round(float(np.clip(float(bp["x"]), 2.0, 98.0)), 1)
            bp["y"] = round(float(np.clip(float(bp["y"]), 4.0, 96.0)), 1)

    return steps


# --- Interactive Step Model (Pass vs. Through-Ball Engine & 4-Tier Pathways) ---

def project_single_pass_movement(
    from_player_id: str,
    to_player_id: str,
    pass_mode: str,  # "pass" | "through_ball"
    drop_coords: Optional[Dict[str, float]],
    playstyle: str,
    opponent_formation: str,
    current_user_players: List[Dict[str, Any]],
    current_opponent_players: Optional[List[Dict[str, Any]]] = None,
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], Dict[str, float], int, int]:
    """Projects synchronized movements for a specific pass without mutating original arrays."""
    u_players = [dict(p) for p in current_user_players]
    if not current_opponent_players:
        opp_template = DEFAULT_OPPONENTS_CONFIG.get(opponent_formation, DEFAULT_OPPONENTS_CONFIG["4_4_2"])
        o_players = [dict(opp) for opp in opp_template]
    else:
        o_players = [dict(opp) for opp in current_opponent_players]

    # Find passer & receiver
    from_idx = next((i for i, p in enumerate(u_players) if p.get("id") == from_player_id), 0)
    to_idx = next((i for i, p in enumerate(u_players) if p.get("id") == to_player_id), 1 if len(u_players) > 1 else 0)

    p_from = u_players[from_idx]
    p_to = u_players[to_idx]

    from_x = float(p_from.get("x", 30))
    from_y = float(p_from.get("y", 50))
    to_x = float(p_to.get("x", 50))
    to_y = float(p_to.get("y", 50))

    # 1. Determine Ball Landing Coordinates
    if pass_mode == "through_ball":
        if drop_coords and "x" in drop_coords and "y" in drop_coords:
            target_x = float(np.clip(drop_coords["x"], 10.0, 94.0))
            target_y = float(np.clip(drop_coords["y"], 6.0, 94.0))
        else:
            dx_lead = 12.0 if to_x < 75.0 else 7.0
            target_x = float(np.clip(to_x + dx_lead, 10.0, 94.0))
            flank_bias = 3.0 if to_y < 50 else -3.0
            target_y = float(np.clip(to_y + flank_bias, 8.0, 92.0))
        # Receiver sprints onto leading ball
        p_to["x"] = round(target_x, 1)
        p_to["y"] = round(target_y, 1)
    else:
        # Crisp pass directly to receiver's feet
        target_x = to_x
        target_y = to_y

    ball_pos = {"x": round(target_x, 1), "y": round(target_y, 1)}

    # Determine European tactical pass classification
    dx_progression = target_x - from_x
    dy_lateral = abs(target_y - from_y)
    is_backpass = dx_progression < -2.0
    is_switch = dy_lateral > 28.0 and not is_backpass
    is_horizontal_or_backpass = is_backpass or (dy_lateral > 22.0 and dx_progression < 6.0)
    is_line_breaker = (dx_progression >= 6.0) or (pass_mode == "through_ball")

    # 2. Synchronized 11-Teammate Off-Ball Runs
    # Identify attacking midfielder & forward candidates for third-man / half-space runs
    third_man_candidates = [
        (i, u) for i, u in enumerate(u_players)
        if i not in (from_idx, to_idx) and any(pos in str(u.get("position", "")).upper() for pos in ["AM", "CM", "LW", "RW", "ST"])
    ]
    third_man_candidates.sort(
        key=lambda item: (float(item[1].get("x", 50)) - target_x) ** 2 + (float(item[1].get("y", 50)) - target_y) ** 2
    )
    run_1_idx = third_man_candidates[0][0] if len(third_man_candidates) > 0 else None
    run_2_idx = third_man_candidates[1][0] if len(third_man_candidates) > 1 else None

    # Identify weak-side winger (player on opposite flank from target_y)
    weak_side_winger_idx = None
    winger_candidates = [
        (i, u) for i, u in enumerate(u_players)
        if i not in (from_idx, to_idx) and any(pos in str(u.get("position", "")).upper() for pos in ["LW", "RW", "LM", "RM"])
    ]
    if winger_candidates:
        weak_side = [
            item for item in winger_candidates
            if (target_y >= 50 and float(item[1].get("y", 50)) < 50) or (target_y < 50 and float(item[1].get("y", 50)) >= 50)
        ]
        if weak_side:
            weak_side_winger_idx = weak_side[0][0]

    for i, u in enumerate(u_players):
        if i == to_idx:
            continue
        curr_x = float(u.get("x", 50))
        curr_y = float(u.get("y", 50))
        pos_upper = str(u.get("position", "")).upper()

        if is_horizontal_or_backpass:
            if i == weak_side_winger_idx:
                # Weak-side winger hugs touchline to stretch pitch width
                target_touchline_y = 6.0 if curr_y < 50 else 94.0
                u["x"] = round(np.clip(curr_x + 3.0, 15.0, 88.0), 1)
                u["y"] = round(target_touchline_y, 1)
                u["tacticalRun"] = "Touchline Width Stretch"
            elif i == from_idx:
                # Passer drops 2-3m for safe recycling outlet
                u["x"] = round(np.clip(curr_x - 3.0, 8.0, 82.0), 1)
                u["y"] = round(curr_y, 1)
            else:
                # Supporting shift towards ball zone
                flank_support = (target_y - curr_y) * 0.18
                u["x"] = round(np.clip(curr_x + 1.0, 8.0, 90.0), 1)
                u["y"] = round(np.clip(curr_y + flank_support, 8.0, 92.0), 1)
        elif is_line_breaker:
            if i == run_1_idx:
                # Teammate 1: Diagonal half-space surge into vacated channel
                halfspace_y = 30.0 if target_y <= 50 else 70.0
                u["x"] = round(np.clip(target_x + 8.5, 20.0, 93.0), 1)
                u["y"] = round(np.clip(halfspace_y, 15.0, 85.0), 1)
                u["tacticalRun"] = "Diagonal Half-Space Run"
            elif i == run_2_idx:
                # Teammate 2: Third-man blindside run behind defense
                flank_run_y = target_y + (10.0 if target_y < 50 else -10.0)
                u["x"] = round(np.clip(target_x + 6.0, 18.0, 92.0), 1)
                u["y"] = round(np.clip(flank_run_y, 10.0, 90.0), 1)
                u["tacticalRun"] = "Third-Man Blindside Run"
            elif any(s in pos_upper for s in ["ST", "CF"]):
                u["x"] = round(np.clip(max(curr_x + 6.0, target_x + 9.0), 20.0, 94.0), 1)
                u["y"] = round(np.clip(curr_y, 25.0, 75.0), 1)
            elif i == from_idx:
                u["x"] = round(np.clip(curr_x - 1.5, 8.0, 85.0), 1)
            else:
                u["x"] = round(np.clip(curr_x + 4.0, 8.0, 90.0), 1)
        else:
            u["x"] = round(np.clip(curr_x + 2.5, 8.0, 90.0), 1)

    # 3. Synchronized 11-Opponent Defensive Reactions
    opp_dists = []
    for idx, opp in enumerate(o_players):
        ox = float(opp.get("x", 60))
        oy = float(opp.get("y", 50))
        dist_sq = (ox - target_x) ** 2 + (oy - target_y) ** 2
        opp_dists.append((idx, math.sqrt(dist_sq)))

    opp_dists.sort(key=lambda item: item[1])
    presser_idx = opp_dists[0][0]
    cover_idx = opp_dists[1][0] if len(opp_dists) > 1 else opp_dists[0][0]

    press_intensity = 1.25 if playstyle == "gegenpressing" or opponent_formation == "4_3_3" else 0.95

    for idx, opp in enumerate(o_players):
        ox = float(opp.get("x", 60))
        oy = float(opp.get("y", 50))

        if idx == presser_idx:
            # Nearest defender steps out to PRESS ball carrier
            closing_dist = 9.0 * press_intensity
            dx_press = target_x - ox
            dy_press = target_y - oy
            mag = max(math.sqrt(dx_press * dx_press + dy_press * dy_press), 1e-4)
            opp["x"] = round(np.clip(ox + (dx_press / mag) * closing_dist, 20.0, 95.0), 1)
            opp["y"] = round(np.clip(oy + (dy_press / mag) * closing_dist, 6.0, 94.0), 1)
            opp["isPressing"] = True
            opp["reactionRole"] = "Pressing Trigger"
        elif idx == cover_idx:
            # Second defender tucks into COVER shadow
            shadow_x = (ox + target_x) / 2.0 + 3.5
            shadow_y = (oy + target_y) / 2.0
            opp["x"] = round(np.clip(shadow_x, 22.0, 95.0), 1)
            opp["y"] = round(np.clip(shadow_y, 8.0, 92.0), 1)
            opp["isCoverShadow"] = True
            opp["reactionRole"] = "Cover Shadow"
        else:
            if is_horizontal_or_backpass:
                # Opponent block slides laterally in compact shift towards the ball side
                lateral_slide = (target_y - oy) * 0.42
                drop_or_step = -2.5 if is_backpass else 0.5
                opp["x"] = round(np.clip(ox + drop_or_step, 24.0, 95.0), 1)
                opp["y"] = round(np.clip(oy + lateral_slide, 8.0, 92.0), 1)
                opp["isCompactShift"] = True
                opp["reactionRole"] = "Compact Lateral Shift"
            else:
                # Line-breaking pass: Backline drops 6-10m to protect depth behind them
                is_backline = ox > 66.0
                drop_depth = 7.5 if is_backline else 4.0
                lateral_squeeze = (target_y - oy) * 0.22
                opp["x"] = round(np.clip(ox + drop_depth, 25.0, 95.0), 1)
                opp["y"] = round(np.clip(oy + lateral_squeeze, 8.0, 92.0), 1)
                opp["isCompactShift"] = True
                opp["reactionRole"] = "Drop & Protect Depth" if is_backline else "Compact Squeeze"

    # Enforce minimum separation repulsion pass (min_dist >= 6.5) across all 22 players
    apply_player_repulsion(u_players, o_players, min_dist=6.5)

    return u_players, o_players, ball_pos, presser_idx, cover_idx


def compute_tactical_pathways(
    ball_holder_id: str,
    user_players: List[Dict[str, Any]],
    opp_players: List[Dict[str, Any]],
    playstyle: str = "tiki_taka",
    opponent_formation: str = "4_4_2",
) -> List[Dict[str, Any]]:
    """Generates 4 distinct, labeled tactical decision pathways:

    1. Defensive • Safe Recycle (emerald)
    2. Fair • Balanced Progression (cyan)
    3. Risky • Line-Breaker (gold/amber)
    4. Super Risky • Killer Ball (crimson/magenta)
    """
    if not user_players:
        return []

    carrier = next((p for p in user_players if p.get("id") == ball_holder_id), user_players[0])
    carrier_id = carrier.get("id", "p1")
    cx = float(carrier.get("x", 30.0))
    cy = float(carrier.get("y", 50.0))

    teammates = [p for p in user_players if p.get("id") != carrier_id]
    if not teammates:
        return []

    # Score each teammate across the 4 risk/reward tiers
    defensive_scored = []
    fair_scored = []
    risky_scored = []
    super_risky_scored = []

    for t in teammates:
        tx = float(t.get("x", 50.0))
        ty = float(t.get("y", 50.0))
        dx = tx - cx
        dy = ty - cy
        dist = math.hypot(dx, dy)
        pos = str(t.get("position", "")).upper()
        factor = str(t.get("significantFactor", ""))
        is_cap = t.get("leadershipRole") in ("captain", "vice_captain")

        # 1. Defensive score (retaining, backward or square, safe distance)
        def_score = (5.0 if dx <= 0 else max(0.0, 3.5 - dx * 0.25))
        if any(r in pos for r in ["CB", "DM", "GK", "LB", "RB"]):
            def_score += 3.0
        def_score -= abs(dist - 15.0) * 0.1
        defensive_scored.append((t, def_score, dx, dist))

        # 2. Fair score (midfield progression, half-space channels)
        fair_score = (4.0 if 4.0 <= dx <= 18.0 else max(0.0, 2.5 - abs(dx - 11.0) * 0.2))
        if any(r in pos for r in ["CM", "DM", "AM", "LM", "RM"]):
            fair_score += 2.5
        if factor in ("Playmaker", "Press Resistant"):
            fair_score += 1.5
        fair_score -= abs(dist - 20.0) * 0.08
        fair_scored.append((t, fair_score, dx, dist))

        # 3. Risky score (line-breaker, Zone 14, splitting lines)
        risk_score = (4.5 if 10.0 <= dx <= 26.0 else (2.0 if dx > 5 else 0.0))
        if 25.0 <= ty <= 75.0:
            risk_score += 2.0
        if any(r in pos for r in ["AM", "CAM", "ST", "CF", "RW", "LW"]):
            risk_score += 2.5
        if factor == "Playmaker" or is_cap:
            risk_score += 1.0
        # Graph synergy prior boost: Playmaker, Speedster, or Clinical Finisher synergy
        carrier_factor = str(carrier.get("significantFactor") or "")
        if (carrier_factor, factor) in [
            ("Playmaker", "Speedster"),
            ("Playmaker", "Clinical Finisher"),
            ("Playmaker", "Press Resistant"),
            ("Ball Winner", "Playmaker"),
        ]:
            risk_score += 1.5
        risky_scored.append((t, risk_score, dx, dist))

        # 4. Super Risky score (killer ball behind backline, rapid flank switch)
        super_score = (5.0 if tx >= 60.0 else max(0.0, dx * 0.25))
        if any(r in pos for r in ["ST", "CF", "RW", "LW"]):
            super_score += 3.0
        if factor == "Speedster" or factor == "Clinical Finisher":
            super_score += 2.5
        if (carrier_factor, factor) in [("Playmaker", "Speedster"), ("Playmaker", "Clinical Finisher")]:
            super_score += 2.0
        super_risky_scored.append((t, super_score, dx, dist))

    # Sort each tier candidates descending
    defensive_scored.sort(key=lambda item: item[1], reverse=True)
    fair_scored.sort(key=lambda item: item[1], reverse=True)
    risky_scored.sort(key=lambda item: item[1], reverse=True)
    super_risky_scored.sort(key=lambda item: item[1], reverse=True)

    # Greedily pick 4 distinct teammates
    used_ids = set()

    # Tier 4: Super Risky (e.g. striker/winger leading behind)
    t_super = next((item[0] for item in super_risky_scored if item[0]["id"] not in used_ids), super_risky_scored[0][0])
    used_ids.add(t_super["id"])

    # Tier 3: Risky (e.g. line-breaker in Zone 14)
    t_risky = next((item[0] for item in risky_scored if item[0]["id"] not in used_ids), risky_scored[0][0])
    used_ids.add(t_risky["id"])

    # Tier 2: Fair (e.g. balanced midfield progression)
    t_fair = next((item[0] for item in fair_scored if item[0]["id"] not in used_ids), fair_scored[0][0])
    used_ids.add(t_fair["id"])

    # Tier 1: Defensive (e.g. safe recycle)
    t_def = next((item[0] for item in defensive_scored if item[0]["id"] not in used_ids), defensive_scored[0][0])
    used_ids.add(t_def["id"])

    pathways = []

    # Build Pathway 1: Defensive
    t_def_x = float(t_def.get("x", 25.0))
    t_def_y = float(t_def.get("y", 50.0))
    t_def_dist = math.hypot(t_def_x - cx, t_def_y - cy)
    u_def, o_def, ball_def, _, _ = project_single_pass_movement(
        carrier_id, t_def["id"], "pass", None, playstyle, opponent_formation, user_players, opp_players
    )
    def_prob = round(float(np.clip(91.0 - t_def_dist * 0.12, 85.0, 96.5)), 1)
    def_fit = round(float(np.clip(0.91 + (0.04 if t_def.get('leadershipRole') == 'captain' else 0.0), 0.84, 0.96)), 2)
    # Calculate xT metrics for Pathway 1
    def_coords = {"x": round(t_def_x, 1), "y": round(t_def_y, 1)}
    def_xt = compute_net_xt_gain({"x": cx, "y": cy}, def_coords, def_prob)
    pathways.append({
        "id": f"pathway_defensive_{t_def['id']}",
        "risk_level": "defensive",
        "label": "Defensive • Safe Recycle",
        "from_player_id": carrier_id,
        "to_player_id": t_def["id"],
        "target_player": t_def,
        "pass_mode": "pass",
        "target_coords": def_coords,
        "success_prob": def_prob,
        "cosine_fit": def_fit,
        "xtStart": def_xt["xtStart"],
        "xtEnd": def_xt["xtEnd"],
        "netXtGain": def_xt["netXtGain"],
        "expectedThreatValue": def_xt["expectedThreatValue"],
        "tactical_reason": f"Safe retention pass to {t_def.get('name')} ({t_def.get('position')}) resetting angle and neutralizing opponent press.",
        "teammate_movements": u_def,
        "opponent_shifts": o_def,
    })

    # Build Pathway 2: Fair
    t_fair_x = float(t_fair.get("x", 45.0))
    t_fair_y = float(t_fair.get("y", 50.0))
    t_fair_dist = math.hypot(t_fair_x - cx, t_fair_y - cy)
    u_fair, o_fair, ball_fair, _, _ = project_single_pass_movement(
        carrier_id, t_fair["id"], "pass", None, playstyle, opponent_formation, user_players, opp_players
    )
    fair_prob = round(float(np.clip(77.0 - t_fair_dist * 0.18, 70.0, 84.0)), 1)
    fair_fit = round(float(np.clip(0.87 + (0.04 if t_fair.get('significantFactor') == 'Playmaker' else 0.0), 0.81, 0.93)), 2)
    fair_coords = {"x": round(t_fair_x, 1), "y": round(t_fair_y, 1)}
    fair_xt = compute_net_xt_gain({"x": cx, "y": cy}, fair_coords, fair_prob)
    pathways.append({
        "id": f"pathway_fair_{t_fair['id']}",
        "risk_level": "fair",
        "label": "Fair • Balanced Progression",
        "from_player_id": carrier_id,
        "to_player_id": t_fair["id"],
        "target_player": t_fair,
        "pass_mode": "pass",
        "target_coords": fair_coords,
        "success_prob": fair_prob,
        "cosine_fit": fair_fit,
        "xtStart": fair_xt["xtStart"],
        "xtEnd": fair_xt["xtEnd"],
        "netXtGain": fair_xt["netXtGain"],
        "expectedThreatValue": fair_xt["expectedThreatValue"],
        "tactical_reason": f"Balanced progressive pass into {t_fair.get('name')}'s half-space pocket between opponent midfield banks.",
        "teammate_movements": u_fair,
        "opponent_shifts": o_fair,
    })

    # Build Pathway 3: Risky
    t_risk_x = float(t_risky.get("x", 65.0))
    t_risk_y = float(t_risky.get("y", 50.0))
    t_risk_dist = math.hypot(t_risk_x - cx, t_risk_y - cy)
    u_risk, o_risk, ball_risk, _, _ = project_single_pass_movement(
        carrier_id, t_risky["id"], "pass", None, playstyle, opponent_formation, user_players, opp_players
    )
    risk_prob = round(float(np.clip(61.0 - t_risk_dist * 0.22, 52.0, 68.0)), 1)
    risk_fit = round(float(np.clip(0.89 + (0.04 if t_risky.get('significantFactor') in ('Playmaker', 'Clinical Finisher') else 0.0), 0.83, 0.95)), 2)
    risk_coords = {"x": round(t_risk_x, 1), "y": round(t_risk_y, 1)}
    risk_xt = compute_net_xt_gain({"x": cx, "y": cy}, risk_coords, risk_prob)
    pathways.append({
        "id": f"pathway_risky_{t_risky['id']}",
        "risk_level": "risky",
        "label": "Risky • Line-Breaker",
        "from_player_id": carrier_id,
        "to_player_id": t_risky["id"],
        "target_player": t_risky,
        "pass_mode": "pass",
        "target_coords": risk_coords,
        "success_prob": risk_prob,
        "cosine_fit": risk_fit,
        "xtStart": risk_xt["xtStart"],
        "xtEnd": risk_xt["xtEnd"],
        "netXtGain": risk_xt["netXtGain"],
        "expectedThreatValue": risk_xt["expectedThreatValue"],
        "tactical_reason": f"Vertical line-breaking pass to {t_risky.get('name')} ({t_risky.get('position')}) splitting midfield banks into Zone 14.",
        "teammate_movements": u_risk,
        "opponent_shifts": o_risk,
    })

    # Build Pathway 4: Super Risky
    t_sup_x = float(t_super.get("x", 75.0))
    t_sup_y = float(t_super.get("y", 50.0))
    dx_lead = 8.5 if t_sup_x < 78.0 else 5.0
    lead_x = round(float(np.clip(t_sup_x + dx_lead, 10.0, 94.0)), 1)
    lead_y = round(float(np.clip(t_sup_y + (2.5 if t_sup_y < 50 else -2.5), 8.0, 92.0)), 1)
    lead_coords = {"x": lead_x, "y": lead_y}
    u_sup, o_sup, ball_sup, _, _ = project_single_pass_movement(
        carrier_id, t_super["id"], "through_ball", lead_coords, playstyle, opponent_formation, user_players, opp_players
    )
    t_sup_dist = math.hypot(lead_x - cx, lead_y - cy)
    sup_prob = round(float(np.clip(44.0 - t_sup_dist * 0.25, 34.0, 49.0)), 1)
    sup_fit = round(float(np.clip(0.93 + (0.04 if t_super.get('significantFactor') in ('Speedster', 'Clinical Finisher') else 0.0), 0.88, 0.98)), 2)
    sup_xt = compute_net_xt_gain({"x": cx, "y": cy}, lead_coords, sup_prob)
    pathways.append({
        "id": f"pathway_super_risky_{t_super['id']}",
        "risk_level": "super_risky",
        "label": "Super Risky • Killer Ball",
        "from_player_id": carrier_id,
        "to_player_id": t_super["id"],
        "target_player": t_super,
        "pass_mode": "through_ball",
        "target_coords": lead_coords,
        "success_prob": sup_prob,
        "cosine_fit": sup_fit,
        "xtStart": sup_xt["xtStart"],
        "xtEnd": sup_xt["xtEnd"],
        "netXtGain": sup_xt["netXtGain"],
        "expectedThreatValue": sup_xt["expectedThreatValue"],
        "tactical_reason": f"High-reward killer through-ball exploiting space behind the backline for {t_super.get('name')}.",
        "teammate_movements": u_sup,
        "opponent_shifts": o_sup,
    })

    return pathways


def compute_interactive_pass_step(
    from_player_id: str,
    to_player_id: str,
    pass_mode: str,  # "pass" | "through_ball"
    drop_coords: Optional[Dict[str, float]],
    playstyle: str,
    opponent_formation: str,
    current_user_players: List[Dict[str, Any]],
    current_opponent_players: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Computes dynamic ball trajectory, synchronized 11-teammate off-ball runs,

    11-opponent reactions, and the 4 tactical decision pathways radiating from the new receiver.
    """
    start_time = time.perf_counter()

    # Safe fallback if players missing
    safe_from = from_player_id
    safe_to = to_player_id
    if not safe_from and current_user_players:
        safe_from = str(current_user_players[0].get("id") or "p1")
    if (not safe_to or safe_to == safe_from) and len(current_user_players) > 1:
        safe_to = str(current_user_players[1].get("id") or "p2")
    elif not safe_to:
        safe_to = "p2"

    u_players, o_players, ball_pos, presser_idx, cover_idx = project_single_pass_movement(
        from_player_id=safe_from,
        to_player_id=safe_to,
        pass_mode=pass_mode,
        drop_coords=drop_coords,
        playstyle=playstyle,
        opponent_formation=opponent_formation,
        current_user_players=current_user_players,
        current_opponent_players=current_opponent_players,
    )

    # Enforce minimum separation repulsion pass (min_dist >= 6.5) across all 22 players
    apply_player_repulsion(u_players, o_players, min_dist=6.5)

    to_idx = next((i for i, p in enumerate(u_players) if p.get("id") == safe_to), 0)

    # 4. Next Top-3 Markov + Cosine Pass Arrows from new ball carrier
    _, next_options = compute_markov_pass_matrix(
        players=u_players,
        ball_holder_idx=to_idx,
        playstyle=playstyle,
        opponents=o_players,
    )

    # 5. Compute 4 distinct tactical pathways radiating from the new ball carrier
    pathways = compute_tactical_pathways(
        ball_holder_id=safe_to,
        user_players=u_players,
        opp_players=o_players,
        playstyle=playstyle,
        opponent_formation=opponent_formation,
    )

    p_from = next((p for p in u_players if p.get("id") == safe_from), u_players[0])
    p_to = next((p for p in u_players if p.get("id") == safe_to), u_players[0])

    pass_completion_prob = evaluate_tactical_pass_completion(
        passer=p_from,
        receiver=p_to,
        opponents=o_players,
        playstyle=playstyle,
        opponent_formation=opponent_formation,
        pass_mode=pass_mode,
    )
    pass_outcome = resolve_tactical_pass_outcome(pass_completion_prob)

    # 5b. Compute Net xT Gain for the executed pass step itself
    from_pos = {"x": float(p_from.get("x", 20.0)), "y": float(p_from.get("y", 50.0))}
    to_pos = {"x": float(ball_pos.get("x", 30.0)), "y": float(ball_pos.get("y", 50.0))}
    executed_xt = compute_net_xt_gain(from_pos, to_pos, 85.0)

    # 6. Graph + ML Tactical Breakdown
    presser_name = o_players[presser_idx].get("name", "Defender")
    presser_num = o_players[presser_idx].get("number", 4)
    cover_name = o_players[cover_idx].get("name", "Cover")

    xt_sign = "+" if executed_xt["netXtGain"] >= 0 else ""
    xt_summary = f"[{xt_sign}{executed_xt['netXtGain']} xT]"

    if pass_mode == "through_ball":
        breakdown = f"⚡ Through-ball penetration {xt_summary}: {p_from.get('name')} leads {p_to.get('name')} into vacated space; {presser_name} (#{presser_num}) scrambles to press while {cover_name} drops to protect Zone 14."
    else:
        breakdown = f"🎯 Crisp pass to feet {xt_summary}: {p_from.get('name')} connects with {p_to.get('name')} ({p_to.get('position')}); {presser_name} triggers tight pressure as defensive block compresses."

    elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)

    # ML Action Recommendations for the new receiver
    try:
        from app.ml_trainer import get_ml_trainer
        top_actions = get_ml_trainer().recommend_individual_actions(p_to, ball_pos, opponent_formation)
    except Exception:
        top_actions = []

    return {
        "status": "ok",
        "fromPlayerId": safe_from,
        "toPlayerId": safe_to,
        "passMode": pass_mode,
        "passCompletionPct": int(round(pass_completion_prob * 100)),
        "passOutcome": pass_outcome,
        "ballPos": ball_pos,
        "ballHolderId": safe_to,
        "userPlayers": u_players,
        "opponentPlayers": o_players,
        "passingOptions": next_options,
        "pathways": pathways,
        "topIndividualActions": top_actions,
        "xtMetrics": executed_xt,
        "insight": breakdown,
        "presserId": o_players[presser_idx].get("id"),
        "coverId": o_players[cover_idx].get("id"),
        "executionMs": elapsed_ms,
    }


# --- In-Memory LRU Cache for Simulation Results ---

_SIMULATION_CACHE: Dict[str, Tuple[float, Dict[str, Any]]] = {}
CACHE_TTL_SECONDS = 300.0  # 5 minutes
MAX_CACHE_SIZE = 256


def sanitize_for_json(obj: Any) -> Any:
    """Recursively converts NumPy numbers and arrays to standard Python types for JSON safety."""
    if isinstance(obj, (np.floating, float)):
        val = float(obj)
        return 0.0 if (math.isnan(val) or math.isinf(val)) else val
    elif isinstance(obj, (np.integer, int)):
        return int(obj)
    elif isinstance(obj, np.ndarray):
        return [sanitize_for_json(x) for x in obj.tolist()]
    elif isinstance(obj, dict):
        return {str(k): sanitize_for_json(v) for k, v in obj.items()}
    elif isinstance(obj, (list, tuple)):
        return [sanitize_for_json(x) for x in obj]
    return obj


def get_cached_simulation(cache_key: str) -> Optional[Dict[str, Any]]:
    now = time.time()
    if cache_key in _SIMULATION_CACHE:
        entry_time, data = _SIMULATION_CACHE[cache_key]
        if now - entry_time < CACHE_TTL_SECONDS:
            return data
        else:
            del _SIMULATION_CACHE[cache_key]
    return None


def store_cached_simulation(cache_key: str, data: Dict[str, Any]) -> None:
    if len(_SIMULATION_CACHE) >= MAX_CACHE_SIZE:
        # Evict oldest entry
        oldest_key = min(_SIMULATION_CACHE.keys(), key=lambda k: _SIMULATION_CACHE[k][0])
        del _SIMULATION_CACHE[oldest_key]
    _SIMULATION_CACHE[cache_key] = (time.time(), sanitize_for_json(data))


# Multi-Modal ML Trainer & Embedding Engine Re-Exports
from app.ml_trainer import (
    build_multimodal_player_embedding,
    get_ml_trainer,
    FORMATION_ARCHETYPES,
    INDIVIDUAL_ACTIONS,
    TacticalMLTrainer,
)

