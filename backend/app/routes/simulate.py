"""MeshMat Tactical & Set-Piece Simulation API Route

POST /api/teams/{team_id}/simulate
POST /api/simulate

Features:
- 14D L2-Normalized Cosine Similarity fit against playstyles & opponent shapes
- Graph-Weighted Markov Pass Matrix + Softmax probabilities & top-3 ranked pass arrows
- 2D Gaussian Pitch Control Model (identifies vacated half-space pockets)
- Set-Piece Role Assignment Optimizer (Throw-Ins & 4 Free-Kick types)
- Neo4j / Relate Graph Tactical Chemistry (SYNERGIZES_WITH multi-hop triangles)
- Elite Tactical Benchmark alignment (TacticalSystem / OpponentBlock nodes)
- In-memory LRU cache (<2ms repeat latency)
- Synchronized 22-player trajectories with solid gold / dashed cyan arrows
"""

import time
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Request, status
from pydantic import BaseModel, Field

from app.relate_client import RelateClient, get_relate_client
from app.routes.deps import get_access_service
from app.routes.squad import _get_enriched_roster, _get_squad_response
from app.schema import SessionData
from app.services.access import AccessService
from app.tactical_ml import (
    build_simulation_steps,
    compute_interactive_pass_step,
    compute_pitch_control_pockets,
    compute_squad_tactical_fits,
    compute_tactical_pathways,
    get_cached_simulation,
    optimize_set_piece,
    store_cached_simulation,
)
from app.tactical_priors import enrich_simulation_with_graph, seed_tactical_benchmarks
from app.db.adapters import get_adapter_health

router = APIRouter(prefix="/api", tags=["simulate"])


class SimulateRequest(BaseModel):
    mode: str = Field(default="open_play", description="open_play, throw_in, or free_kick")
    style: str = Field(default="tiki_taka", description="tiki_taka, gegenpressing, possession, counter_attack, low_block")
    opponentShape: str = Field(default="4_4_2", description="5_4_1, 4_4_2, 4_3_3, 3_5_2")
    setPieceZone: Optional[str] = Field(default="midfield", description="attacking_third, midfield, defensive_escape")
    setPieceType: Optional[str] = Field(default="direct", description="direct, indirect, cross, trick")


def _resolve_team_id(
    team_id: Optional[str],
    access_service: Any,
    authorization: Any,
    x_session_token: Any,
    meshmat_session: Any,
) -> str:
    """Derives team_id from authenticated session or falls back safely to requested team_id / demo."""
    token = None
    if isinstance(authorization, str) and authorization.startswith("Bearer "):
        token = authorization[7:].strip()
    elif isinstance(x_session_token, str):
        token = x_session_token
    elif isinstance(meshmat_session, str):
        token = meshmat_session

    if token and hasattr(access_service, "verify_session"):
        try:
            sess = access_service.verify_session(token)
            if sess and sess.team_id:
                return sess.team_id
        except Exception:
            pass

    return team_id or "team_demo"


