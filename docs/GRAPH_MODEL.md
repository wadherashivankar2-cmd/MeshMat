# MeshMat Graph Model

This document describes the graph schema used by MeshMat's Relate store and FastAPI Cypher layer (`backend/app/queries.py` and `backend/app/schema.py`).

## Verified Schema (Present in `backend/app/queries.py` / `backend/app/schema.py`)

```mermaid
flowchart LR
    P[":Player"] -->|":SUBMITTED"| R[":StruggleReport"]
    R -->|":MAPS_TO"| S[":Symptom"]
    S -->|":MAY_INDICATE"| TP[":TeamPattern"]
    TP -->|":SUGGESTS"| TA[":TacticalAdjustment"]
    TA -->|":ADDRESSES"| PRI[":TacticalPrinciple"]
    PRI -->|":IMPROVED_BY"| D[":Drill"]
    TA -->|":BROKEN_INTO / :GENERATES"| AF[":ActionFragment"]
    AF -->|":ASSIGNED_TO"| P
    P -->|":OWNS_TASK"| AF
```

## What Each Verified Edge Enables

| Edge | Source -> Target | What it enables |
|---|---|---|
| `:SUBMITTED` | `:Player -> :StruggleReport` | Links a report to its author so `count(DISTINCT p)` prevents one player from inflating team pattern counts. |
| `:MAPS_TO` | `:StruggleReport -> :Symptom` | Normalizes free-text or selected struggle reports into structured tactical symptoms. |
| `:MAY_INDICATE` | `:Symptom -> :TeamPattern` | Aggregates shared symptoms across distinct players into recurring team-level patterns. |
| `:SUGGESTS` | `:TeamPattern -> :TacticalAdjustment` | Maps a diagnosed pattern to concrete pitch-shape or lane adjustments. |
| `:ADDRESSES` | `:TacticalAdjustment -> :TacticalPrinciple` | Connects each tactical adjustment to the underlying coaching principle. |
| `:IMPROVED_BY` | `:TacticalPrinciple -> :Drill` | Surfaces practice drills on the Training Ground that reinforce the principle. |
| `:BROKEN_INTO` / `:GENERATES` | `:TacticalAdjustment -> :ActionFragment` | Splits an adjustment into owned, trackable action items on the Action Board. |
| `:ASSIGNED_TO` / `:OWNS_TASK` | `:ActionFragment <-> :Player` | Tracks which player owns each action fragment and its completion status. |

## Edge Labels Not Verified in Backend Queries

The following edge labels appear in high-level conceptual descriptions or `schema.py` aliases, but are **not** used in `backend/app/queries.py` or `backend/seed/seed_graph.py`:

- `:REPORTS`, `:INDICATES` (as `StruggleReport -> Symptom`), `:EVIDENCES`, `:RESOLVED_BY`, `:EMBODIES`, `:PRACTICED_VIA`, `:PRACTISED_BY`, `:EXHIBITS`, `:REQUIRES_FIX` — **NOT VERIFIED** in live Cypher queries (`queries.py` uses `:SUBMITTED`, `:MAPS_TO`, `:MAY_INDICATE`, `:SUGGESTS`, `:ADDRESSES`, `:IMPROVED_BY`).
- `:CAN_ALSO_PLAY` (stored as a player property array rather than a graph edge in `queries.py`) — **NOT VERIFIED** as a graph edge.
- `:SYNERGIZES_WITH`, `:HAS_PLAYER`, `:EXPLOITS_ZONE`, `:COUNTERS` — **NOT VERIFIED** in `backend/app/queries.py` or `backend/seed/seed_graph.py`.
