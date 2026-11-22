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
    distinct_players: int
    evidence_strength: EvidenceStrength
    player_ids: List[str] = Field(default_factory=list)
    symptoms: List[str] = Field(default_factory=list)
    report_ids: List[str] = Field(default_factory=list)
    adjustment_id: Optional[str] = None
    adjustment_title: Optional[str] = None
    principle_title: Optional[str] = None
    drill_id: Optional[str] = None
    drill_title: Optional[str] = None
    cypher_query: Optional[str] = None