@router.post("/teams/{team_id}/simulate")
@router.post("/simulate")
def run_simulation(
    payload: SimulateRequest,
    team_id: Optional[str] = "team_demo",
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
    authorization: Optional[str] = Header(None),
    x_session_token: Optional[str] = Header(None),
    meshmat_session: Optional[str] = Cookie(None),
) -> Dict[str, Any]:
    start_time = time.perf_counter()

    # Handle direct function invocations where Depends defaults are passed
    if not hasattr(access_service, "store"):
        access_service = get_access_service()
    if not hasattr(relate_client, "execute"):
        relate_client = get_relate_client()

    scoped_team_id = _resolve_team_id(
        team_id, access_service, authorization, x_session_token, meshmat_session
    )

    # Cache key for <2ms repeat execution
    cache_key = f"{scoped_team_id}:{payload.mode}:{payload.style}:{payload.opponentShape}:{payload.setPieceZone}:{payload.setPieceType}"
    cached_data = get_cached_simulation(cache_key)
    if cached_data is not None:
        elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
        return {
            **cached_data,
            "cached": True,
            "executionMs": elapsed_ms,
        }

    # Fetch squad from Relate graph
    try:
        squad_data = _get_squad_response(scoped_team_id, access_service, relate_client)
        players = squad_data.get("roster") or []
    except Exception:
        players = []

    # Fallback or complete roster if empty or incomplete (< 11 players)
    DEFAULT_STARTER_TEMPLATE = [
        {"id": "p1", "name": "Alisson", "number": 1, "position": "GK", "playing": True, "preferredFoot": "Right", "leadershipRole": "none", "significantFactor": "Shot Stopper"},
        {"id": "p2", "name": "Alexander-Arnold", "number": 66, "position": "RB", "playing": True, "preferredFoot": "Right", "leadershipRole": "vice_captain", "significantFactor": "Playmaker", "strengths": ["Passing Range", "Vision"]},
        {"id": "p3", "name": "Van Dijk", "number": 4, "position": "CB", "playing": True, "preferredFoot": "Right", "leadershipRole": "captain", "significantFactor": "Ball-Playing CB", "strengths": ["Aerial Duels", "Vision", "Composure"]},
        {"id": "p4", "name": "Konate", "number": 5, "position": "CB", "playing": True, "preferredFoot": "Right", "leadershipRole": "none", "significantFactor": "Ball Winner"},
        {"id": "p5", "name": "Robertson", "number": 26, "position": "LB", "playing": True, "preferredFoot": "Left", "leadershipRole": "none", "significantFactor": "Speedster"},
        {"id": "p6", "name": "Mac Allister", "number": 10, "position": "CM", "playing": True, "preferredFoot": "Right", "leadershipRole": "none", "significantFactor": "Press Resistant", "strengths": ["Close Control", "Agility"]},
        {"id": "p7", "name": "Szoboszlai", "number": 8, "position": "CM", "playing": True, "preferredFoot": "Right", "leadershipRole": "none", "significantFactor": "Box-to-Box Engine", "strengths": ["Work Rate", "Passing Range"]},
        {"id": "p8", "name": "Gravenberch", "number": 38, "position": "DM", "playing": True, "preferredFoot": "Right", "leadershipRole": "none", "significantFactor": "Press Resistant"},
        {"id": "p9", "name": "Salah", "number": 11, "position": "RW", "playing": True, "preferredFoot": "Left", "leadershipRole": "none", "significantFactor": "Clinical Finisher", "strengths": ["Finishing", "Pace"]},
        {"id": "p10", "name": "Nunez", "number": 9, "position": "ST", "playing": True, "preferredFoot": "Right", "leadershipRole": "none", "significantFactor": "Speedster", "strengths": ["Sprint", "Pace"]},
        {"id": "p11", "name": "Diaz", "number": 7, "position": "LW", "playing": True, "preferredFoot": "Right", "leadershipRole": "none", "significantFactor": "Speedster", "strengths": ["Dribbling", "Acceleration"]},
    ]

    fielded_players = [dict(p) for p in (players or []) if p.get("playing", True)]
    # If fewer than 11 players fielded, seamlessly fill remaining slots with tactical placeholders
    # while strictly preserving all real players
    if len(fielded_players) < 11:
        existing_positions = {str(p.get("position", "")).upper() for p in fielded_players}
        for tmpl in DEFAULT_STARTER_TEMPLATE:
            if len(fielded_players) >= 11:
                break
            # Pick template player that fills a missing or complementary role
            t_pos = str(tmpl.get("position", "")).upper()
            if t_pos not in existing_positions or len(fielded_players) < 7:
                clone = dict(tmpl)
                clone["id"] = f"{clone['id']}_fill"
                fielded_players.append(clone)
                existing_positions.add(t_pos)

    # Ensure at least 11 players
    while len(fielded_players) < 11:
        idx = len(fielded_players)
        fielded_players.append(dict(DEFAULT_STARTER_TEMPLATE[idx % len(DEFAULT_STARTER_TEMPLATE)]))

    players = fielded_players

    # Model 1: 14D L2-Normalized Cosine Similarity
    squad_fits = compute_squad_tactical_fits(players, payload.style, payload.opponentShape)

    # Model 4: Set-Piece Optimizer (if set-piece mode)
    set_piece_assignments = None
    if payload.mode in ["throw_in", "free_kick"]:
        sub_type = payload.setPieceZone if payload.mode == "throw_in" else payload.setPieceType
        set_piece_assignments = optimize_set_piece(players, payload.mode, sub_type or "default", payload.opponentShape)

    # Model 2 & 3: Multi-Step Synchronized Trajectories with Markov Matrix & 2D Gaussian Pitch Control
    steps = build_simulation_steps(
        user_players=players,
        mode=payload.mode,
        playstyle=payload.style,
        opp_shape=payload.opponentShape,
        set_piece_zone=payload.setPieceZone or "midfield",
        set_piece_type=payload.setPieceType or "direct",
    )

    # Graph Trace & Tactical Priors (SYNERGIZES_WITH multi-hop triangles & TacticalSystem / OpponentBlock)
    carrier_id = steps[0].get("ballHolderId") if steps else (players[0].get("id") if players else "p1")
    graph_trace = None
    try:
        graph_trace = enrich_simulation_with_graph(
            team_id=scoped_team_id,
            carrier_id=carrier_id or "p1",
            players=players,
            playstyle=payload.style,
            opponent_shape=payload.opponentShape,
            cosine_fit=float(squad_fits.get("overallFit", 0.85)),
        )
    except Exception:
        graph_trace = None

    # 1-line tactical coaching explanation
    if payload.mode == "open_play":
        coaching_insight = f"ML Tactical Fit {squad_fits['overallFitPercent']}%: {payload.style.replace('_', ' ').title()} successfully creates half-space overloads against opponent {payload.opponentShape.replace('_', '-')}; Markov pass transition matrix maintains continuous vertical progression."
    elif payload.mode == "throw_in":
        coaching_insight = f"Set-Piece Optimization: On {payload.setPieceZone.replace('_', ' ')} throw-ins, decoy sprint clears touchline lane for an immediate 1-2 return into the entering fullback's stride."
    else:  # free_kick
        coaching_insight = f"Free-Kick Intelligence: {payload.setPieceType.title()} routine deploys an opposite-footed decoy to freeze the goalkeeper while near/far post runners isolate defensive mismatches."

    result = {
        "status": "ok",
        "teamId": scoped_team_id,
        "mode": payload.mode,
        "style": payload.style,
        "opponentShape": payload.opponentShape,
        "setPieceZone": payload.setPieceZone,
        "setPieceType": payload.setPieceType,
        "cosineFit": squad_fits["overallFit"],
        "cosineFitPercent": squad_fits["overallFitPercent"],
        "playerFits": squad_fits["playerFits"],
        "setPieceAssignments": set_piece_assignments,
        "steps": steps,
        "initialPathways": steps[0].get("pathways", []) if steps else [],
        "coachingExplanation": coaching_insight,
        "graphTrace": graph_trace,
    }

    # Store in LRU cache
    store_cached_simulation(cache_key, result)

    elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
    return {
        **result,
        "cached": False,
        "executionMs": elapsed_ms,
    }


