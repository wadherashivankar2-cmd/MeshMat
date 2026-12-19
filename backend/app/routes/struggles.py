"""MeshMat Struggles & Report Submission API Routes

Per BLUEPRINT.md Section 4 & 4B:
- Fast struggle reporting flow: pick player, tap situation, tap symptom, optional comment, visibility toggle.
- Report visibility enforcement: Private (author only), Leaders (counted, names masked for non-leaders), Team (all).
- Real graph persistence: creates StruggleReport node and connects Player -> Report -> Symptom.
"""

import secrets
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field

from app import queries
from app.relate_client import RelateClient, get_relate_client
from app.routes.deps import get_access_service, get_current_session
from app.utils import get_client_ip
from app.schema import ReportVisibility, SessionData
from app.services.access import AccessService
from app.services.extractor import LLMExtractorService, get_extractor_service


router = APIRouter(prefix="/api/struggles", tags=["struggles"])


# --- Request Payloads ---

class ExtractSymptomsRequest(BaseModel):
    text: str = Field(min_length=1, max_length=1000)


class SubmitReportRequest(BaseModel):
    playerId: str
    symptomId: str
    situation: str = Field(min_length=2, max_length=100)
    comment: Optional[str] = Field(default="", max_length=500)
    visibility: ReportVisibility = Field(default=ReportVisibility.TEAM)


# --- Endpoints ---

@router.get("/taxonomy")
def get_symptoms_taxonomy(
    response: Response,
    relate_client: RelateClient = Depends(get_relate_client),
):
    """
    Returns tactical and physical taxonomy symptoms for the 30-second reporting flow.
    Grouped by category (Tactical, Positioning, Defensive, Attacking, Physical).
    """
    rows = relate_client.execute(queries.GET_ALL_SYMPTOMS)
    by_category: Dict[str, List[Dict[str, str]]] = {}

    for r in rows:
        cat = r.get("category", "Tactical")
        if cat not in by_category:
            by_category[cat] = []
        by_category[cat].append({
            "id": r["id"],
            "name": r["name"],
            "category": cat,
        })

    response.headers["Cache-Control"] = "public, max-age=3600, stale-while-revalidate=86400"
    return {
        "status": "ok",
        "categories": by_category,
        "symptoms": rows,
        "total": len(rows),
    }


@router.post("/extract")
def extract_symptoms_from_text(
    payload: ExtractSymptomsRequest,
    request: Request,
    session: SessionData = Depends(get_current_session),
    extractor: LLMExtractorService = Depends(get_extractor_service),
):
    """
    Extracts up to 3 tactical symptoms from free text struggle report.
    Uses multi-key Groq -> Gemini -> deterministic waterfall with SQLite caching & guardrails.
    Returns mode ('llm_groq', 'llm_gemini', 'cache', 'deterministic') in response metadata.
    """
    client_ip = get_client_ip(request)
    session_id = getattr(session, "token_hash", None) or session.team_id

    result = extractor.extract(
        text=payload.text,
        session_id=session_id,
        ip_address=client_ip,
    )
    return result


@router.get("")
def get_struggle_reports(
    session: SessionData = Depends(get_current_session),
    access_service: AccessService = Depends(get_access_service),
    relate_client: RelateClient = Depends(get_relate_client),
):
    """
    Retrieves struggle reports for the team with strict privacy filtering:
    - Private reports: returned only if authored by the current player / member.
    - Leaders reports: player name/number masked as 'Teammate' for non-leaders.
    - Team reports: visible in full.
    """
    team_id = session.team_id
    raw_reports = relate_client.execute(queries.GET_TEAM_REPORTS, {"teamId": team_id})

    # Apply strict privacy rules
    filtered_reports = access_service.filter_reports_for_session(raw_reports, session)

    return {
        "status": "ok",
        "teamId": team_id,
        "reports": filtered_reports,
        "count": len(filtered_reports),
    }


@router.post("")
def submit_struggle_report(
    payload: SubmitReportRequest,
    session: SessionData = Depends(get_current_session),
    relate_client: RelateClient = Depends(get_relate_client),
):
    """
    Submits a struggle report. Creates report node in Relate graph and connects:
    (Player)-[:SUBMITTED]->(StruggleReport)-[:MAPS_TO]->(Symptom)
    Enforces that the player belongs to the authenticated team.
    """
    team_id = session.team_id

    # 1. Verify player belongs to session's team
    player_rows = relate_client.execute(
        queries.GET_PLAYER_BY_ID,
        {"id": payload.playerId, "teamId": team_id}
    )
    if not player_rows:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Player not found in your team roster.",
        )

    # 2. Verify symptom exists
    symptom_rows = relate_client.execute(
        "MATCH (s:Symptom {id: $id}) RETURN s.name AS name, s.category AS category",
        {"id": payload.symptomId}
    )
    if not symptom_rows:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Symptom '{payload.symptomId}' not found in taxonomy.",
        )

    # 3. Create StruggleReport node and relationships
    report_id = f"rep_{secrets.token_hex(4)}"
    now = datetime.now(timezone.utc).isoformat()

    relate_client.execute(queries.MERGE_STRUGGLE_REPORT, {
        "id": report_id,
        "teamId": team_id,
        "situation": payload.situation,
        "comment": payload.comment or "",
        "visibility": payload.visibility.value,
        "createdAt": now,
        "isSpare": False,
    })

    relate_client.execute(queries.MERGE_PLAYER_SUBMITTED_REPORT, {
        "playerId": payload.playerId,
        "reportId": report_id,
    })

    relate_client.execute(queries.MERGE_REPORT_SYMPTOM_EDGE, {
        "reportId": report_id,
        "symptomId": payload.symptomId,
    })

    return {
        "status": "ok",
        "report": {
            "id": report_id,
            "teamId": team_id,
            "playerId": payload.playerId,
            "symptomId": payload.symptomId,
            "symptomName": symptom_rows[0]["name"],
            "situation": payload.situation,
            "comment": payload.comment or "",
            "visibility": payload.visibility.value,
            "createdAt": now,
        },
        "message": "Struggle report joined the intelligence graph.",
    }
