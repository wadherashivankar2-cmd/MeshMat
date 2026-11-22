"""MeshMat Cypher Queries

All Cypher query definitions live exclusively in this file.
Never write raw Cypher strings in routes, UI components, or general services.
Compliant with Cypher 25 / Relate standards.
"""

# --- Creation & Mutation Queries ---

CREATE_PLAYER = """
CREATE (p:Player {
    id: $id,
    teamId: $teamId,
    memberId: $memberId,
    name: $name,
    number: $number,
    position: $position,
    status: $status,
    playing: $playing
})
RETURN p.id AS id
"""

CREATE_STRUGGLE_REPORT = """
MATCH (p:Player {id: $playerId, teamId: $teamId})
CREATE (r:StruggleReport {
    id: $reportId,
    teamId: $teamId,
    situation: $situation,
    comment: $comment,
    visibility: $visibility,
    createdAt: $createdAt
})
CREATE (p)-[:SUBMITTED]->(r)
RETURN r.id AS id
"""

CREATE_SYMPTOM = """
CREATE (s:Symptom {
    id: $id,
    name: $name,
    category: $category
})
RETURN s.id AS id
"""

LINK_REPORT_TO_SYMPTOM = """
MATCH (r:StruggleReport {id: $reportId, teamId: $teamId})
MATCH (s:Symptom {id: $symptomId})
CREATE (r)-[:EXHIBITS]->(s)
"""

CREATE_TEAM_PATTERN = """
CREATE (pat:TeamPattern {
    id: $id,
    teamId: $teamId,
    name: $name,
    description: $description
})
RETURN pat.id AS id
"""

LINK_SYMPTOM_TO_PATTERN = """
MATCH (s:Symptom {id: $symptomId})
MATCH (pat:TeamPattern {id: $patternId, teamId: $teamId})
CREATE (s)-[:INDICATES]->(pat)
"""

CREATE_TACTICAL_ADJUSTMENT = """
CREATE (adj:TacticalAdjustment {
    id: $id,
    title: $title,
    description: $description,
    formationBefore: $formationBefore,
    formationAfter: $formationAfter
})
RETURN adj.id AS id
"""

LINK_PATTERN_TO_ADJUSTMENT = """
MATCH (pat:TeamPattern {id: $patternId, teamId: $teamId})
MATCH (adj:TacticalAdjustment {id: $adjustmentId})
CREATE (pat)-[:REQUIRES_FIX]->(adj)
"""

CREATE_TACTICAL_PRINCIPLE = """
CREATE (pri:TacticalPrinciple {
    id: $id,
    title: $title,
    description: $description
})
RETURN pri.id AS id
"""

LINK_ADJUSTMENT_TO_PRINCIPLE = """
MATCH (adj:TacticalAdjustment {id: $adjustmentId})
MATCH (pri:TacticalPrinciple {id: $principleId})
CREATE (adj)-[:EMBODIES]->(pri)
"""

CREATE_DRILL = """
CREATE (d:Drill {
    id: $id,
    title: $title,
    setup: $setup,
    coachingPoints: $coachingPoints,
    durationMinutes: $durationMinutes
})
RETURN d.id AS id
"""

LINK_PRINCIPLE_TO_DRILL = """
MATCH (pri:TacticalPrinciple {id: $principleId})
MATCH (d:Drill {id: $drillId})
CREATE (pri)-[:PRACTISED_BY]->(d)
"""

CREATE_ACTION_FRAGMENT = """
MATCH (adj:TacticalAdjustment {id: $adjustmentId})
MATCH (p:Player {id: $playerId, teamId: $teamId})
CREATE (f:ActionFragment {
    id: $id,
    teamId: $teamId,
    task: $task,
    status: $status,
    feedback: $feedback,
    updatedAt: $updatedAt
})
CREATE (adj)-[:GENERATES]->(f)
CREATE (p)-[:OWNS_TASK]->(f)
RETURN f.id AS id
"""


# --- Read & Traversal Queries ---

GET_PLAYER_BY_ID = """
MATCH (p:Player {id: $id, teamId: $teamId})
RETURN p.id AS id, p.teamId AS teamId, p.name AS name,
       p.number AS number, p.position AS position,
       p.status AS status, p.playing AS playing, p.memberId AS memberId
"""

GET_TEAM_ROSTER = """
MATCH (p:Player {teamId: $teamId})
RETURN p.id AS id, p.name AS name, p.number AS number,
       p.position AS position, p.status AS status,
       p.playing AS playing, p.memberId AS memberId
ORDER BY p.number ASC
"""

COUNT_PLAYER_REPORTS = """
MATCH (p:Player {id: $playerId, teamId: $teamId})-[:SUBMITTED]->(r:StruggleReport)
RETURN count(r) AS report_count
"""


# --- Core Multi-Hop Pattern Detection Query ---

DETECT_TEAM_PATTERNS = """
MATCH (p:Player)-[:SUBMITTED]->(r:StruggleReport)-[:EXHIBITS]->(s:Symptom)-[:INDICATES]->(pat:TeamPattern)
WHERE r.teamId = $teamId AND r.visibility IN ['Leaders', 'Team']
WITH pat, 
     count(DISTINCT p.id) AS distinct_players,
     collect(DISTINCT p.id) AS player_ids,
     collect(DISTINCT s.name) AS symptoms,
     collect(DISTINCT r.id) AS report_ids
WHERE distinct_players >= 3 AND size(symptoms) >= 2
MATCH (pat)-[:REQUIRES_FIX]->(adj:TacticalAdjustment)-[:EMBODIES]->(pri:TacticalPrinciple)-[:PRACTISED_BY]->(d:Drill)
RETURN pat.id AS pattern_id,
       pat.name AS pattern_name,
       distinct_players,
       player_ids,
       symptoms,
       report_ids,
       adj.id AS adjustment_id,
       adj.title AS adjustment_title,
       pri.title AS principle_title,
       d.id AS drill_id,
       d.title AS drill_title
ORDER BY distinct_players DESC
"""

GET_PATTERN_FULL_PATH = """
MATCH (p:Player)-[:SUBMITTED]->(r:StruggleReport)-[:EXHIBITS]->(s:Symptom)-[:INDICATES]->(pat:TeamPattern {id: $patternId, teamId: $teamId})
MATCH (pat)-[:REQUIRES_FIX]->(adj:TacticalAdjustment)-[:EMBODIES]->(pri:TacticalPrinciple)-[:PRACTISED_BY]->(d:Drill)
WHERE r.visibility IN ['Leaders', 'Team']
RETURN p.name AS player_name,
       r.situation AS situation,
       s.name AS symptom_name,
       pat.name AS pattern_name,
       adj.title AS adjustment_title,
       pri.title AS principle_title,
       d.title AS drill_title
"""

DELETE_ALL_DATA_FOR_TEAM = """
MATCH (n {teamId: $teamId})
DETACH DELETE n
"""