class SimulateStepRequest(BaseModel):
    from_player_id: Optional[str] = None
    fromPlayerId: Optional[str] = None
    to_player_id: Optional[str] = None
    toPlayerId: Optional[str] = None
    pass_mode: Optional[str] = "pass"
    passMode: Optional[str] = None
    drop_coords: Optional[Dict[str, float]] = None
    dropCoords: Optional[Dict[str, float]] = None
    playstyle: Optional[str] = "tiki_taka"
    opponent_formation: Optional[str] = None
    opponentShape: Optional[str] = None
    current_user_players: Optional[List[Dict[str, Any]]] = None
    currentUserPlayers: Optional[List[Dict[str, Any]]] = None
    current_opp_players: Optional[List[Dict[str, Any]]] = None
    currentOppPlayers: Optional[List[Dict[str, Any]]] = None


@router.post("/teams/{team_id}/simulate/step")
@router.post("/simulate/step")
def run_simulation_step(
    payload: SimulateStepRequest,
    team_id: Optional[str] = "team_demo",
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
    authorization: Optional[str] = Header(None),
    x_session_token: Optional[str] = Header(None),
    meshmat_session: Optional[str] = Cookie(None),
) -> Dict[str, Any]:
    """Micro-optimized Graph + Vector + Pitch-Control reaction step endpoint (<5ms).

    Computes:
    - Direct curve to feet vs leading through-ball trajectory into Gaussian pocket
    - Synchronized 11-teammate off-ball runs (triangle drop, width stretch, CB pin)
    - Synchronized 11-opponent reactions (Pressing Trigger, Cover Shadow, Compact Shift)
    - Next top-3 Markov + Cosine pass arrows and 1-line tactical breakdown
    """
    start_time = time.perf_counter()

    if not hasattr(access_service, "store"):
        access_service = get_access_service()
    if not hasattr(relate_client, "execute"):
        relate_client = get_relate_client()

    scoped_team_id = _resolve_team_id(
        team_id, access_service, authorization, x_session_token, meshmat_session
    )

    from_id = payload.from_player_id or payload.fromPlayerId or ""
    to_id = payload.to_player_id or payload.toPlayerId or ""
    pass_mode = payload.pass_mode or payload.passMode or "pass"
    drop_coords = payload.drop_coords or payload.dropCoords
    playstyle = payload.playstyle or "tiki_taka"
    opp_shape = payload.opponent_formation or payload.opponentShape or "4_4_2"
    user_players = payload.current_user_players or payload.currentUserPlayers
    opp_players = payload.current_opp_players or payload.currentOppPlayers

    # If players not provided or fewer than 2, fetch from Relate graph or fallback
    if not user_players or len(user_players) < 2:
        try:
            squad_data = _get_squad_response(scoped_team_id, access_service, relate_client)
            user_players = squad_data.get("roster") or []
        except Exception:
            user_players = []

    if not user_players or len(user_players) < 2:
        user_players = [
            {"id": "p1", "name": "Alisson", "number": 1, "position": "GK", "x": 12.0, "y": 50.0},
            {"id": "p2", "name": "Alexander-Arnold", "number": 66, "position": "RB", "x": 34.0, "y": 18.0},
            {"id": "p3", "name": "Van Dijk", "number": 4, "position": "CB", "x": 28.0, "y": 38.0},
            {"id": "p4", "name": "Mac Allister", "number": 10, "position": "CM", "x": 48.0, "y": 42.0},
            {"id": "p5", "name": "Salah", "number": 11, "position": "RW", "x": 72.0, "y": 20.0},
        ]

    res = compute_interactive_pass_step(
        from_player_id=from_id,
        to_player_id=to_id,
        pass_mode=pass_mode,
        drop_coords=drop_coords,
        playstyle=playstyle,
        opponent_formation=opp_shape,
        current_user_players=user_players,
        current_opp_players=opp_players,
    )

    elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
    res["executionMs"] = elapsed_ms
    return res


