"""MeshMat Training Ground & Drills API Routes

Per BLUEPRINT.md Section 4 & Section 10:
- Drills come from the graph query and connect to patterns or principles, not a hardcoded list.
- Mini setup diagrams, coaching points, durations.
- Session timeline bar (warm-up, tactical progression, match application).
"""

from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, Query

from app import queries
from app.formats import normalize_match_format
from app.relate_client import RelateClient, get_relate_client
from app.routes.deps import get_current_session
from app.schema import SessionData


router = APIRouter(prefix="/api/training", tags=["training"])


@router.get("/drills")
def get_training_drills(
    format: Optional[str] = Query(default=None, description="Optional MatchFormat filter: 5v5, 7v7, 9v9, 11v11"),
    session: SessionData = Depends(get_current_session),
    relate_client: RelateClient = Depends(get_relate_client),
):
    """
    Retrieves training drills connected to the team's detected patterns and principles.
    Falls back to the full drill taxonomy if no patterns are currently active.
    Supports optional ?format= filtering (5v5, 7v7, 9v9, 11v11).
    """
    team_id = session.team_id
    pattern_drills = relate_client.execute(queries.GET_TEAM_DRILLS, {"teamId": team_id})

    if pattern_drills:
        drills = pattern_drills
        source = "graph_patterns"
    else:
        drills = relate_client.execute(queries.GET_ALL_DRILLS)
        source = "general_taxonomy"

    if format:
        target_fmt = normalize_match_format(format)
        drills = [d for d in drills if target_fmt in (d.get("formats") or ["11v11"])]

    return {
        "status": "ok",
        "teamId": team_id,
        "source": source,
        "format": format,
        "drills": drills,
        "total": len(drills),
    }


@router.get("/session")
def get_training_session_plan(
    session: SessionData = Depends(get_current_session),
    relate_client: RelateClient = Depends(get_relate_client),
):
    """
    Synthesizes a structured 45-60 minute practice session timeline based on graph findings:
    1. Warm-up & Possession Rondo (10-15 min)
    2. Main Tactical Phase / Positional Game (20-25 min)
    3. Game Application / Small-Sided Conditioned Match (15-20 min)
    """
    team_id = session.team_id
    pattern_drills = relate_client.execute(queries.GET_TEAM_DRILLS, {"teamId": team_id})
    all_drills = relate_client.execute(queries.GET_ALL_DRILLS)

    available = pattern_drills if pattern_drills else all_drills

    # Select drills for stages
    warmup_drill = next(
        (d for d in available if "rondo" in d["title"].lower() or d.get("durationMinutes", 0) <= 15),
        available[0] if available else None
    )
    main_drill = next(
        (d for d in available if d != warmup_drill and d.get("durationMinutes", 0) >= 20),
        available[1] if len(available) > 1 else warmup_drill
    )
    application_drill = next(
        (d for d in available if d != warmup_drill and d != main_drill),
        available[-1] if available else None
    )

    timeline_items = []
    if warmup_drill:
        timeline_items.append({
            "stage": "Warm-up & Activation",
            "phase": "First Phase Rondo",
            "drill": warmup_drill,
            "durationMinutes": warmup_drill.get("durationMinutes", 15),
        })
    if main_drill:
        timeline_items.append({
            "stage": "Main Tactical Phase",
            "phase": "Positional Overload Progression",
            "drill": main_drill,
            "durationMinutes": main_drill.get("durationMinutes", 25),
        })
    if application_drill:
        timeline_items.append({
            "stage": "Match Conditioned Game",
            "phase": "Game Realistic Application",
            "drill": application_drill,
            "durationMinutes": application_drill.get("durationMinutes", 20),
        })

    total_duration = sum(item["durationMinutes"] for item in timeline_items)

    return {
        "status": "ok",
        "teamId": team_id,
        "totalMinutes": total_duration,
        "timeline": timeline_items,
    }


# --- Practice Sessions & Training Log System ---

from datetime import datetime, timezone
from pydantic import BaseModel, Field
from typing import Optional

class LogPracticeSessionRequest(BaseModel):
    title: str = Field(min_length=2, max_length=100)
    date: Optional[str] = None
    theme: str = Field(min_length=2, max_length=100)
    drillsCompleted: List[str] = Field(default_factory=list)
    whatWasEmphasized: List[str] = Field(default_factory=list)
    adherenceRating: int = Field(default=90, ge=1, le=100)
    intensityRating: str = Field(default="High • Match Intensity")
    coachReflectionNotes: str = Field(default="", max_length=1000)
    attendance: Optional[int] = Field(default=16)

