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

import json
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
import httpx
from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Request, Response, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.rate_limit import enforce_simulate_rate_limit
from app.relate_client import RelateClient, get_relate_client
from app.routes.deps import get_access_service, get_current_session, require_team_match
from app.routes.squad import _get_enriched_roster, _get_squad_response
from app.schema import SessionData
from app.services.access import AccessService, AccessStore, NotFoundError
from app.services.coach_quota import (
    CoachQuotaExceeded,
    CoachQuotaUnavailable,
    consume_coach_quota,
)
from app.utils import get_client_ip
from app.tactical_ml import (
    XT_GRID_12X8,
    build_simulation_steps,
    compute_centrality_analysis,
    compute_interactive_pass_step,
    compute_pitch_control_pockets,
    compute_squad_tactical_fits,
    compute_tactical_pathways,
    get_cached_simulation,
    get_expected_threat_at,
    optimize_set_piece,
    store_cached_simulation,
)
from app.ml_trainer import (
    get_ml_trainer,
    build_multimodal_player_embedding,
    FORMATION_ARCHETYPES,
    INDIVIDUAL_ACTIONS,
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
    """Resolves team_id from verified session; prevents cross-team BOLA and unauthenticated private-team access."""
    token = None
    if isinstance(authorization, str) and authorization.startswith("Bearer "):
        token = authorization[7:].strip()
    elif isinstance(x_session_token, str):
        token = x_session_token.strip()
    elif isinstance(meshmat_session, str):
        token = meshmat_session.strip()

    if token and hasattr(access_service, "verify_session"):
        try:
            sess = access_service.verify_session(token)
        except NotFoundError:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session has expired or is invalid. Please join again.",
            )
        if team_id is not None and team_id.strip() and team_id.strip() != sess.team_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied: session does not belong to target team.",
            )
        return sess.team_id

    cleaned_team_id = team_id.strip() if isinstance(team_id, str) and team_id.strip() else None
    if cleaned_team_id is not None and cleaned_team_id != "team_demo":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required to access non-demo team simulation.",
        )
    return "team_demo"


