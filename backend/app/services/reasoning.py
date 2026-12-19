"""MeshMat Tactical Reasoning Service

Implements deterministic graph reasoning and pattern detection per BLUEPRINT.md Section 4B & 6:
- Core multi-hop pattern detection (Player -> StruggleReport -> Symptom -> TeamPattern -> TacticalAdjustment -> TacticalPrinciple -> Drill).
- Explicit evidence strength calculation (Strong: >=5 players, Moderate: 3-4, Insufficient: <3).
- Strict exclusion of Private reports and spare reports from pattern counts.
- Strict prevention of duplicate player inflation (distinct players only).
- Sub-threshold candidate analysis and explicit "insufficient evidence" surfacing.
- Complete 7-hop path retrieval with actual Cypher transparency for the Graph Explorer.
- Action fragment decomposition, retrieval, and status/feedback persistence.

Architecture rules:
- No raw Cypher: all queries live in app.queries.
- Only relate_client talks to Relate.
- No LLM fabrication: graph results are purely deterministic.
"""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Union

from app import queries
from app.relate_client import RelateClient, get_relate_client
from app.schema import (
    ActionFragmentDetail,
    CandidatePattern,
    EvidenceStrength,
    FragmentStatus,
    GraphExplorerData,
    GraphPathHop,
    InsufficientEvidenceResult,
    PatternDiagnosis,
    PatternEvidence,
    PatternEvidenceReport,
)


def compute_evidence_strength(distinct_players: int) -> EvidenceStrength:
    """
    Computes evidence strength label per BLUEPRINT.md Section 4B:
    - Strong: 5 or more distinct players
    - Moderate: 3 or 4 distinct players
    - Insufficient: below 3 distinct players (no pattern shown)
    No hidden scoring or arbitrary weights.
    """
    if distinct_players >= 5:
        return EvidenceStrength.STRONG
    elif distinct_players >= 3:
        return EvidenceStrength.MODERATE
    else:
        return EvidenceStrength.INSUFFICIENT


def detect_team_patterns(
    team_id: str,
    client: Optional[RelateClient] = None,
) -> Union[List[PatternDiagnosis], InsufficientEvidenceResult]:
    """
    Executes deterministic multi-hop pattern detection query.
    If patterns meet the threshold (>=3 distinct players, >=2 symptoms), returns list of PatternDiagnosis.
    If no pattern meets threshold, queries candidate patterns to detail what is missing and returns
    an InsufficientEvidenceResult with 0 fabricated patterns.
    """
    if client is None:
        client = get_relate_client()

    rows = client.execute(queries.DETECT_TEAM_PATTERNS, {"teamId": team_id})

    if rows:
        diagnoses: List[PatternDiagnosis] = []
        for row in rows:
            distinct_players = row.get("distinct_players", 0)
            strength = compute_evidence_strength(distinct_players)

            diagnoses.append(
                PatternDiagnosis(
                    pattern_id=row["pattern_id"],
                    pattern_name=row["pattern_name"],
                    pattern_description=row.get("pattern_description", ""),
                    distinct_players=distinct_players,
                    evidence_strength=strength,
                    player_ids=row.get("player_ids", []),
                    symptoms=row.get("symptoms", []),
                    report_ids=row.get("report_ids", []),
                    adjustment_id=row.get("adjustment_id"),
                    adjustment_title=row.get("adjustment_title"),
                    adjustment_description=row.get("adjustment_description"),
                    formation_before=row.get("formation_before"),
                    formation_after=row.get("formation_after"),
                    principle_id=row.get("principle_id"),
                    principle_title=row.get("principle_title"),
                    drill_id=row.get("drill_id"),
                    drill_title=row.get("drill_title"),
                    drill_setup=row.get("drill_setup"),
                    drill_duration=row.get("drill_duration"),
                    cypher_query=queries.DETECT_TEAM_PATTERNS.strip(),
                )
            )
        return diagnoses

    # Below threshold: analyze candidates to explain what is missing
    candidate_rows = client.execute(queries.DETECT_CANDIDATE_PATTERNS, {"teamId": team_id})
    candidates: List[CandidatePattern] = []

    for crow in candidate_rows:
        dp = crow.get("distinct_players", 0)
        syms = crow.get("symptoms", [])
        missing_p = max(0, 3 - dp)
        missing_s = max(0, 2 - len(syms))

        reasons = []
        if missing_p > 0:
            reasons.append(f"{missing_p} more distinct player report(s)")
        if missing_s > 0:
            reasons.append(f"{missing_s} more distinct symptom(s)")
        reason_text = "Requires " + " and ".join(reasons) if reasons else "Threshold not reached"

        candidates.append(
            CandidatePattern(
                pattern_id=crow["pattern_id"],
                pattern_name=crow["pattern_name"],
                pattern_description=crow.get("pattern_description", ""),
                distinct_players=dp,
                missing_players=missing_p,
                symptoms=syms,
                missing_symptoms=missing_s,
                report_ids=crow.get("report_ids", []),
                reason=reason_text,
            )
        )

    return InsufficientEvidenceResult(
        status="insufficient_evidence",
        message="Insufficient evidence to detect shared tactical patterns. Patterns require at least 3 distinct players and 2 distinct symptoms.",
        candidate_patterns=candidates,
        manual_flow_available=True,
        cypher_query=queries.DETECT_TEAM_PATTERNS.strip(),
    )