class PlanPracticeSessionRequest(BaseModel):
    title: str = Field(min_length=2, max_length=100)
    targetDate: str = Field(min_length=2, max_length=50)
    theme: str = Field(min_length=2, max_length=100)
    struggleLink: Optional[str] = "Zone 14 Central Congestion & Slow Switch"
    opponentBlock: Optional[str] = "5-4-1 Low Block"
    keyEmphasisPoints: List[str] = Field(default_factory=list)
    durationMinutes: int = Field(default=60, ge=15, le=180)


# In-memory store per team with high-fidelity seed data
PRACTICE_SESSIONS_STORE: Dict[str, Dict[str, List[Dict[str, Any]]]] = {
    "team_demo": {
        "upcoming": [
            {
                "id": "session_plan_1",
                "title": "Low Block Penetration & Third-Man Timing",
                "targetDate": "Tomorrow, 17:30",
                "theme": "Overload Half-Spaces vs 5-4-1 Defensive Bank",
                "struggleLink": "Linked to Reported Symptom: Central Congestion & No Outlets",
                "opponentBlock": "5-4-1 Low Block",
                "keyEmphasisPoints": [
                    "Body orientation on half-turn to receive forward in Zone 14",
                    "6-second immediate counter-press triggers after turnover",
                    "Rapid weak-side switch tempo in under 4 seconds"
                ],
                "durationMinutes": 60,
                "status": "scheduled",
                "recommendedBallCarrier": "#8 Marcus Vance",
            },
            {
                "id": "session_plan_2",
                "title": "High-Press Escape & Inverted Pivot Exit",
                "targetDate": "Thursday, 18:00",
                "theme": "Baiting Front-3 Press into Deep Bounce Releases",
                "struggleLink": "Linked to Reported Symptom: Turnover Under High Press",
                "opponentBlock": "4-3-3 High Press",
                "keyEmphasisPoints": [
                    "Dropping #6 pivot between CBs to establish numerical 3v2 superiority",
                    "One-touch diagonal wall pass to bypass touchline traps",
                    "Striker blind-side sprint behind compressed opponent midfield"
                ],
                "durationMinutes": 75,
                "status": "scheduled",
                "recommendedBallCarrier": "#6 Amir Haddad",
            }
        ],
        "completed": [
            {
                "id": "session_log_101",
                "title": "Gegenpressing Transition & 8-Second Direct Strikes",
                "date": "Yesterday, 17:00",
                "theme": "Rest-Defense Compactness & Rapid Counter-Press",
                "drillsCompleted": [
                    "5v2 Gegenpressing Transition Rondo",
                    "Rest-Defense 3-2 Restructure Progression",
                    "Conditioned 8v8 Wave Game"
                ],
                "whatWasEmphasized": [
                    "6-second ball recovery rule across all pitch zones",
                    "Immediate forward vertical release into forward runner",
                    "Fullback positioning in half-space rest-defense balance"
                ],
                "adherenceRating": 94,
                "intensityRating": "High • Match Intensity (8.9/10)",
                "coachReflectionNotes": "Squad executed the 6-second counter-press with outstanding intensity. #8 and #6 formed crisp recovery angles; transition speed into the final third improved by 35%.",
                "attendance": 18,
            },
            {
                "id": "session_log_100",
                "title": "Wide Combinations & Crossing Angle Isolation",
                "date": "Nov 21, 2026",
                "theme": "Underlapping Fullback Runs & Far-Post Delivery",
                "drillsCompleted": [
                    "Third-Man Overlap & Underlap Pattern Drill",
                    "Cross & Box Arrival Finishing Circuit",
                    "Half-Pitch 9v8 Match Application"
                ],
                "whatWasEmphasized": [
                    "Cutback passes pulled into penalty spot instead of floated crosses",
                    "Weak-side winger timing arrival at far post",
                    "Holding defensive shape behind ball to prevent counter-thrust"
                ],
                "adherenceRating": 88,
                "intensityRating": "Moderate • Tactical Focus (7.5/10)",
                "coachReflectionNotes": "Clean progression out wide. Wingers isolated their markers effectively; finishing precision inside the 6-yard box was clinical.",
                "attendance": 17,
            }
        ]
    }
}


@router.get("/sessions")
def get_practice_sessions_and_logs(
    session: SessionData = Depends(get_current_session),
):
    """Retrieves structured upcoming practice sessions and completed practice logs."""
    team_id = session.team_id
    team_store = PRACTICE_SESSIONS_STORE.setdefault(team_id, {
        "upcoming": list(PRACTICE_SESSIONS_STORE["team_demo"]["upcoming"]),
        "completed": list(PRACTICE_SESSIONS_STORE["team_demo"]["completed"])
    })

    return {
        "status": "ok",
        "teamId": team_id,
        "upcoming": team_store.get("upcoming", []),
        "completed": team_store.get("completed", []),
        "totalUpcoming": len(team_store.get("upcoming", [])),
        "totalCompleted": len(team_store.get("completed", [])),
    }