@router.post("/teams/{team_id}/simulate", dependencies=[Depends(enforce_simulate_rate_limit)])
@router.post("/simulate", dependencies=[Depends(enforce_simulate_rate_limit)])
def run_simulation(
    payload: SimulateRequest,
    team_id: Optional[str] = None,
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
        {"id": "ply_01", "name": "Lev Yashin", "number": 1, "position": "GK", "playing": True, "preferredFoot": "Right", "leadershipRole": "none", "significantFactor": "Sweeper Keeper", "avatarUrl": "/images/lev-yashin.jpg"},
        {"id": "ply_05", "name": "Ashley Cole", "number": 3, "position": "LB", "playing": True, "preferredFoot": "Left", "leadershipRole": "none", "significantFactor": "Box-to-Box Engine", "avatarUrl": "/images/ashley-cole.jpg"},
        {"id": "ply_04", "name": "Jaap Stam", "number": 6, "position": "CB", "playing": True, "preferredFoot": "Right", "leadershipRole": "captain", "significantFactor": "Ball-Playing CB", "avatarUrl": "/images/jaap-stam.jpg"},
        {"id": "ply_03", "name": "Thiago Silva", "number": 2, "position": "CB", "playing": True, "preferredFoot": "Right", "leadershipRole": "vice_captain", "significantFactor": "Press Resistant", "avatarUrl": "/images/thiago-silva.jpg"},
        {"id": "ply_02", "name": "Benjamin Pavard", "number": 5, "position": "RB", "playing": True, "preferredFoot": "Right", "leadershipRole": "none", "significantFactor": "Inverted Fullback", "avatarUrl": "/images/benjamin-pavard.jpg"},
        {"id": "ply_06", "name": "Angelo Stiller", "number": 13, "position": "DM", "playing": True, "preferredFoot": "Left", "leadershipRole": "none", "significantFactor": "Deep-Lying Playmaker", "avatarUrl": "/images/angelo-stiller.jpg"},
        {"id": "ply_10", "name": "Santi Cazorla", "number": 19, "position": "AM", "playing": True, "preferredFoot": "Both", "leadershipRole": "none", "significantFactor": "Two-Footed Maestro", "avatarUrl": "/images/santi-cazorla.jpg"},
        {"id": "ply_08", "name": "Ji-Sung Park", "number": 7, "position": "CM", "playing": True, "preferredFoot": "Both", "leadershipRole": "none", "significantFactor": "Pressing Engine", "avatarUrl": "/images/ji-sung-park.jpg"},
        {"id": "ply_11", "name": "Christian Pulisic", "number": 10, "position": "LW", "playing": True, "preferredFoot": "Right", "leadershipRole": "none", "significantFactor": "Speedster", "avatarUrl": "/images/christian-pulisic.jpg"},
        {"id": "ply_07", "name": "Sébastien Haller", "number": 22, "position": "RW", "playing": True, "preferredFoot": "Right", "leadershipRole": "none", "significantFactor": "Target Man", "avatarUrl": "/images/sebastian-haller.jpg"},
        {"id": "ply_09", "name": "Edinson Cavani", "number": 21, "position": "ST", "playing": True, "preferredFoot": "Right", "leadershipRole": "none", "significantFactor": "Clinical Finisher", "avatarUrl": "/images/edinson-cavani.jpg"},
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

    # Graph Centrality & Build-Up Bottleneck Detection
    centrality_analysis = compute_centrality_analysis(
        players=players,
        playstyle=payload.style,
        opponent_shape=payload.opponentShape,
    )

    # 1-line tactical coaching explanation
    if payload.mode == "open_play":
        coaching_insight = f"ML Tactical Fit {squad_fits['overallFitPercent']}%: {payload.style.replace('_', ' ').title()} successfully creates half-space overloads against opponent {payload.opponentShape.replace('_', '-')}; Markov pass transition matrix maintains continuous vertical progression."
    elif payload.mode == "throw_in":
        coaching_insight = f"Set-Piece Optimization: On {payload.setPieceZone.replace('_', ' ')} throw-ins, decoy sprint clears touchline lane for an immediate 1-2 return into the entering fullback's stride."
    else:  # free_kick
        coaching_insight = f"Free-Kick Intelligence: {payload.setPieceType.title()} routine deploys an opposite-footed decoy to freeze the goalkeeper while near/far post runners isolate defensive mismatches."

    # Model 5: Multi-Modal Formations & Individual Actions ML Evaluation
    ml_trainer = get_ml_trainer()
    formation_analysis = ml_trainer.evaluate_team_formations(
        players=players,
        opponent_shape=payload.opponentShape,
        playstyle=payload.style,
    )
    carrier_player = next((p for p in players if p.get("id") == carrier_id), players[0] if players else {})
    top_actions = ml_trainer.recommend_individual_actions(
        player=carrier_player,
        ball_pos=steps[0].get("ballCoords") if steps else {"x": 50.0, "y": 50.0},
        opponent_shape=payload.opponentShape,
    )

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
        "centralityAnalysis": centrality_analysis,
        "formationFitAnalysis": formation_analysis,
        "topIndividualActions": top_actions,
        "modelCalibrationStatus": ml_trainer.get_status(),
        "expectedThreatGrid": XT_GRID_12X8.tolist(),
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


@router.post("/teams/{team_id}/simulate/step", dependencies=[Depends(enforce_simulate_rate_limit)])
@router.post("/simulate/step", dependencies=[Depends(enforce_simulate_rate_limit)])
def run_simulation_step(
    payload: SimulateStepRequest,
    team_id: Optional[str] = None,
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


class CoachAdvisorRequest(BaseModel):
    query: Optional[str] = Field(default="", description="Question or prompt for the coach")
    coach: Optional[str] = Field(default="AI Coach", description="AI Coach or tactical style advisor")
    country: Optional[str] = Field(default="England")
    language: Optional[str] = Field(default="English", description="User preferred response language")
    playstyle: Optional[str] = Field(default="possession")
    formation: Optional[str] = Field(default="4-3-3")
    opponentShape: Optional[str] = Field(default="5_4_1")
    scenario: Optional[str] = Field(default=None)
    ballHolderId: Optional[str] = Field(default=None)
    position: Optional[str] = Field(default=None)
    faqGroup: Optional[str] = Field(default=None)


RangnickAdvisorRequest = CoachAdvisorRequest


MANAGER_PERSONAS = {
    "AI Coach": {
        "title": "Tactical AI Assistant",
        "philosophy": "Clear, structured tactical guidance tailored to your squad, formation, and match-up.",
        "avatar": "/images/ai-coach.jpg",
    },
    "Brian Clough": {
        "title": "Legendary Master of Simplicity & Direct Decisive Football",
        "philosophy": "Pragmatic, direct, no nonsense. Pass the ball to the green shirts, dominate personal duels, and hit transitions with crisp decisive purpose.",
        "avatar": "/images/brian-clough.jpg",
    },
    "Pep Guardiola": {
        "title": "Architect of Positional Play & Tiki-Taka Triangles",
        "philosophy": "Strict positional play, 15-pass build-up rule, half-space overloads, third-man runs, and total control of pitch geometry.",
        "avatar": "/images/pep-guardiola.jpg",
    },
    "José Mourinho": {
        "title": "Master of Defensive Compactness & Lethal Vertical Transitions",
        "philosophy": "Mid/low block solidarity, zero unforced errors, baiting the opponent into central traps, and ruthless vertical space exploitation.",
        "avatar": "/images/jose-mourinho.jpg",
    },
    "Ralf Rangnick": {
        "title": "Head of Global Tactical Intelligence & Gegenpressing",
        "philosophy": "6-second counter-press rule, high defensive lines, vertical ball-hunting, and 10-second transition strikes.",
        "avatar": "/images/ralf-rangnick.jpg",
    },
}


def _check_daily_coach_quota(ip_address: str, access_service: AccessService) -> tuple[int, int]:
    """Tracks and enforces a 5-query daily quota per client IP in SQLite (fail-closed)."""
    return consume_coach_quota(ip_address, access_service)


def _has_coach_llm_key(access_service: AccessService) -> bool:
    """Return True if a Groq API key is configured and the Extractor client can be built."""
    try:
        from app.services.extractor import LLMExtractorService
        store = getattr(access_service, "store", None)
        ext = LLMExtractorService(access_store=store)
        return bool(ext.get_available_groq_key())
    except Exception:
        return False


def _call_groq_coach_llm(
    manager_name: str,
    query: str,
    language: str,
    country: str,
    formation: str,
    opponent_shape: str,
    cap_name: str,
    vc_name: str,
    pm_name: str,
    st_name: str,
    position: Optional[str] = None,
    faq_group: Optional[str] = None,
) -> Optional[tuple[str, list[str]]]:
    """Attempts to generate structured football-specific coaching directives using live Groq LLM."""
    try:
        from app.services.extractor import LLMExtractorService
        ext = LLMExtractorService()
        groq_key = ext.get_available_groq_key()
        if not groq_key:
            return None

        pos_ctx = position or faq_group or "Outfield Player"
        system_prompt = (
            f"You are an elite football tactical coach advising a {pos_ctx}. "
            f"Respond strictly in {language}. "
            f"Team context: Formation {formation}, Captain {cap_name}, Vice-Captain {vc_name}, Playmaker {pm_name}, Striker {st_name}, Opponent shape {opponent_shape}. "
            "Answer the player's specific football question directly with zero vague platitudes. "
            "Output strictly a JSON object with two fields:\n"
            "\"headline\": \"Specific tactical focus title (<= 10 words)\",\n"
            "\"directives\": [\n"
            "  \"1. Immediate Action: <exact decision and execution for this question>\",\n"
            "  \"2. Body Shape & Positioning: <exact footwork, hip angle, and pitch spacing for this position>\",\n"
            "  \"3. Communication Cue: <exact short pitch call to teammates>\",\n"
            "  \"4. Recommended Drill: <concrete training drill with setup and 1-2 cues>\"\n"
            "]"
        )

        user_content = query if query and len(query.strip()) > 3 else f"Break through and counter the {opponent_shape} block."
        payload = {
            "model": "llama-3.1-8b-instant",
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_content},
            ],
            "max_tokens": 280,
            "temperature": 0.4,
            "response_format": {"type": "json_object"},
        }

        resp = httpx.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={"Authorization": f"Bearer {groq_key}", "Content-Type": "application/json"},
            json=payload,
            timeout=3.5,
        )
        if resp.status_code == 200:
            data = resp.json()
            content = data["choices"][0]["message"]["content"]
            parsed = json.loads(content)
            headline = parsed.get("headline")
            directives = parsed.get("directives")
            if headline and isinstance(directives, list) and len(directives) >= 2:
                return headline, [str(d) for d in directives]
        elif resp.status_code == 429:
            ext.mark_groq_cooldown(groq_key)
    except Exception:
        pass
    return None