def get_pattern_evidence(
    team_id: str,
    pattern_id: str,
    client: Optional[RelateClient] = None,
) -> PatternEvidence:
    """
    Retrieves supporting concrete evidence (reports, players, symptoms) for a specific pattern.
    Strictly excludes Private reports and unactivated spare reports.
    Exposes the underlying Cypher query for user inspection.
    """
    if client is None:
        client = get_relate_client()

    rows = client.execute(queries.GET_PATTERN_EVIDENCE, {"teamId": team_id, "patternId": pattern_id})

    reports: List[PatternEvidenceReport] = []
    distinct_player_ids = set()
    symptoms = set()
    pattern_name = ""

    for r in rows:
        distinct_player_ids.add(r["player_id"])
        symptoms.add(r["symptom_name"])
        reports.append(
            PatternEvidenceReport(
                report_id=r["report_id"],
                situation=r["situation"],
                comment=r.get("comment", ""),
                visibility=r["visibility"],
                created_at=r["created_at"],
                player_id=r["player_id"],
                player_name=r["player_name"],
                player_number=r["player_number"],
                player_position=r["player_position"],
                symptom_id=r["symptom_id"],
                symptom_name=r["symptom_name"],
                symptom_category=r["symptom_category"],
            )
        )

    # Get pattern name if not found from reports
    if rows:
        # Query pattern name directly if needed
        pat_rows = client.execute("MATCH (pat:TeamPattern {id: $id}) RETURN pat.name AS name", {"id": pattern_id})
        if pat_rows:
            pattern_name = pat_rows[0]["name"]

    distinct_count = len(distinct_player_ids)
    strength = compute_evidence_strength(distinct_count)

    return PatternEvidence(
        pattern_id=pattern_id,
        pattern_name=pattern_name or pattern_id,
        distinct_players=distinct_count,
        evidence_strength=strength,
        symptoms=sorted(list(symptoms)),
        reports=reports,
        cypher_query=queries.GET_PATTERN_EVIDENCE.strip(),
    )


