"""MeshMat Intelligence & Graph Explorer API Routes

Per BLUEPRINT.md Section 4B, 6, & 8:
- Multi-hop pattern detection from real Cypher traversals.
- Concrete evidence retrieval (reports, distinct players, symptoms).
- Graph Explorer 7-hop path with real Cypher query transparency.
"""

from typing import Any, Dict
from fastapi import APIRouter, Depends, HTTPException, status

from app.relate_client import RelateClient, get_relate_client
from app.routes.deps import get_current_session
from app.schema import InsufficientEvidenceResult, SessionData
from app.services import reasoning


router = APIRouter(prefix="/api/intelligence", tags=["intelligence"])


@router.get("/patterns")
def get_team_patterns(
    session: SessionData = Depends(get_current_session),
    relate_client: RelateClient = Depends(get_relate_client),
):
    """
    Executes deterministic multi-hop pattern detection for the session's team.
    Returns detected shared patterns or sub-threshold candidate analysis.
    """
    team_id = session.team_id
    results = reasoning.detect_team_patterns(team_id=team_id, client=relate_client)

    if isinstance(results, InsufficientEvidenceResult):
        return {
            "status": "insufficient_evidence",
            "message": results.message,
            "candidatePatterns": [c.model_dump() for c in results.candidate_patterns],
            "manualFlowAvailable": results.manual_flow_available,
            "cypherQuery": results.cypher_query,
        }

    return {
        "status": "ok",
        "patterns": [p.model_dump() for p in results],
        "totalDetected": len(results),
        "cypherQuery": results[0].cypher_query if results else None,
    }


@router.get("/patterns/{pattern_id}/evidence")
def get_pattern_evidence(
    pattern_id: str,
    session: SessionData = Depends(get_current_session),
    relate_client: RelateClient = Depends(get_relate_client),
):
    """
    Retrieves concrete evidence (supporting reports, player contributions, symptoms)
    for a specific pattern, exposing the underlying Cypher query for user inspection.
    """
    team_id = session.team_id
    evidence = reasoning.get_pattern_evidence(team_id=team_id, pattern_id=pattern_id, client=relate_client)

    return {
        "status": "ok",
        "patternId": evidence.pattern_id,
        "patternName": evidence.pattern_name,
        "distinctPlayers": evidence.distinct_players,
        "evidenceStrength": evidence.evidence_strength.value,
        "symptoms": evidence.symptoms,
        "reports": [r.model_dump() for r in evidence.reports],
        "cypherQuery": evidence.cypher_query,
    }


@router.get("/patterns/{pattern_id}/path")
def get_pattern_graph_path(
    pattern_id: str,
    session: SessionData = Depends(get_current_session),
    relate_client: RelateClient = Depends(get_relate_client),
):
    """
    Returns the complete 7-hop traversal path connecting:
    Player -> StruggleReport -> Symptom -> TeamPattern -> TacticalAdjustment -> TacticalPrinciple -> Drill.
    Provides node/edge metadata and the real Cypher query for the Graph Explorer drawer.
    """
    team_id = session.team_id
    graph_data = reasoning.get_pattern_full_path(team_id=team_id, pattern_id=pattern_id, client=relate_client)

    return {
        "status": "ok",
        "patternId": graph_data.pattern_id,
        "hops": [h.model_dump() for h in graph_data.hops],
        "nodesCount": graph_data.nodes_count,
        "edgesCount": graph_data.edges_count,
        "cypherQuery": graph_data.cypher_query,
    }