def _build_multilingual_directives(
    scenario: str,
    language: str,
    country: str,
    formation: str,
    target_shape: str,
    cap_name: str,
    vc_name: str,
    pm_name: str,
    pm_num: int,
    st_name: str,
) -> tuple[str, list[str]]:
    """Builds Ralf Rangnick tactical directives tailored to preferred language while maintaining crisp tactical pitch terms."""
    lang = (language or "English").strip().lower()
    shape_display = target_shape.replace("_", "-")

    # German / Deutsch
    if any(k in lang for k in ["german", "deutsch"]):
        if scenario == "low_block":
            headline = f"Ralf Rangnick: Überwindung des 5-4-1 Abwehrriegels ({country} Tactical Blueprint)"
            directives = [
                f"1. Beide Flügelverteidiger binden: Außenverteidiger hoch schieben, während {cap_name} als Rest-Defense Anker fungiert, um die Fünferkette zu strecken.",
                f"2. Zone 14 Half-Space Infiltration: #{pm_num} ({pm_name}) genau im Zwischenlinienraum zwischen Mittelfeldlinie und Innenverteidigern positionieren.",
                f"3. Schnelle Spielverlagerung (<4s): Den Ball in unter 4 Sekunden über zwei vertikale Zonen zirkulieren, um den ballfernen Flügel 1v1 zu isolieren.",
            ]
        elif scenario == "press":
            headline = f"Ralf Rangnick: Überspielen des hohen Pressings über Dritte-Mann-Dreiecke ({country})"
            directives = [
                f"1. Abkippender Sechser: Defensiver Mittelfeldspieler lässt sich mit {cap_name} zwischen die Innenverteidiger fallen (3v2 Überzahl im Aufbau).",
                f"2. Pressingfalle an der Seitenlinie: Gegnerischen Pressingblock anlocken und mit dem ersten Kontakt scharf in #{pm_num} klatschen lassen.",
                f"3. 8-Sekunden-Regel: Nach dem ersten Linienbruch innerhalb von 8 Sekunden den vertikalen Diagonalball auf {st_name} spielen.",
            ]
        elif scenario == "counter":
            headline = f"Ralf Rangnick: 6-Sekunden-Gegenpressing & Umschalt-Prävention ({country})"
            directives = [
                f"1. Sofortiges 6-Sekunden-Gegenpressing: Nach Ballverlust attackieren die 3 nächsten Spieler sofort den Ballführenden, bevor er aufdreht.",
                f"2. Rückwärtige Passwege zustellen: {vc_name} rückt aggressiv nach vorn, um die Rückpassoption abzuschnüren, während die Kette hochschiebt.",
                f"3. Direkter Vertikalstoß: Im Umschaltmoment den Ball in unter 10 Sekunden in den Lauf von #{pm_num} oder {st_name} treiben.",
            ]
        else:
            headline = f"Ralf Rangnick: Taktische Meisterklasse für {country} ({formation} vs {shape_display})"
            directives = [
                f"1. Synchronisierte Raumkontrolle: Strikte Dreiecks- und Rautenstaffelung mit {cap_name} und {vc_name} für permanente Ballprogression.",
                f"2. Dominanz im Halbraum: #{pm_num} ({pm_name}) initiiert linienbrechende Vertikalpässe in Zone 14.",
                f"3. Aggressive Pressing-Trigger: Sofortiges Zupacken bei unsauberen Kontakten; Ballgewinne binnen 10s in Abschlüsse umwandeln.",
            ]
        return headline, directives

    # Spanish / Español
    if any(k in lang for k in ["spanish", "español", "espanol"]):
        if scenario == "low_block":
            headline = f"Ralf Rangnick: Superando el Bloque Bajo 5-4-1 ({country} Tactical Blueprint)"
            directives = [
                f"1. Fijar ambos carrileros: Adelantar laterales al extremo mientras {cap_name} sostiene el Rest-Defense pivot para ensanchar su línea de 5.",
                f"2. Infiltración Half-Space en Zone 14: Posicionar a #{pm_num} ({pm_name}) en el bolsillo interlineal entre mediocampo y centrales.",
                f"3. Cambio de orientación sub-4s: Mover el balón a través de dos canales en menos de 4 segundos para aislar al extremo opuesto en 1v1.",
            ]
        elif scenario == "press":
            headline = f"Ralf Rangnick: Desactivar la Presión Alta con Triangulaciones de Tercer Hombre ({country})"
            directives = [
                f"1. Salida Lavolpiana con Pivote: El volante de contención desciende entre centrales con {cap_name} generando superioridad 3v2 en salida.",
                f"2. Cebo en banda: Atraer su tridente ofensivo hacia la línea de cal y conectar de primer toque al rebote con #{pm_num}.",
                f"3. Regla de los 8 segundos: Al romper líneas de presión, encontrar el diagonal vertical hacia {st_name} en menos de 8 segundos.",
            ]
        elif scenario == "counter":
            headline = f"Ralf Rangnick: Gegenpressing de 6 Segundos y Control de Transiciones ({country})"
            directives = [
                f"1. Acoso Inmediato de 6 Segundos: Tras pérdida, los 3 jugadores más cercanos asfixian al portador antes de que levante la cabeza.",
                f"2. Bloquear carriles de escape: {vc_name} salta agresivo para cortar la descarga atrás mientras la línea defensiva achica hacia adelante.",
                f"3. Ataque vertical directo: Al recuperar el balón, conectar en carrera con #{pm_num} o {st_name} en menos de 10 segundos.",
            ]
        else:
            headline = f"Ralf Rangnick: Masterclass Táctica para {country} ({formation} vs {shape_display})"
            directives = [
                f"1. Superioridad posicional sincronizada: Mantener rombos de pase con {cap_name} y {vc_name} para progresión vertical limpia.",
                f"2. Dominio central en Half-Spaces: #{pm_num} ({pm_name}) filtra balones cortantes que quiebran la estructura rival.",
                f"3. Detonantes de presión activa: Presionar intensamente sobre controles defectuosos; finalizar transiciones en menos de 10s.",
            ]
        return headline, directives

    # French / Français
    if any(k in lang for k in ["french", "français", "francais"]):
        if scenario == "low_block":
            headline = f"Ralf Rangnick: Percer le Bloc Bas 5-4-1 ({country} Tactical Blueprint)"
            directives = [
                f"1. Fixer les pistons adverses: Projeter les latéraux haut pendant que {cap_name} ancre le Rest-Defense pivot pour étirer leur ligne de 5.",
                f"2. Infiltration Half-Space en Zone 14: Positionner #{pm_num} ({pm_name}) dans l'intervalle entre leur ligne médiane et les axiaux.",
                f"3. Renversement rapide (<4s): Changer le jeu d'un flanc à l'autre en moins de 4 secondes pour isoler l'ailier opposé en 1v1.",
            ]
        elif scenario == "press":
            headline = f"Ralf Rangnick: Neutraliser le Pressing Haut via le Troisième Homme ({country})"
            directives = [
                f"1. Décrochage de la sentinelle: Le milieu défensif s'insère entre les centraux avec {cap_name} pour créer un 3v2 à la relance.",
                f"2. Piège le long de la ligne: Attirer leur bloc offensif vers la touche puis jouer en remise instantanée vers #{pm_num}.",
                f"3. Règle des 8 secondes: Dès le franchissement de la première ligne, alerter {st_name} dans la profondeur en moins de 8s.",
            ]
        elif scenario == "counter":
            headline = f"Ralf Rangnick: Gegenpressing de 6 Secondes & Transition Éclair ({country})"
            directives = [
                f"1. Harcèlement immédiat (6s): À la perte de balle, les 3 joueurs les plus proches étouffent le porteur avant qu'il n'oriente son jeu.",
                f"2. Couper les passes en retrait: {vc_name} monte avec autorité pour verrouiller l'échappatoire pendant que le bloc compresse le terrain.",
                f"3. Projection verticale directe: Dès la récupération, servir la course de #{pm_num} ou {st_name} en moins de 10 secondes.",
            ]
        else:
            headline = f"Ralf Rangnick: Masterclass Tactique pour {country} ({formation} vs {shape_display})"
            directives = [
                f"1. Supériorité positionnelle synchronisée: Structurer des losanges de passes avec {cap_name} et {vc_name} pour progresser proprement.",
                f"2. Domination centrale Half-Space: #{pm_num} ({pm_name}) perfore les lignes adverses par des passes verticales tranchantes.",
                f"3. Déclencheurs de contre-pressing: Presser férocement sur mauvaise prise de balle; convertir en tir en moins de 10s.",
            ]
        return headline, directives

    # Hindi / हिन्दी
    if any(k in lang for k in ["hindi", "हिन्दी"]):
        if scenario == "low_block":
            headline = f"Ralf Rangnick: 5-4-1 लो ब्लॉक को भेदना ({country} Tactical Blueprint)"
            directives = [
                f"1. दोनों विंग-बैक्स को पिन करें: फुल-बैक्स को आक्रामक रूप से आगे बढ़ाएं जबकि {cap_name} रेस्ट-डिफेंस पिवट को संभाले ताकि उनकी 5-खिलाड़ियों की रक्षापंक्ति चौड़ी हो जाए।",
                f"2. ज़ोन 14 हाफ-स्पेस घुसपैठ: #{pm_num} ({pm_name}) को उनके मिडफील्ड और सेंटर-बैक्स के बीच खाली पॉकेट में तैनात करें।",
                f"3. 4 सेकंड से कम में स्विच: गेंद को 4 सेकंड के अंदर दो चैनलों में फैलाएं ताकि दूर खड़े विंगर को 1v1 स्थिति मिल सके।",
            ]
        elif scenario == "press":
            headline = f"Ralf Rangnick: थर्ड-मैन ट्रायंगल्स से हाई प्रेस को निष्क्रिय करना ({country})"
            directives = [
                f"1. ड्रॉपिंग पिवट ओवरलोड: डिफेंसिव मिडफील्डर {cap_name} के साथ सेंटर-बैक्स के बीच आकर 3v2 बिल्ड-अप श्रेष्ठता बनाए।",
                f"2. टचलाइन ट्रैप: प्रतिद्वंद्वी के फ्रंट-थ्री को किनारे खींचें, फिर पहली फुर्सत में #{pm_num} को तेज बाउंस पास दें।",
                f"3. 8-सेकंड का नियम: प्रेस लाइन टूटते ही 8 सेकंड के भीतर {st_name} की दिशा में फॉरवर्ड पास खेलें।",
            ]
        elif scenario == "counter":
            headline = f"Ralf Rangnick: 6-सेकंड का Gegenpressing और काउंटर-रोकथाम ({country})"
            directives = [
                f"1. त्वरित 6-सेकंड स्वार्म: गेंद खोते ही सबसे करीबी 3 खिलाड़ी बॉल कैरियर पर टूट पड़ें, इससे पहले कि वह मुड़ सके।",
                f"2. बैकवर्ड पास लेन काटें: {vc_name} आक्रामक रूप से आगे बढ़कर उनके बैक-पास विकल्प को ब्लॉक करे।",
                f"3. डायरेक्ट वर्टिकल स्ट्राइक: टर्नओवर होते ही 10 सेकंड के भीतर #{pm_num} या {st_name} को रन में गेंद दें।",
            ]
        else:
            headline = f"Ralf Rangnick: {country} के लिए सामरिक मास्टरक्लास ({formation} vs {shape_display})"
            directives = [
                f"1. संतुलित पोजीशनल श्रेष्ठता: {cap_name} और {vc_name} के साथ सटीक 3-खिलाड़ी पासिंग डायमंड बनाए रखें।",
                f"2. सेंट्रल हाफ-स्पेस नियंत्रण: #{pm_num} ({pm_name}) को लाइन-ब्रेकिंग पासिंग के साथ ज़ोन 14 पर हावी होने का निर्देश दें।",
                f"3. आक्रामक काउंटर-प्रेस ट्रिगर्स: खराब पहले टच पर तेजी से प्रेस करें और गेंद जीतकर 10 सेकंड में गोल का खतरा बनाएं।",
            ]
        return headline, directives

    # Portuguese / Português
    if any(k in lang for k in ["portuguese", "português", "portugues"]):
        if scenario == "low_block":
            headline = f"Ralf Rangnick: Rompendo o Bloco Baixo 5-4-1 ({country} Tactical Blueprint)"
            directives = [
                f"1. Fixar alas adversários: Avançar laterais em profundidade enquanto {cap_name} ancora o Rest-Defense pivot para alargar a linha defensiva de cinco.",
                f"2. Infiltração no Half-Space da Zona 14: Posicionar #{pm_num} ({pm_name}) no espaço entrelinhas entre o meio-campo e zagueiros centrais.",
                f"3. Inversão rápida (<4s): Circular a bola entre dois corredores em menos de 4 segundos para isolar o ponta oposto em 1v1.",
            ]
        elif scenario == "press":
            headline = f"Ralf Rangnick: Superando Pressão Alta com Triângulos de Terceiro Homem ({country})"
            directives = [
                f"1. Saída de três com volante: Primeiro volante afunda entre zagueiros junto com {cap_name} gerando superioridade 3v2 na construção.",
                f"2. Armadilha na linha lateral: Atrair os atacantes rivais para o corredor lateral e soltar o passe rápido de primeira para #{pm_num}.",
                f"3. Regra dos 8 segundos: Quebrada a primeira linha, acelerar com passe diagonal vertical para {st_name} em menos de 8 segundos.",
            ]
        elif scenario == "counter":
            headline = f"Ralf Rangnick: Gegenpressing de 6 Segundos & Transição Rápida ({country})"
            directives = [
                f"1. Pressão Imediata de 6 Segundos: Ao perder a bola, os 3 homens mais próximos sufocam o portador antes de qualquer giro frontal.",
                f"2. Bloquear linhas de recuo: {vc_name} sobe agressivamente para estrangular o passe de segurança enquanto o bloco sobe junto.",
                f"3. Ataque vertical objetivo: Na recuperação da bola, acionar imediatamente a corrida de #{pm_num} ou {st_name} em menos de 10s.",
            ]
        else:
            headline = f"Ralf Rangnick: Aula Tática para {country} ({formation} vs {shape_display})"
            directives = [
                f"1. Superioridade posicional sincronizada: Estruturar losangos de passe com {cap_name} e {vc_name} para progressão contínua.",
                f"2. Domínio no Half-Space central: Instruir #{pm_num} ({pm_name}) a executar passes verticais que rompam linhas.",
                f"3. Gatilhos de contra-pressão: Pressionar com vigor no controle imperfeito rival; transformar roubadas em finalizações em 10s.",
            ]
        return headline, directives

    # Italian / Italiano
    if any(k in lang for k in ["italian", "italiano"]):
        if scenario == "low_block":
            headline = f"Ralf Rangnick: Scardinare il Blocco Basso 5-4-1 ({country} Tactical Blueprint)"
            directives = [
                f"1. Fissare i quinti avversari: Alzare i terzini mentre {cap_name} ancora il Rest-Defense pivot per allargare la linea a cinque rivale.",
                f"2. Infiltrazione Half-Space in Zona 14: Posizionare #{pm_num} ({pm_name}) nella tasca tra centrocampo e centrali difensivi.",
                f"3. Cambio di gioco rapido (<4s): Muovere la sfera su due canali in meno di 4 secondi per isolare l'esterno debole in 1v1.",
            ]
        elif scenario == "press":
            headline = f"Ralf Rangnick: Neutralizzare il Pressing Alto col Terzo Uomo ({country})"
            directives = [
                f"1. Costruzione a 3 con vertice basso: Il mediano scende tra i centrali con {cap_name} per garantire superiorità 3v2 in uscita.",
                f"2. Esca sulla linea laterale: Attirare il pressing rivale sull'out laterale e scaricare di prima intenzione su #{pm_num}.",
                f"3. Regola degli 8 secondi: Superata la linea avversaria, verticalizzare in diagonale verso {st_name} entro 8 secondi.",
            ]
        elif scenario == "counter":
            headline = f"Ralf Rangnick: Gegenpressing di 6 Secondi & Prevenzione Transizioni ({country})"
            directives = [
                f"1. Pressione Immediata 6s: Persa palla, i 3 giocatori più vicini aggrediscono il portatore prima che possa orientarsi frontalmente.",
                f"2. Schermare lo scarico arretrato: {vc_name} accorcia con decisione per negare il reset all'indietro mentre la linea sale.",
                f"3. Attacco verticale diretto: Al momento del recupero, verticalizzare subito sulla corsa di #{pm_num} o {st_name} sotto i 10 secondi.",
            ]
        else:
            headline = f"Ralf Rangnick: Masterclass Tattica per {country} ({formation} vs {shape_display})"
            directives = [
                f"1. Superiorità posizionale continua: Mantenere rombi di passaggio con {cap_name} e {vc_name} per una risalita fluida del pallone.",
                f"2. Dominio centrale nei corridoi: #{pm_num} ({pm_name}) imbuca palloni filtranti a rompere le linee difensive.",
                f"3. Trigger di contro-pressing: Aggredire con ferocia sui controlli errati; finalizzare le transizioni positive entro 10s.",
            ]
        return headline, directives

    # Dutch / Nederlands
    if any(k in lang for k in ["dutch", "nederlands"]):
        if scenario == "low_block":
            headline = f"Ralf Rangnick: Het 5-4-1 Lage Blok Doorbreken ({country} Tactical Blueprint)"
            directives = [
                f"1. Beide wingbacks binden: Vleugelverdedigers hoog opstomen terwijl {cap_name} de Rest-Defense bewaakt om de vijfmanslinie breed te trekken.",
                f"2. Zone 14 Half-Space infiltratie: Positioneer #{pm_num} ({pm_name}) in de tussenruimte tussen middenveld en centrale verdedigers.",
                f"3. Snelle veldverplaatsing (<4s): Circuleer de bal binnen 4 seconden over twee zones om de verre buitenspeler 1v1 te isoleren.",
            ]
        else:
            headline = f"Ralf Rangnick: Gegenpressing & Positiespel voor {country} ({formation} vs {shape_display})"
            directives = [
                f"1. Directe 6-seconden druk: Bij balverlies jagen de 3 dichtstbijzijnde spelers onmiddellijk op de balveroveraar.",
                f"2. Derde man combinaties: Gebruik #{pm_num} ({pm_name}) om diagonale passinglijnen achter de linies te forceren.",
                f"3. Snelle omschakeling: Schakel binnen 8-10 seconden om naar {st_name} voor direct doelgevaar.",
            ]
        return headline, directives

    # Japanese / 日本語
    if any(k in lang for k in ["japanese", "日本語", "japan"]):
        if scenario == "low_block":
            headline = f"ラルフ・ラングニック: 5-4-1 ローブロック攻略指針 ({country} Tactical Blueprint)"
            directives = [
                f"1. 両ウイングバックのピン留め: フルバックを高い位置へ押し上げ、{cap_name} が Rest-Defense ピボットを固定して相手5バックを横に広げる。",
                f"2. Zone 14 ハーフスペース侵入: #{pm_num} ({pm_name}) を相手MFとCBの間のポケットに位置取らせる。",
                f"3. 4秒以内の高速サイドチェンジ: 4秒未満で2レーン横断の展開を行い、逆サイドのウインガーを1v1で孤立させる。",
            ]
        else:
            headline = f"ラルフ・ラングニック: {country} 向けゲーゲンプレス戦術指針 ({formation} vs {shape_display})"
            directives = [
                f"1. 即時6秒ゲーゲンプレス: ボールロストの瞬間、最も近い3人が相手ホルダーに襲いかかり前を向かせない。",
                f"2. サードマンとハーフスペース支配: #{pm_num} ({pm_name}) を起点に縦方向のラインブレイクパスを通す。",
                f"3. 10秒以内の縦突破フィニッシュ: ボール奪取後10秒以内に {st_name} のスプリントへスルーパスを通す。",
            ]
        return headline, directives

    # Korean / 한국어
    if any(k in lang for k in ["korean", "한국어", "korea"]):
        if scenario == "low_block":
            headline = f"랄프 랑닉: 5-4-1 로우 블록 파훼 전술 ({country} Tactical Blueprint)"
            directives = [
                f"1. 상대 윙백 핀 고정: 풀백을 높게 전진시키고 {cap_name} 가 Rest-Defense 피벗을 맡아 상대 5백을 좌우로 넓게 벌린다.",
                f"2. Zone 14 하프스페이스 침투: #{pm_num} ({pm_name}) 를 상대 미드필더와 중앙 수비 사이 포켓에 배치한다.",
                f"3. 4초 이내 빠른 사이드 전환: 4초 이내에 볼을 2개 레인 너머로 전환하여 반대쪽 윙어의 1v1 우위를 만든다.",
            ]
        else:
            headline = f"랄프 랑닉: {country} 맞춤형 게겐프레싱 및 전술 브리핑 ({formation} vs {shape_display})"
            directives = [
                f"1. 즉각적인 6초 게겐프레싱: 소유권 상실 즉시 가장 가까운 3명이 상대 볼 홀더를 둘러싸 압박한다.",
                f"2. 서드맨 하프스페이스 지배: #{pm_num} ({pm_name}) 을 활용해 수비 라인을 가르는 대각선 전진 패스를 연결한다.",
                f"3. 10초 이내 빠른 종적 타격: 턴오버 발생 직후 10초 안에 {st_name} 의 침투 경로로 직접 연결한다.",
            ]
        return headline, directives

    # Chinese / 中文 (Mandarin / Cantonese)
    if any(k in lang for k in ["chinese", "mandarin", "cantonese", "中文"]):
        if scenario == "low_block":
            headline = f"朗尼克：破解 5-4-1 低位防守 ({country} 战术蓝图)"
            directives = [
                f"1. 压制双翼卫：边后卫大幅压上拉开宽度，{cap_name} 坐镇 Rest-Defense 轴心，扯开对手五后卫防线。",
                f"2. Zone 14 半空间渗透：将 #{pm_num} ({pm_name}) 部署在中场防线与中卫之间的肋部空档。",
                f"3. 4秒内快速大范围转移：4秒内通过两次垂直通道传递，为远端边锋创造 1v1 突破契机。",
            ]
        else:
            headline = f"朗尼克：{country} 逼抢与位置战术大师课 ({formation} vs {shape_display})"
            directives = [
                f"1. 立即触发6秒反抢：丢失球权瞬间，邻近3人必须在对方转身前实施高速合围压迫。",
                f"2. 肋部半空间主导：指示 #{pm_num} ({pm_name}) 送出穿透对方防守层次的纵向破线直传。",
                f"3. 10秒内纵向直击球门：赢回球权后10秒内迅速打到 {st_name} 冲刺路线上形成射门机会。",
            ]
        return headline, directives

    # Arabic / العربية
    if any(k in lang for k in ["arabic", "العربية"]):
        headline = f"رالف رانجنيك: التوجيه التكتيكي ومبادئ الضغط العالي ({country} - {language})"
        directives = [
            f"1. تثبيت الأظهرة وتوسيع الملعب: صعود الأظهرة مع تأمين {cap_name} لعمق Rest-Defense لتمزيق التكتل الدفاعي.",
            f"2. اختراق Zone 14 في Half-Space: تمركز #{pm_num} ({pm_name}) بين خطوط الوسط والدفاع للمناورة والتمرير البيني.",
            f"3. ضغط فوري 6 ثوانٍ وتحول رأسي: استرجاع الكرة والانطلاق المباشر نحو {st_name} في أقل من 10 ثوانٍ.",
        ]
        return headline, directives

    # Russian / Русский
    if any(k in lang for k in ["russian", "русский"]):
        headline = f"Ральф Рангник: Тактический план и Гегенпрессинг ({country} - {language})"
        directives = [
            f"1. Связывание крайних защитников: Высокий подъем флангов, пока {cap_name} держит Rest-Defense для растягивания блока 5-4-1.",
            f"2. Инфильтрация в полупространство Zone 14: Позиция #{pm_num} ({pm_name}) в кармане между линиями полузащиты и ЦЗ.",
            f"3. Немедленный 6-секундный контрпрессинг: Тройка ближайших игроков душит соперника и направляет пас на {st_name} до 10 секунд.",
        ]
        return headline, directives

    # Turkish / Türkçe
    if any(k in lang for k in ["turkish", "türkçe", "turkce"]):
        headline = f"Ralf Rangnick: Taktiksel Ustalık ve Şok Pres ({country} - {language})"
        directives = [
            f"1. Kanat Beklerini Kilitleme: Bekleri derine iterken {cap_name} ile Rest-Defense emniyetini alıp 5'li bloğu genişletin.",
            f"2. Zone 14 Half-Space Sızması: #{pm_num} ({pm_name}) rakip orta saha ile stoperler arasındaki cebe yerleşsin.",
            f"3. 6 Saniyelik Gegenpressing: Top kaybında derhal 3 kişiyle şok pres uygulayıp topu 10 saniye içinde {st_name} ile buluşturun.",
        ]
        return headline, directives

    # Default / English & Multilingual Template for other languages in the 55+ catalog
    prefix = f"Ralf Rangnick [{language} Directives]" if lang not in ["english", "en"] else "Ralf Rangnick"
    if scenario == "low_block":
        headline = f"{prefix}: Breaching the 5-4-1 Low Block ({country} Tactical Blueprint)"
        directives = [
            f"1. Pin Both Wingbacks: Advance fullbacks high while {cap_name} anchors the rest-defense pivot to stretch their defensive five wide.",
            f"2. Zone 14 Half-Space Infiltration: Position #{pm_num} ({pm_name}) inside the vacated pocket between their midfield bank and central CBs.",
            f"3. Rapid Sub-4s Switch: Move the ball across two zones in under 4 seconds to isolate our far-side winger 1v1 before their block can slide.",
        ]
    elif scenario == "press":
        headline = f"{prefix}: Neutralizing High Press with Third-Man Triangles ({country} Setup)"
        directives = [
            f"1. Dropping Pivot Overload: Have our holding midfielder step between the CBs with {cap_name} to generate a 3v2 build-up superiority.",
            f"2. Bait the Touchline Trap: Entice their front three toward the sideline, then hit the crisp first-touch bounce pass into #{pm_num}.",
            f"3. 8-Second Rule: When possession is contested, find the forward diagonal into {st_name} within 8 seconds of line-breakage.",
        ]
    elif scenario == "counter":
        headline = f"{prefix}: 6-Second Gegenpressing & Counter-Prevention ({country} System)"
        directives = [
            f"1. Immediate 6-Second Swarm: Upon losing possession, the closest 3 players must hound the ball carrier before he turns head-up.",
            f"2. Cut Backwards Exit Lanes: {vc_name} steps up aggressively to choke off their reset outlet while the rest-defense line squeezes.",
            f"3. Direct Vertical Strike: The instant the turnover occurs, play directly into the stride of #{pm_num} or {st_name} in under 10 seconds.",
        ]
    else:
        headline = f"{prefix}: Tactical Masterclass for {country} ({formation} vs {shape_display})"
        directives = [
            f"1. Synchronized Positional Superiority: Maintain strict 3-man passing diamonds with {cap_name} and {vc_name} to ensure constant ball progression.",
            f"2. Relentless Central Domination: Instruct #{pm_num} ({pm_name}) to execute diagonal line-breaking balls into half-spaces.",
            f"3. Aggressive Counter-Press Triggers: Press vigorously on poor first touches or backward passes; convert turnovers into goal threats within 10s.",
        ]
    return headline, directives


