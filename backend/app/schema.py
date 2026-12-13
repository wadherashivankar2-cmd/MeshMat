"""MeshMat Graph Schema Definitions

Defines Pydantic models for all graph entity nodes, relationships, and evidence payloads.
Matches BLUEPRINT.md Section 4B, 7, and 8.
"""

from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field


# --- Enums ---

class PlayerRole(str, Enum):
    OWNER = "Owner"
    COACH = "Coach"
    CAPTAIN = "Captain"
    VICE_CAPTAIN = "Vice-captain"
    PLAYER = "Player"


Role = PlayerRole


class SessionData(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    token: str
    member_id: str
    team_id: str
    display_name: str
    role: PlayerRole
    player_id: Optional[str] = None
    is_demo: bool = False
    format: str = "11v11"


class MemberInfo(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    team_id: str
    display_name: str
    role: PlayerRole
    player_id: Optional[str] = None
    created_at: str


class TeamAccessInfo(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    name: str
    code: Optional[str] = None
    recovery_key: Optional[str] = None
    is_demo: bool = False
    format: str = "11v11"
    created_at: str


class PlayerStatus(str, Enum):
    STARTER = "starter"
    BENCH = "bench"
    RESERVE = "reserve"


class ReportVisibility(str, Enum):
    PRIVATE = "Private"
    LEADERS = "Leaders"
    TEAM = "Team"


class EvidenceStrength(str, Enum):
    STRONG = "Strong"          # >= 5 distinct players
    MODERATE = "Moderate"      # 3 or 4 distinct players
    INSUFFICIENT = "Insufficient evidence"  # < 3 distinct players


class FragmentStatus(str, Enum):
    TODO = "todo"
    IN_PROGRESS = "in_progress"
    DONE = "done"


# --- Node Entity Models ---

class PlayerNode(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    team_id: str = Field(alias="teamId")
    member_id: Optional[str] = Field(default=None, alias="memberId")
    name: str
    number: int
    position: str
    status: PlayerStatus = PlayerStatus.STARTER
    playing: bool = True


class StruggleReportNode(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    team_id: str = Field(alias="teamId")
    situation: str
    comment: Optional[str] = ""
    visibility: ReportVisibility = ReportVisibility.TEAM
    created_at: str = Field(alias="createdAt")


class SymptomNode(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    name: str
    category: str


class TeamPatternNode(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    team_id: str = Field(alias="teamId")
    name: str
    description: str


class TacticalAdjustmentNode(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    title: str
    description: str
    formation_before: Optional[str] = Field(default="4-3-3", alias="formationBefore")
    formation_after: Optional[str] = Field(default="3-2-4-1", alias="formationAfter")


class TacticalPrincipleNode(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    title: str
    description: str


class DrillNode(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    title: str
    setup: str
    coaching_points: List[str] = Field(default_factory=list, alias="coachingPoints")
    duration_minutes: int = Field(default=20, alias="durationMinutes")


class ActionFragmentNode(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    team_id: str = Field(alias="teamId")
    player_id: str = Field(alias="playerId")
    task: str
    status: FragmentStatus = FragmentStatus.TODO
    feedback: Optional[str] = ""
    updated_at: str = Field(alias="updatedAt")


# --- Relationship Names ---

class RelType:
    SUBMITTED = "SUBMITTED"        # (Player)-[:SUBMITTED]->(StruggleReport)
    EXHIBITS = "EXHIBITS"          # (StruggleReport)-[:EXHIBITS]->(Symptom)
    INDICATES = "INDICATES"        # (Symptom)-[:INDICATES]->(TeamPattern)
    REQUIRES_FIX = "REQUIRES_FIX"  # (TeamPattern)-[:REQUIRES_FIX]->(TacticalAdjustment)
    EMBODIES = "EMBODIES"          # (TacticalAdjustment)-[:EMBODIES]->(TacticalPrinciple)
    PRACTISED_BY = "PRACTISED_BY"  # (TacticalPrinciple)-[:PRACTISED_BY]->(Drill)
    GENERATES = "GENERATES"        # (TacticalAdjustment)-[:GENERATES]->(ActionFragment)
    OWNS_TASK = "OWNS_TASK"        # (Player)-[:OWNS_TASK]->(ActionFragment)


# --- Composite Output Models for Queries ---

class PatternDiagnosis(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    pattern_id: str
    pattern_name: str
    pattern_description: Optional[str] = ""
    distinct_players: int
    evidence_strength: EvidenceStrength
    player_ids: List[str] = Field(default_factory=list)
    symptoms: List[str] = Field(default_factory=list)
    report_ids: List[str] = Field(default_factory=list)
    adjustment_id: Optional[str] = None
    adjustment_title: Optional[str] = None
    adjustment_description: Optional[str] = None
    formation_before: Optional[str] = None
    formation_after: Optional[str] = None
    principle_id: Optional[str] = None
    principle_title: Optional[str] = None
    drill_id: Optional[str] = None
    drill_title: Optional[str] = None
    drill_setup: Optional[str] = None
    drill_duration: Optional[int] = None
    cypher_query: Optional[str] = None


class CandidatePattern(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    pattern_id: str
    pattern_name: str
    pattern_description: Optional[str] = ""
    distinct_players: int
    missing_players: int
    symptoms: List[str] = Field(default_factory=list)
    missing_symptoms: int
    report_ids: List[str] = Field(default_factory=list)
    reason: str


class InsufficientEvidenceResult(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    status: str = "insufficient_evidence"
    message: str
    candidate_patterns: List[CandidatePattern] = Field(default_factory=list)
    manual_flow_available: bool = True
    cypher_query: Optional[str] = None


class PatternEvidenceReport(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    report_id: str
    situation: str
    comment: Optional[str] = ""
    visibility: str
    created_at: str
    player_id: str
    player_name: str
    player_number: int
    player_position: str
    symptom_id: str
    symptom_name: str
    symptom_category: str


class PatternEvidence(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    pattern_id: str
    pattern_name: str
    distinct_players: int
    evidence_strength: EvidenceStrength
    symptoms: List[str] = Field(default_factory=list)
    reports: List[PatternEvidenceReport] = Field(default_factory=list)
    cypher_query: Optional[str] = None


class GraphPathHop(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    player_id: str
    player_name: str
    player_position: str
    report_id: str
    situation: str
    report_created_at: str
    symptom_id: str
    symptom_name: str
    symptom_category: str
    pattern_id: str
    pattern_name: str
    pattern_description: str
    adjustment_id: str
    adjustment_title: str
    adjustment_description: str
    formation_before: str
    formation_after: str
    principle_id: str
    principle_title: str
    principle_description: str
    drill_id: str
    drill_title: str
    drill_setup: str
    drill_duration: int
    drill_formats: List[str] = Field(default_factory=lambda: ["11v11"])


class GraphExplorerData(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    pattern_id: str
    hops: List[GraphPathHop] = Field(default_factory=list)
    nodes_count: int = 0
    edges_count: int = 0
    cypher_query: str


class ActionFragmentDetail(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    team_id: str
    task: str
    kind: str
    status: FragmentStatus
    feedback: Optional[str] = ""
    updated_at: str
    adjustment_id: Optional[str] = None
    adjustment_title: Optional[str] = None
    player_id: Optional[str] = None
    player_name: Optional[str] = None
    player_position: Optional[str] = None
