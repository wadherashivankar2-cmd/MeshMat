"""MeshMat Training Ground & Drills API Routes

Per BLUEPRINT.md Section 4 & Section 10:
- Drills come from the graph query and connect to patterns or principles, not a hardcoded list.
- Mini setup diagrams, coaching points, durations.
- Session timeline bar (warm-up, tactical progression, match application).
"""

from typing import Any, Dict, List
from fastapi import APIRouter, Depends

from app import queries
from app.relate_client import RelateClient, get_relate_client
from app.routes.deps import get_current_session
from app.schema import SessionData


router = APIRouter(prefix="/api/training", tags=["training"])


@router.get("/drills")
def get_training_drills(
    session: SessionData = Depends(get_current_session),
    relate_client: RelateClient = Depends(get_relate_client),
):
    """
    Retrieves training drills connected to the team's detected patterns and principles.
    Falls back to the full drill taxonomy if no patterns are currently active.
    """
    team_id = session.team_id
    pattern_drills = relate_client.execute(queries.GET_TEAM_DRILLS, {"teamId": team_id})

    if pattern_drills:
        drills = pattern_drills
        source = "graph_patterns"
    else:
        drills = relate_client.execute(queries.GET_ALL_DRILLS)
        source = "general_taxonomy"

    return {
        "status": "ok",
        "teamId": team_id,
        "source": source,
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