@router.post("/teams/{team_id}/simulate/coach", dependencies=[Depends(enforce_simulate_rate_limit)])
@router.post("/simulate/coach", dependencies=[Depends(enforce_simulate_rate_limit)])
@router.post("/teams/{team_id}/simulate/rangnick", dependencies=[Depends(enforce_simulate_rate_limit)])
@router.post("/simulate/rangnick", dependencies=[Depends(enforce_simulate_rate_limit)])
def ask_tactical_coach(
    payload: CoachAdvisorRequest,
    request: Request,
    team_id: Optional[str] = None,
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
    authorization: Optional[str] = Header(None),
    x_session_token: Optional[str] = Header(None),
    meshmat_session: Optional[str] = Cookie(None),
) -> Dict[str, Any]:
    """Tactical Coach AI Advisor (AI Coach, Brian Clough, Pep Guardiola, José Mourinho, Ralf Rangnick).

    - Validates query length (1..300 trimmed chars) before quota or LLM.
    - Fails closed (503) when LLM key is missing or quota DB is unavailable.
    - Enforces per-IP (5/day) and global daily quota transactionally before calling LLM.
    """
    trimmed_query = (payload.query or "").strip()
    if not trimmed_query or len(trimmed_query) > 300:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Query must be between 1 and 300 characters.",
        )

    client_ip = get_client_ip(request)

    if not hasattr(access_service, "store"):
        access_service = get_access_service()
    if not hasattr(relate_client, "execute"):
        relate_client = get_relate_client()

    if not _has_coach_llm_key(access_service):
        return JSONResponse(status_code=503, content={"detail": "coach_unavailable"})

    # 1. Enforce Daily Quota transactionally before any LLM call
    try:
        remaining_queries, daily_limit = _check_daily_coach_quota(client_ip, access_service)
    except CoachQuotaExceeded as exc:
        if exc.detail == "coach_busy":
            return JSONResponse(status_code=429, content={"detail": "coach_busy"})
        return JSONResponse(
            status_code=429,
            content={"detail": "daily_limit_reached", "remaining": 0, "limit": exc.limit},
        )
    except CoachQuotaUnavailable:
        return JSONResponse(status_code=503, content={"detail": "coach_unavailable"})

    scoped_team_id = _resolve_team_id(
        team_id, access_service, authorization, x_session_token, meshmat_session
    )

    try:
        squad_data = _get_squad_response(scoped_team_id, access_service, relate_client)
        roster = squad_data.get("roster") or []
        formation = squad_data.get("formation") or payload.formation or "4-3-3"
    except Exception:
        roster = []
        formation = payload.formation or "4-3-3"

    captain = next((p for p in roster if p.get("leadershipRole") == "captain"), None)
    vice_captain = next((p for p in roster if p.get("leadershipRole") == "vice_captain"), None)
    playmaker = next((p for p in roster if p.get("significantFactor") == "Playmaker" or "CM" in str(p.get("position", "")).upper()), None)
    striker = next((p for p in roster if "ST" in str(p.get("position", "")).upper() or p.get("significantFactor") == "Clinical Finisher"), None)

    cap_name = captain.get("name", "Jaap Stam") if captain else "Jaap Stam"
    vc_name = vice_captain.get("name", "Thiago Silva") if vice_captain else "Thiago Silva"
    pm_name = playmaker.get("name", "Ji-Sung Park") if playmaker else "Ji-Sung Park"
    pm_num = playmaker.get("number", 7) if playmaker else 7
    st_name = striker.get("name", "Edinson Cavani") if striker else "Edinson Cavani"

    requested_coach = (payload.coach or "").strip()
    coach_name = requested_coach if requested_coach in MANAGER_PERSONAS else "AI Coach"
    manager_meta = MANAGER_PERSONAS[coach_name]

    country = (payload.country or "England").strip()
    language = (payload.language or "English").strip()
    opp_shape = (payload.opponentShape or "5_4_1").replace("-", "_")
    playstyle = payload.playstyle or "possession"
    query_lower = trimmed_query.lower()

    # Determine optimal tactical scenario
    if "low block" in query_lower or "park" in query_lower or opp_shape == "5_4_1":
        scenario = "low_block"
        target_shape = "5_4_1"
        target_playstyle = "possession"
        recommended_holder = pm_name
    elif "press" in query_lower or opp_shape == "4_3_3":
        scenario = "press"
        target_shape = "4_3_3"
        target_playstyle = "tiki_taka"
        recommended_holder = pm_name
    elif "counter" in query_lower or "transition" in query_lower:
        scenario = "counter"
        target_shape = "4_4_2"
        target_playstyle = "gegenpressing"
        recommended_holder = pm_name
    else:
        scenario = "masterclass"
        target_shape = opp_shape
        target_playstyle = playstyle
        recommended_holder = pm_name

    # Call LLM now that quota has been verified and consumed
    llm_result = _call_groq_coach_llm(
        manager_name=coach_name,
        query=trimmed_query,
        language=language,
        country=country,
        formation=formation,
        opponent_shape=target_shape,
        cap_name=cap_name,
        vc_name=vc_name,
        pm_name=pm_name,
        st_name=st_name,
        position=payload.position,
        faq_group=payload.faqGroup,
    )
    extraction_mode = "llm_groq" if llm_result else "deterministic"

    if llm_result:
        headline, directives = llm_result
    else:
        # Fallback to authentic deterministic directives tailored to Manager style
        headline, directives = _build_multilingual_directives(
            scenario=scenario,
            language=language,
            country=country,
            formation=formation,
            target_shape=target_shape,
            cap_name=cap_name,
            vc_name=vc_name,
            pm_name=pm_name,
            pm_num=pm_num,
            st_name=st_name,
        )
        if coach_name != "Ralf Rangnick":
            headline = f"{coach_name}: {headline.split(':')[-1].strip()}"
            if coach_name == "Brian Clough":
                directives = [
                    f"1. Decisive Simplicity: Pass the ball to the green shirts, dominate your 1v1 duel with {cap_name}, and stop over-complicating build-up.",
                    f"2. Hit #{pm_num} Early: Give {pm_name} the ball early into space before their block settles; direct purposeful football wins matches.",
                    f"3. Run for {st_name}: When the cross or through-ball comes in, make the direct committed run into the 6-yard box and put it in the net.",
                ]
            elif coach_name == "Pep Guardiola":
                directives = [
                    f"1. 15-Pass Rhythm: Establish positional dominance and 3-man triangles with {cap_name} and {vc_name} to freeze their pressing line.",
                    f"2. Half-Space Overload: Move #{pm_num} ({pm_name}) into the left half-space pocket between their lines to create numerical superiority.",
                    f"3. Third-Man Release: Use the decoy run to draw their center-back, freeing {st_name} for the clean angled finish inside the box.",
                ]
            elif coach_name == "José Mourinho":
                directives = [
                    f"1. Compact Defensive Shield: Form a rigid mid-block anchored by {cap_name}; concede zero space between the lines.",
                    f"2. The Central Trap: Allow them possession in harmless areas, then snap the trap when they pass into #{pm_num}'s zone.",
                    f"3. Ruthless Vertical Break: The split second we win the ball, release {st_name} on the counter in under 6 seconds.",
                ]

    full_response = "\n\n".join(directives)

    return {
        "status": "ok",
        "ai_generated": True,
        "coach": coach_name,
        "title": manager_meta["title"],
        "avatarUrl": manager_meta["avatar"],
        "headline": headline,
        "directives": directives,
        "fullResponse": full_response,
        "language": language,
        "clientIp": client_ip,
        "quota": {
            "remaining": remaining_queries,
            "dailyLimit": daily_limit,
            "mode": extraction_mode,
        },
        "tacticalParameters": {
            "playstyle": target_playstyle,
            "opponentShape": target_shape,
            "recommendedBallHolder": recommended_holder,
            "ballHolderNumber": pm_num,
        },
        "context": {
            "country": country,
            "language": language,
            "formation": formation,
            "captain": cap_name,
            "viceCaptain": vc_name,
            "opponentShape": target_shape,
        }
    }