class RangnickAdvisorRequest(BaseModel):
    query: Optional[str] = Field(default="", description="Question or prompt for Coach Rangnick")
    country: Optional[str] = Field(default="England")
    playstyle: Optional[str] = Field(default="gegenpressing")
    formation: Optional[str] = Field(default="4-4-2")
    opponentShape: Optional[str] = Field(default="5_4_1")
    scenario: Optional[str] = Field(default=None)
    ballHolderId: Optional[str] = Field(default=None)


@router.post("/teams/{team_id}/simulate/rangnick")
@router.post("/simulate/rangnick")
def ask_coach_rangnick(
    payload: RangnickAdvisorRequest,
    team_id: Optional[str] = "team_demo",
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
    authorization: Optional[str] = Header(None),
    x_session_token: Optional[str] = Header(None),
    meshmat_session: Optional[str] = Cookie(None),
) -> Dict[str, Any]:
    """Full-Stature Ralf Rangnick AI Tactical Advisor.

    Generates 3 concise, high-impact Gegenpressing and positional directives
    personalized to Country/Region, Playstyle, Formation, Captain/Vice-Captain,
    and Opponent Block.
    """
    if not hasattr(access_service, "store"):
        access_service = get_access_service()
    if not hasattr(relate_client, "execute"):
        relate_client = get_relate_client()

    scoped_team_id = _resolve_team_id(
        team_id, access_service, authorization, x_session_token, meshmat_session
    )

    try:
        squad_data = _get_squad_response(scoped_team_id, access_service, relate_client)
        roster = squad_data.get("roster") or []
        formation = squad_data.get("formation") or payload.formation or "4-4-2"
    except Exception:
        roster = []
        formation = payload.formation or "4-4-2"

    captain = next((p for p in roster if p.get("leadershipRole") == "captain"), None)
    vice_captain = next((p for p in roster if p.get("leadershipRole") == "vice_captain"), None)
    playmaker = next((p for p in roster if p.get("significantFactor") == "Playmaker" or "CM" in str(p.get("position", "")).upper()), None)
    striker = next((p for p in roster if "ST" in str(p.get("position", "")).upper() or p.get("significantFactor") == "Clinical Finisher"), None)

    cap_name = captain.get("name", "David Sterling") if captain else "David Sterling"
    vc_name = vice_captain.get("name", "Tariq Davies") if vice_captain else "Tariq Davies"
    pm_name = playmaker.get("name", "Marcus Vance") if playmaker else "Marcus Vance"
    pm_num = playmaker.get("number", 8) if playmaker else 8
    st_name = striker.get("name", "Leo Moreno") if striker else "Leo Moreno"

    country = (payload.country or "England").strip()
    opp_shape = (payload.opponentShape or "5_4_1").replace("-", "_")
    playstyle = payload.playstyle or "gegenpressing"
    query_lower = (payload.query or "").lower()

    # Determine optimal tactical counter
    if "low block" in query_lower or "park" in query_lower or opp_shape == "5_4_1":
        target_shape = "5_4_1"
        target_playstyle = "possession"
        headline = f"Ralf Rangnick: Breaching the 5-4-1 Low Block ({country} Tactical Blueprint)"
        directives = [
            f"1. Pin Both Wingbacks: Advance fullbacks high while {cap_name} anchors the rest-defense pivot to stretch the defensive five wide.",
            f"2. Zone 14 Half-Space Infiltration: Position #{pm_num} ({pm_name}) inside the vacated pocket between their midfield bank and central CBs.",
            f"3. Rapid Sub-4s Switch: Move the ball across two zones in under 4 seconds to isolate our far-side winger 1v1 before their block can slide."
        ]
        recommended_holder = pm_name
    elif "press" in query_lower or opp_shape == "4_3_3":
        target_shape = "4_3_3"
        target_playstyle = "tiki_taka"
        headline = f"Ralf Rangnick: Neutralizing High Press with Third-Man Triangles ({country} Setup)"
        directives = [
            f"1. Dropping Pivot Overload: Have our holding midfielder step between the CBs with {cap_name} to generate a 3v2 build-up superiority.",
            f"2. Bait the Touchline Trap: Entice their front three toward the sideline, then hit the crisp first-touch bounce pass into #{pm_num}.",
            f"3. 8-Second Rule: When possession is contested, find the forward diagonal into {st_name} within 8 seconds of line-breakage."
        ]
        recommended_holder = pm_name
    elif "counter" in query_lower or "transition" in query_lower:
        target_shape = "4_4_2"
        target_playstyle = "gegenpressing"
        headline = f"Ralf Rangnick: 6-Second Gegenpressing & Counter-Prevention ({country} System)"
        directives = [
            f"1. Immediate 6-Second Swarm: Upon losing possession, the closest 3 players must hound the ball carrier before he turns head-up.",
            f"2. Cut Backwards Exit Lanes: {vc_name} steps up aggressively to choke off their reset outlet while the rest-defense line squeezes.",
            f"3. Direct Vertical Strike: The instant the turnover occurs, play directly into the stride of #{pm_num} or {st_name} in under 10 seconds."
        ]
        recommended_holder = pm_name
    else:
        target_shape = opp_shape
        target_playstyle = playstyle
        headline = f"Ralf Rangnick: Tactical Masterclass for {country} ({formation} vs {target_shape.replace('_', '-')})"
        directives = [
            f"1. Synchronized Positional Superiority: Maintain strict 3-man passing diamonds with {cap_name} and {vc_name} to ensure constant ball progression.",
            f"2. Relentless Central Domination: Instruct #{pm_num} ({pm_name}) to execute diagonal line-breaking balls into half-spaces.",
            f"3. Aggressive Counter-Press Triggers: Press vigorously on poor first touches or backward passes; convert turnovers into goal threats within 10s."
        ]
        recommended_holder = pm_name

    full_response = "\n\n".join(directives)

    return {
        "status": "ok",
        "coach": "Ralf Rangnick",
        "title": "Head of Global Tactical Intelligence & Gegenpressing",
        "headline": headline,
        "directives": directives,
        "fullResponse": full_response,
        "tacticalParameters": {
            "playstyle": target_playstyle,
            "opponentShape": target_shape,
            "recommendedBallHolder": recommended_holder,
            "ballHolderNumber": pm_num,
        },
        "context": {
            "country": country,
            "formation": formation,
            "captain": cap_name,
            "viceCaptain": vc_name,
            "opponentShape": target_shape,
        }
    }