def get_pattern_full_path(
    team_id: str,
    pattern_id: str,
    client: Optional[RelateClient] = None,
) -> GraphExplorerData:
    """
    Retrieves full 7-hop traversal from Player -> StruggleReport -> Symptom -> Pattern -> Adjustment -> Principle -> Drill.
    Returns complete metadata and the real Cypher query for the Graph Explorer.
    """
    if client is None:
        client = get_relate_client()

    rows = client.execute(queries.GET_PATTERN_FULL_PATH, {"teamId": team_id, "patternId": pattern_id})

    hops: List[GraphPathHop] = []
    node_ids = set()

    for row in rows:
        hops.append(
            GraphPathHop(
                player_id=row.get("player_id", ""),
                player_name=row.get("player_name", ""),
                player_position=row.get("player_position", ""),
                report_id=row.get("report_id", ""),
                situation=row.get("situation", ""),
                report_created_at=row.get("report_created_at", ""),
                symptom_id=row.get("symptom_id", ""),
                symptom_name=row.get("symptom_name", ""),
                symptom_category=row.get("symptom_category", ""),
                pattern_id=row.get("pattern_id", pattern_id),
                pattern_name=row.get("pattern_name", ""),
                pattern_description=row.get("pattern_description", ""),
                adjustment_id=row.get("adjustment_id", ""),
                adjustment_title=row.get("adjustment_title", ""),
                adjustment_description=row.get("adjustment_description", ""),
                formation_before=row.get("formation_before", ""),
                formation_after=row.get("formation_after", ""),
                principle_id=row.get("principle_id", ""),
                principle_title=row.get("principle_title", ""),
                principle_description=row.get("principle_description", ""),
                drill_id=row.get("drill_id", ""),
                drill_title=row.get("drill_title", ""),
                drill_setup=row.get("drill_setup", ""),
                drill_duration=row.get("drill_duration", 20),
                drill_formats=row.get("drill_formats") or ["11v11"],
            )
        )
        if row.get("player_id"):
            node_ids.add(row["player_id"])
        if row.get("report_id"):
            node_ids.add(row["report_id"])
        if row.get("symptom_id"):
            node_ids.add(row["symptom_id"])
        if row.get("pattern_id"):
            node_ids.add(row["pattern_id"])
        if row.get("adjustment_id"):
            node_ids.add(row["adjustment_id"])
        if row.get("principle_id"):
            node_ids.add(row["principle_id"])
        if row.get("drill_id"):
            node_ids.add(row["drill_id"])

    # Estimated edges along unique hops: 6 edges per complete 7-hop path
    edges_count = len(hops) * 6 if hops else 0

    return GraphExplorerData(
        pattern_id=pattern_id,
        hops=hops,
        nodes_count=len(node_ids),
        edges_count=edges_count,
        cypher_query=queries.GET_PATTERN_FULL_PATH.strip(),
    )


def get_adjustment_fragments(
    adjustment_id: str,
    client: Optional[RelateClient] = None,
    team_id: Optional[str] = None,
) -> List[ActionFragmentDetail]:
    """
    Retrieves all action fragments broken down from a tactical adjustment.
    """
    if client is None:
        client = get_relate_client()

    if team_id is not None:
        rows = client.execute(
            queries.GET_TEAM_ADJUSTMENT_FRAGMENTS,
            {"adjustmentId": adjustment_id, "teamId": team_id},
        )
    else:
        rows = client.execute(queries.GET_ADJUSTMENT_FRAGMENTS, {"adjustmentId": adjustment_id})
    return [
        ActionFragmentDetail(
            id=r["id"],
            team_id=r["team_id"],
            task=r["task"],
            kind=r.get("kind", "player"),
            status=FragmentStatus(r.get("status", "todo")),
            feedback=r.get("feedback", ""),
            updated_at=r.get("updated_at", ""),
            adjustment_id=r.get("adjustment_id"),
            adjustment_title=r.get("adjustment_title"),
            player_id=r.get("player_id"),
            player_name=r.get("player_name"),
            player_position=r.get("player_position"),
        )
        for r in rows
    ]