ask_coach_rangnick = ask_tactical_coach


@router.get("/teams/{team_id}/simulate/ml-models")
@router.get("/simulate/ml-models")
def get_ml_models_info(response: Response, team_id: Optional[str] = "team_demo") -> Dict[str, Any]:
    """Returns architecture, weights metadata, and calibration status of self-fitting ML models."""
    response.headers["Cache-Control"] = "public, max-age=3600, stale-while-revalidate=86400"
    trainer = get_ml_trainer()
    return {
        "status": "ok",
        "models": trainer.get_status(),
        "formationsSupported": [f["formation"] for f in FORMATION_ARCHETYPES],
        "individualActions": [
            {
                "id": a["id"],
                "name": a["name"],
                "category": a["category"],
                "microCue": a["microCue"],
                "baseCompletion": a["baseCompletion"],
                "baseXtGain": a["baseXtGain"],
            }
            for a in INDIVIDUAL_ACTIONS
        ],
    }


@router.post("/teams/{team_id}/simulate/calibrate", dependencies=[Depends(enforce_simulate_rate_limit)])
@router.post("/simulate/calibrate", dependencies=[Depends(enforce_simulate_rate_limit)])
def calibrate_ml_models(
    team_id: Optional[str] = None,
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
) -> Dict[str, Any]:
    """Fast model-fit and weight calibration routine with momentum updates."""
    require_team_match(session, team_id)
    if not session.is_demo and not access_service.can_edit_lineup(session.role):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only team leaders can trigger model calibration.",
        )
    trainer = get_ml_trainer()
    result = trainer.calibrate(epochs=15, learning_rate=0.01)
    return {
        "status": "ok",
        "calibration": result,
    }