@router.post("/sessions/log")
def log_practice_session(
    payload: LogPracticeSessionRequest,
    session: SessionData = Depends(get_current_session),
):
    """Creates a completed practice log entry with reflection notes and adherence."""
    team_id = session.team_id
    team_store = PRACTICE_SESSIONS_STORE.setdefault(team_id, {"upcoming": [], "completed": []})

    new_log = {
        "id": f"session_log_{int(datetime.now(timezone.utc).timestamp())}",
        "title": payload.title,
        "date": payload.date or "Today, Just Now",
        "theme": payload.theme,
        "drillsCompleted": payload.drillsCompleted or ["Tactical Pattern Walkthrough", "Match Realistic Conditioned Phase"],
        "whatWasEmphasized": payload.whatWasEmphasized or ["Positional spacing and body shape", "Transition recovery speed"],
        "adherenceRating": payload.adherenceRating,
        "intensityRating": payload.intensityRating,
        "coachReflectionNotes": payload.coachReflectionNotes or "Session completed according to tactical objectives.",
        "attendance": payload.attendance or 16,
    }

    team_store["completed"].insert(0, new_log)
    return {"status": "ok", "message": "Practice session logged successfully", "log": new_log}


@router.post("/sessions/plan")
def plan_practice_session(
    payload: PlanPracticeSessionRequest,
    session: SessionData = Depends(get_current_session),
):
    """Schedules a new upcoming practice session with key emphasis points."""
    team_id = session.team_id
    team_store = PRACTICE_SESSIONS_STORE.setdefault(team_id, {"upcoming": [], "completed": []})

    new_plan = {
        "id": f"session_plan_{int(datetime.now(timezone.utc).timestamp())}",
        "title": payload.title,
        "targetDate": payload.targetDate,
        "theme": payload.theme,
        "struggleLink": payload.struggleLink or "Linked to active squad struggle pattern",
        "opponentBlock": payload.opponentBlock or "4-4-2 Mid-Block",
        "keyEmphasisPoints": payload.keyEmphasisPoints or [
            "Body orientation on half-turn",
            "6-second counter-press triggers",
            "Weak-side switch tempo"
        ],
        "durationMinutes": payload.durationMinutes,
        "status": "scheduled",
    }

    team_store["upcoming"].append(new_plan)
    return {"status": "ok", "message": "Upcoming session scheduled", "plan": new_plan}


@router.post("/sessions/{session_id}/complete")
def complete_and_log_session(
    session_id: str,
    session: SessionData = Depends(get_current_session),
):
    """1-Click 'Mark Completed & Log' endpoint converting an upcoming session into a practice log."""
    team_id = session.team_id
    team_store = PRACTICE_SESSIONS_STORE.setdefault(team_id, {"upcoming": [], "completed": []})

    upcoming = team_store.get("upcoming", [])
    matching_idx = next((i for i, s in enumerate(upcoming) if s["id"] == session_id), -1)

    if matching_idx != -1:
        target = upcoming.pop(matching_idx)
    else:
        target = {
            "title": "Tactical Practice Session",
            "theme": "Positional Play & Gegenpressing",
            "keyEmphasisPoints": ["6-second counter-press triggers", "Weak-side switch tempo"],
        }

    completed_entry = {
        "id": f"session_log_{int(datetime.now(timezone.utc).timestamp())}",
        "title": target.get("title", "Tactical Session"),
        "date": "Today, Completed",
        "theme": target.get("theme", "Tactical Training Phase"),
        "drillsCompleted": [
            "Targeted Phase Progression Rondo",
            "Full-Squad Tactical Overload Conditioned Game"
        ],
        "whatWasEmphasized": target.get("keyEmphasisPoints", ["Body orientation on half-turn", "6-second counter-press triggers"]),
        "adherenceRating": 92,
        "intensityRating": "High • Match Intensity (8.8/10)",
        "coachReflectionNotes": f"Successfully completed planned session '{target.get('title')}'. Squad demonstrated sharp adherence to tactical emphasis points.",
        "attendance": 18,
    }

    team_store.setdefault("completed", []).insert(0, completed_entry)
    return {
        "status": "ok",
        "message": f"Session '{target.get('title')}' marked completed and archived in practice logs.",
        "log": completed_entry,
    }