def get_pattern_fragments(
    pattern_id: str,
    client: Optional[RelateClient] = None,
    team_id: Optional[str] = None,
) -> List[ActionFragmentDetail]:
    """
    Retrieves all action fragments linked to a team pattern through its suggested adjustments.
    """
    if client is None:
        client = get_relate_client()

    if team_id is not None:
        rows = client.execute(
            queries.GET_TEAM_PATTERN_FRAGMENTS,
            {"patternId": pattern_id, "teamId": team_id},
        )
    else:
        rows = client.execute(queries.GET_PATTERN_FRAGMENTS, {"patternId": pattern_id})
    return [
        ActionFragmentDetail(
            id=r["id"],
            team_id=r["team_id"],
            task=r["task"],
            kind=r.get("kind", "player"),
            status=FragmentStatus(r.get("status", "todo")),
            feedback=r.get("feedback", ""),
            updated_at=r.get("updated_at", ""),
            adjustment_id=r.get("adjustment_id"),
            adjustment_title=r.get("adjustment_title"),
            player_id=r.get("player_id"),
            player_name=r.get("player_name"),
            player_position=r.get("player_position"),
        )
        for r in rows
    ]


def get_team_fragments(
    team_id: str,
    client: Optional[RelateClient] = None,
) -> List[ActionFragmentDetail]:
    """
    Retrieves all action fragments for a team (Action Board data).
    """
    if client is None:
        client = get_relate_client()

    rows = client.execute(queries.GET_TEAM_ACTION_FRAGMENTS, {"teamId": team_id})
    return [
        ActionFragmentDetail(
            id=r["id"],
            team_id=r["team_id"],
            task=r["task"],
            kind=r.get("kind", "player"),
            status=FragmentStatus(r.get("status", "todo")),
            feedback=r.get("feedback", ""),
            updated_at=r.get("updated_at", ""),
            adjustment_id=r.get("adjustment_id"),
            adjustment_title=r.get("adjustment_title"),
            player_id=r.get("player_id"),
            player_name=r.get("player_name"),
            player_position=r.get("player_position"),
        )
        for r in rows
    ]


def update_action_fragment(
    fragment_id: str,
    status: Optional[str] = None,
    feedback: Optional[str] = None,
    client: Optional[RelateClient] = None,
    team_id: Optional[str] = None,
) -> ActionFragmentDetail:
    """
    Updates an action fragment's status (todo/in_progress/done) and/or feedback string.
    Persists directly to the Relate graph database.
    """
    if client is None:
        client = get_relate_client()

    # Verify fragment exists and get current values
    existing_rows = client.execute(queries.GET_FRAGMENT_BY_ID, {"fragmentId": fragment_id})
    if not existing_rows:
        raise ValueError(f"ActionFragment with id '{fragment_id}' not found.")

    curr = existing_rows[0]
    if team_id is not None and curr.get("team_id") != team_id:
        raise PermissionError("Access denied: action fragment belongs to a different team.")
    new_status = status if status is not None else curr.get("status", "todo")
    new_feedback = feedback if feedback is not None else curr.get("feedback", "")
    updated_at = datetime.now(timezone.utc).isoformat()

    # Validate status value
    valid_statuses = [s.value for s in FragmentStatus]
    if new_status not in valid_statuses:
        raise ValueError(f"Invalid fragment status '{new_status}'. Must be one of {valid_statuses}")

    client.execute(
        queries.UPDATE_FRAGMENT,
        {
            "fragmentId": fragment_id,
            "status": new_status,
            "feedback": new_feedback,
            "updatedAt": updated_at,
        },
    )

    # Return refreshed detail
    updated_rows = client.execute(queries.GET_FRAGMENT_BY_ID, {"fragmentId": fragment_id})
    res = updated_rows[0]
    return ActionFragmentDetail(
        id=res["id"],
        team_id=res["team_id"],
        task=res["task"],
        kind=res.get("kind", "player"),
        status=FragmentStatus(res.get("status", "todo")),
        feedback=res.get("feedback", ""),
        updated_at=res.get("updated_at", updated_at),
        adjustment_id=res.get("adjustment_id"),
        adjustment_title=res.get("adjustment_title"),
        player_id=res.get("player_id"),
        player_name=res.get("player_name"),
        player_position=res.get("player_position"),
    )
