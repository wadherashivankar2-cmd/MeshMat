"""MeshMat Cypher Queries

All Cypher query definitions live exclusively in this file.
Never write raw Cypher strings in routes, UI components, or general services.
Compliant with Cypher 25 / Relate standards.
"""

# --- Creation & Idempotent MERGE Queries ---

MERGE_TEAM = """
MERGE (t:Team {id: $id})
ON CREATE SET t.name = $name, t.code = $code, t.format = $format, t.createdAt = $createdAt
ON MATCH SET t.name = $name, t.code = $code, t.format = $format
RETURN t.id AS id
"""

MERGE_PLAYER = """
MERGE (p:Player {id: $id})
ON CREATE SET p.teamId = $teamId, p.memberId = $memberId, p.name = $name,
              p.number = $number, p.position = $position, p.status = $status, p.playing = $playing,
              p.preferredFoot = $preferredFoot, p.canAlsoPlay = $canAlsoPlay,
              p.avatarUrl = $avatarUrl, p.strengths = $strengths, p.weaknesses = $weaknesses,
              p.leadershipRole = $leadershipRole, p.significantFactor = $significantFactor,
              p.pitchX = $pitchX, p.pitchY = $pitchY, p.slotId = $slotId, p.slotLabel = $slotLabel
ON MATCH SET p.teamId = $teamId, p.memberId = $memberId, p.name = $name,
             p.number = $number, p.position = $position, p.status = $status, p.playing = $playing,
             p.preferredFoot = coalesce($preferredFoot, p.preferredFoot),
             p.canAlsoPlay = coalesce($canAlsoPlay, p.canAlsoPlay),
             p.avatarUrl = coalesce($avatarUrl, p.avatarUrl),
             p.strengths = coalesce($strengths, p.strengths),
             p.weaknesses = coalesce($weaknesses, p.weaknesses),
             p.leadershipRole = coalesce($leadershipRole, p.leadershipRole),
             p.significantFactor = coalesce($significantFactor, p.significantFactor),
             p.pitchX = coalesce($pitchX, p.pitchX),
             p.pitchY = coalesce($pitchY, p.pitchY),
             p.slotId = coalesce($slotId, p.slotId),
             p.slotLabel = coalesce($slotLabel, p.slotLabel)
RETURN p.id AS id
"""


def build_player_params(params: dict) -> dict:
    """Return a complete parameter dict for MERGE_PLAYER with safe defaults."""
    pitch_x = params.get("pitchX")
    pitch_y = params.get("pitchY")
    return {
        "id": params["id"],
        "teamId": params["teamId"],
        "memberId": params.get("memberId"),
        "name": params["name"],
        "number": 99 if params.get("number") is None else params["number"],
        "position": params["position"],
        "status": params.get("status") or "starter",
        "playing": True if params.get("playing") is None else bool(params.get("playing")),
        "preferredFoot": params.get("preferredFoot") or "Right",
        "canAlsoPlay": list(params.get("canAlsoPlay") or []),
        "avatarUrl": params.get("avatarUrl"),
        "strengths": list(params.get("strengths") or []),
        "weaknesses": list(params.get("weaknesses") or []),
        "leadershipRole": params.get("leadershipRole") or "none",
        "significantFactor": params.get("significantFactor"),
        "pitchX": float(pitch_x) if pitch_x is not None else None,
        "pitchY": float(pitch_y) if pitch_y is not None else None,
        "slotId": params.get("slotId"),
        "slotLabel": params.get("slotLabel"),
    }

MERGE_TEAM_PLAYER_EDGE = """
MATCH (t:Team {id: $teamId})
MATCH (p:Player {id: $playerId})
MERGE (t)-[r:HAS_PLAYER]->(p)
RETURN count(r) AS c
"""

MERGE_SYMPTOM = """
MERGE (s:Symptom {id: $id})
ON CREATE SET s.name = $name, s.category = $category
ON MATCH SET s.name = $name, s.category = $category
RETURN s.id AS id
"""

MERGE_TEAM_PATTERN = """
MERGE (pat:TeamPattern {id: $id})
ON CREATE SET pat.teamId = $teamId, pat.name = $name, pat.description = $description, pat.formats = $formats
ON MATCH SET pat.teamId = $teamId, pat.name = $name, pat.description = $description, pat.formats = $formats
RETURN pat.id AS id
"""

MERGE_TACTICAL_ADJUSTMENT = """
MERGE (adj:TacticalAdjustment {id: $id})
ON CREATE SET adj.title = $title, adj.description = $description,
              adj.formationBefore = $formationBefore, adj.formationAfter = $formationAfter,
              adj.lanes = $lanes, adj.moves = $moves
ON MATCH SET adj.title = $title, adj.description = $description,
             adj.formationBefore = $formationBefore, adj.formationAfter = $formationAfter,
             adj.lanes = $lanes, adj.moves = $moves
RETURN adj.id AS id
"""

MERGE_TACTICAL_PRINCIPLE = """
MERGE (pri:TacticalPrinciple {id: $id})
ON CREATE SET pri.title = $title, pri.description = $description
ON MATCH SET pri.title = $title, pri.description = $description
RETURN pri.id AS id
"""

MERGE_DRILL = """
MERGE (d:Drill {id: $id})
ON CREATE SET d.title = $title, d.setup = $setup,
              d.coachingPoints = $coachingPoints, d.durationMinutes = $durationMinutes,
              d.formats = $formats
ON MATCH SET d.title = $title, d.setup = $setup,
             d.coachingPoints = $coachingPoints, d.durationMinutes = $durationMinutes,
             d.formats = $formats
RETURN d.id AS id
"""

MERGE_STRUGGLE_REPORT = """
MERGE (r:StruggleReport {id: $id})
ON CREATE SET r.teamId = $teamId, r.situation = $situation, r.comment = $comment,
              r.visibility = $visibility, r.createdAt = $createdAt, r.isSpare = $isSpare
ON MATCH SET r.teamId = $teamId, r.situation = $situation, r.comment = $comment,
             r.visibility = $visibility, r.createdAt = $createdAt, r.isSpare = $isSpare
RETURN r.id AS id
"""

MERGE_PLAYER_SUBMITTED_REPORT = """
MATCH (p:Player {id: $playerId})
MATCH (r:StruggleReport {id: $reportId})
MERGE (p)-[rel:SUBMITTED]->(r)
RETURN count(rel) AS c
"""

MERGE_REPORT_SYMPTOM_EDGE = """
MATCH (r:StruggleReport {id: $reportId})
MATCH (s:Symptom {id: $symptomId})
MERGE (r)-[rel:MAPS_TO]->(s)
MERGE (r)-[rel2:EXHIBITS]->(s)
RETURN count(rel) AS c
"""

MERGE_SYMPTOM_PATTERN_EDGE = """
MATCH (s:Symptom {id: $symptomId})
MATCH (pat:TeamPattern {id: $patternId})
MERGE (s)-[rel:MAY_INDICATE]->(pat)
MERGE (s)-[rel2:INDICATES]->(pat)
RETURN count(rel) AS c
"""

MERGE_PATTERN_ADJUSTMENT_EDGE = """
MATCH (pat:TeamPattern {id: $patternId})
MATCH (adj:TacticalAdjustment {id: $adjustmentId})
MERGE (pat)-[rel:SUGGESTS]->(adj)
MERGE (pat)-[rel2:REQUIRES_FIX]->(adj)
RETURN count(rel) AS c
"""

MERGE_ADJUSTMENT_PRINCIPLE_EDGE = """
MATCH (adj:TacticalAdjustment {id: $adjustmentId})
MATCH (pri:TacticalPrinciple {id: $principleId})
MERGE (adj)-[rel:ADDRESSES]->(pri)
MERGE (adj)-[rel2:EMBODIES]->(pri)
RETURN count(rel) AS c
"""

MERGE_PRINCIPLE_DRILL_EDGE = """
MATCH (pri:TacticalPrinciple {id: $principleId})
MATCH (d:Drill {id: $drillId})
MERGE (pri)-[rel:IMPROVED_BY]->(d)
MERGE (pri)-[rel2:PRACTISED_BY]->(d)
RETURN count(rel) AS c
"""

MERGE_ACTION_FRAGMENT = """
MERGE (f:ActionFragment {id: $id})
ON CREATE SET f.teamId = $teamId, f.task = $task, f.kind = $kind,
              f.status = $status, f.feedback = $feedback, f.updatedAt = $updatedAt
ON MATCH SET f.teamId = $teamId, f.task = $task, f.kind = $kind,
             f.status = $status, f.feedback = $feedback, f.updatedAt = $updatedAt
RETURN f.id AS id
"""

MERGE_FRAGMENT_EDGES = """
MATCH (adj:TacticalAdjustment {id: $adjustmentId})
MATCH (f:ActionFragment {id: $fragmentId})
MATCH (p:Player {id: $playerId})
MERGE (adj)-[:BROKEN_INTO]->(f)
MERGE (adj)-[:GENERATES]->(f)
MERGE (f)-[:ASSIGNED_TO]->(p)
MERGE (p)-[:OWNS_TASK]->(f)
"""

# Legacy / direct create helpers
CREATE_PLAYER = MERGE_PLAYER

# --- Squad & Tactical Layout Queries ---

SAVE_TEAM_SQUAD_LAYOUT = """
MATCH (t:Team {id: $teamId})
SET t.formation = $formation,
    t.squadLayout = $squadLayout
RETURN t.id AS id, t.formation AS formation, t.squadLayout AS squadLayout
"""

GET_TEAM_SQUAD_LAYOUT = """
MATCH (t:Team {id: $teamId})
RETURN t.id AS id, t.formation AS formation, t.squadLayout AS squadLayout
"""

SET_PLAYER_PITCH_COORDS = """
MATCH (p:Player {id: $playerId, teamId: $teamId})
SET p.pitchX = $pitchX,
    p.pitchY = $pitchY,
    p.slotId = $slotId,
    p.slotLabel = $slotLabel
RETURN p.id AS id
"""

CLEAR_PLAYER_PITCH_COORDS = """
MATCH (p:Player {id: $playerId, teamId: $teamId})
SET p.pitchX = null,
    p.pitchY = null,
    p.slotId = null,
    p.slotLabel = null
RETURN p.id AS id
"""

CLEAR_UNASSIGNED_PLAYER_PITCH_COORDS = """
MATCH (p:Player {teamId: $teamId})
WHERE NOT p.id IN $assignedIds AND (p.slotId IS NOT NULL OR p.pitchX IS NOT NULL)
SET p.pitchX = null,
    p.pitchY = null,
    p.slotId = null,
    p.slotLabel = null
RETURN p.id AS id
"""

UPDATE_PLAYER_TACTICAL = """
MATCH (p:Player {id: $id, teamId: $teamId})
SET p.name = coalesce($name, p.name),
    p.number = coalesce($number, p.number),
    p.position = coalesce($position, p.position),
    p.status = coalesce($status, p.status),
    p.playing = coalesce($playing, p.playing),
    p.preferredFoot = coalesce($preferredFoot, p.preferredFoot),
    p.canAlsoPlay = coalesce($canAlsoPlay, p.canAlsoPlay),
    p.avatarUrl = coalesce($avatarUrl, p.avatarUrl),
    p.strengths = coalesce($strengths, p.strengths),
    p.weaknesses = coalesce($weaknesses, p.weaknesses),
    p.leadershipRole = coalesce($leadershipRole, p.leadershipRole),
    p.significantFactor = coalesce($significantFactor, p.significantFactor)
RETURN p.id AS id, p.name AS name, p.number AS number, p.position AS position,
       p.status AS status, p.playing AS playing, p.preferredFoot AS preferredFoot, p.canAlsoPlay AS canAlsoPlay,
       p.avatarUrl AS avatarUrl, p.strengths AS strengths, p.weaknesses AS weaknesses,
       p.leadershipRole AS leadershipRole, p.significantFactor AS significantFactor
"""
CLEAR_OTHER_CAPTAIN = """
MATCH (p:Player {teamId: $teamId})
WHERE p.id <> $id AND p.leadershipRole = $leadershipRole
SET p.leadershipRole = 'none'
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
    createdAt: $createdAt,
    isSpare: false
})
CREATE (p)-[:SUBMITTED]->(r)
RETURN r.id AS id
"""
CREATE_SYMPTOM = MERGE_SYMPTOM
LINK_REPORT_TO_SYMPTOM = MERGE_REPORT_SYMPTOM_EDGE
CREATE_TEAM_PATTERN = MERGE_TEAM_PATTERN
LINK_SYMPTOM_TO_PATTERN = MERGE_SYMPTOM_PATTERN_EDGE
CREATE_TACTICAL_ADJUSTMENT = """
MERGE (adj:TacticalAdjustment {id: $id})
ON CREATE SET adj.title = $title, adj.description = $description,
              adj.formationBefore = $formationBefore, adj.formationAfter = $formationAfter
ON MATCH SET adj.title = $title, adj.description = $description,
             adj.formationBefore = $formationBefore, adj.formationAfter = $formationAfter
RETURN adj.id AS id
"""
LINK_PATTERN_TO_ADJUSTMENT = MERGE_PATTERN_ADJUSTMENT_EDGE
CREATE_TACTICAL_PRINCIPLE = MERGE_TACTICAL_PRINCIPLE
LINK_ADJUSTMENT_TO_PRINCIPLE = MERGE_ADJUSTMENT_PRINCIPLE_EDGE
CREATE_DRILL = MERGE_DRILL
LINK_PRINCIPLE_TO_DRILL = MERGE_PRINCIPLE_DRILL_EDGE
CREATE_ACTION_FRAGMENT = MERGE_ACTION_FRAGMENT


# --- Read & Traversal Queries ---

GET_TEAM_BY_ID = """
MATCH (t:Team {id: $id})
RETURN t.id AS id, t.name AS name, t.code AS code, t.format AS format, t.createdAt AS createdAt
"""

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
       p.playing AS playing, p.memberId AS memberId,
       p.preferredFoot AS preferredFoot, p.canAlsoPlay AS canAlsoPlay,
       p.pitchX AS pitchX, p.pitchY AS pitchY, p.slotId AS slotId, p.slotLabel AS slotLabel,
       p.avatarUrl AS avatarUrl, p.strengths AS strengths, p.weaknesses AS weaknesses,
       p.leadershipRole AS leadershipRole, p.significantFactor AS significantFactor
ORDER BY p.number ASC
"""

COUNT_PLAYER_REPORTS = """
MATCH (p:Player {id: $playerId, teamId: $teamId})-[:SUBMITTED]->(r:StruggleReport)
RETURN count(r) AS report_count
"""

COUNT_TEAM_PLAYER_REPORTS = """
MATCH (p:Player {teamId: $teamId})-[:SUBMITTED]->(r:StruggleReport)
RETURN p.id AS player_id, count(r) AS report_count
"""


# --- Core Multi-Hop Pattern Detection Query ---

DETECT_TEAM_PATTERNS = """
MATCH (p:Player)-[:SUBMITTED]->(r:StruggleReport)
WHERE r.teamId = $teamId AND r.visibility IN ['Leaders', 'Team'] AND (r.isSpare IS NULL OR r.isSpare = false)
MATCH (r)-[:MAPS_TO]->(s:Symptom)-[:MAY_INDICATE]->(pat:TeamPattern)
WITH pat, 
     count(DISTINCT p.id) AS distinct_players,
     collect(DISTINCT p.id) AS player_ids,
     collect(DISTINCT s.name) AS symptoms,
     collect(DISTINCT r.id) AS report_ids
WHERE distinct_players >= 3 AND size(symptoms) >= 2
MATCH (pat)-[:SUGGESTS]->(adj:TacticalAdjustment)-[:ADDRESSES]->(pri:TacticalPrinciple)-[:IMPROVED_BY]->(d:Drill)
RETURN DISTINCT pat.id AS pattern_id,
       pat.name AS pattern_name,
       pat.description AS pattern_description,
       distinct_players,
       player_ids,
       symptoms,
       report_ids,
       adj.id AS adjustment_id,
       adj.title AS adjustment_title,
       adj.description AS adjustment_description,
       adj.formationBefore AS formation_before,
       adj.formationAfter AS formation_after,
       pri.id AS principle_id,
       pri.title AS principle_title,
       d.id AS drill_id,
       d.title AS drill_title,
       d.setup AS drill_setup,
       d.durationMinutes AS drill_duration
ORDER BY distinct_players DESC
"""

DETECT_CANDIDATE_PATTERNS = """
MATCH (p:Player)-[:SUBMITTED]->(r:StruggleReport)
WHERE r.teamId = $teamId AND r.visibility IN ['Leaders', 'Team'] AND (r.isSpare IS NULL OR r.isSpare = false)
MATCH (r)-[:MAPS_TO]->(s:Symptom)-[:MAY_INDICATE]->(pat:TeamPattern)
WITH pat, 
     count(DISTINCT p.id) AS distinct_players,
     collect(DISTINCT p.id) AS player_ids,
     collect(DISTINCT s.name) AS symptoms,
     collect(DISTINCT r.id) AS report_ids
RETURN DISTINCT pat.id AS pattern_id,
       pat.name AS pattern_name,
       pat.description AS pattern_description,
       distinct_players,
       player_ids,
       symptoms,
       report_ids
ORDER BY distinct_players DESC
"""

GET_PATTERN_EVIDENCE = """
MATCH (p:Player)-[:SUBMITTED]->(r:StruggleReport)-[:MAPS_TO]->(s:Symptom)-[:MAY_INDICATE]->(pat:TeamPattern {id: $patternId, teamId: $teamId})
WHERE r.teamId = $teamId AND r.visibility IN ['Leaders', 'Team'] AND (r.isSpare IS NULL OR r.isSpare = false)
RETURN r.id AS report_id,
       r.situation AS situation,
       r.comment AS comment,
       r.visibility AS visibility,
       r.createdAt AS created_at,
       p.id AS player_id,
       p.name AS player_name,
       p.number AS player_number,
       p.position AS player_position,
       s.id AS symptom_id,
       s.name AS symptom_name,
       s.category AS symptom_category
ORDER BY r.createdAt DESC
"""

GET_PATTERN_FULL_PATH = """
MATCH (pat:TeamPattern {id: $patternId, teamId: $teamId})
MATCH (p:Player)-[:SUBMITTED]->(r:StruggleReport)-[:MAPS_TO]->(s:Symptom)-[:MAY_INDICATE]->(pat)
WHERE r.visibility IN ['Leaders', 'Team'] AND (r.isSpare IS NULL OR r.isSpare = false)
MATCH (pat)-[:SUGGESTS]->(adj:TacticalAdjustment)-[:ADDRESSES]->(pri:TacticalPrinciple)-[:IMPROVED_BY]->(d:Drill)
RETURN p.id AS player_id,
       p.name AS player_name,
       p.position AS player_position,
       r.id AS report_id,
       r.situation AS situation,
       r.createdAt AS report_created_at,
       s.id AS symptom_id,
       s.name AS symptom_name,
       s.category AS symptom_category,
       pat.id AS pattern_id,
       pat.name AS pattern_name,
       pat.description AS pattern_description,
       adj.id AS adjustment_id,
       adj.title AS adjustment_title,
       adj.description AS adjustment_description,
       adj.formationBefore AS formation_before,
       adj.formationAfter AS formation_after,
       pri.id AS principle_id,
       pri.title AS principle_title,
       pri.description AS principle_description,
       d.id AS drill_id,
       d.title AS drill_title,
       d.setup AS drill_setup,
       d.durationMinutes AS drill_duration,
       coalesce(d.formats, ['11v11']) AS drill_formats
"""

# --- Action Fragment Queries ---

GET_ADJUSTMENT_FRAGMENTS = """
MATCH (adj:TacticalAdjustment {id: $adjustmentId})-[:BROKEN_INTO]->(f:ActionFragment)
OPTIONAL MATCH (f)-[:ASSIGNED_TO]->(p:Player)
RETURN f.id AS id,
       f.teamId AS team_id,
       f.task AS task,
       f.kind AS kind,
       f.status AS status,
       f.feedback AS feedback,
       f.updatedAt AS updated_at,
       adj.id AS adjustment_id,
       adj.title AS adjustment_title,
       p.id AS player_id,
       p.name AS player_name,
       p.position AS player_position
ORDER BY f.id ASC
"""

GET_TEAM_ADJUSTMENT_FRAGMENTS = """
MATCH (adj:TacticalAdjustment {id: $adjustmentId})-[:BROKEN_INTO]->(f:ActionFragment {teamId: $teamId})
OPTIONAL MATCH (f)-[:ASSIGNED_TO]->(p:Player)
RETURN f.id AS id,
       f.teamId AS team_id,
       f.task AS task,
       f.kind AS kind,
       f.status AS status,
       f.feedback AS feedback,
       f.updatedAt AS updated_at,
       adj.id AS adjustment_id,
       adj.title AS adjustment_title,
       p.id AS player_id,
       p.name AS player_name,
       p.position AS player_position
ORDER BY f.id ASC
"""

GET_PATTERN_FRAGMENTS = """
MATCH (pat:TeamPattern {id: $patternId})-[:SUGGESTS]->(adj:TacticalAdjustment)-[:BROKEN_INTO]->(f:ActionFragment)
OPTIONAL MATCH (f)-[:ASSIGNED_TO]->(p:Player)
RETURN f.id AS id,
       f.teamId AS team_id,
       f.task AS task,
       f.kind AS kind,
       f.status AS status,
       f.feedback AS feedback,
       f.updatedAt AS updated_at,
       adj.id AS adjustment_id,
       adj.title AS adjustment_title,
       p.id AS player_id,
       p.name AS player_name,
       p.position AS player_position
ORDER BY f.id ASC
"""

GET_TEAM_PATTERN_FRAGMENTS = """
MATCH (pat:TeamPattern {id: $patternId})-[:SUGGESTS]->(adj:TacticalAdjustment)-[:BROKEN_INTO]->(f:ActionFragment {teamId: $teamId})
OPTIONAL MATCH (f)-[:ASSIGNED_TO]->(p:Player)
RETURN f.id AS id,
       f.teamId AS team_id,
       f.task AS task,
       f.kind AS kind,
       f.status AS status,
       f.feedback AS feedback,
       f.updatedAt AS updated_at,
       adj.id AS adjustment_id,
       adj.title AS adjustment_title,
       p.id AS player_id,
       p.name AS player_name,
       p.position AS player_position
ORDER BY f.id ASC
"""

GET_TEAM_ACTION_FRAGMENTS = """
MATCH (f:ActionFragment {teamId: $teamId})
OPTIONAL MATCH (adj:TacticalAdjustment)-[:BROKEN_INTO]->(f)
OPTIONAL MATCH (f)-[:ASSIGNED_TO]->(p:Player)
RETURN f.id AS id,
       f.teamId AS team_id,
       f.task AS task,
       f.kind AS kind,
       f.status AS status,
       f.feedback AS feedback,
       f.updatedAt AS updated_at,
       adj.id AS adjustment_id,
       adj.title AS adjustment_title,
       p.id AS player_id,
       p.name AS player_name,
       p.position AS player_position
ORDER BY f.id ASC
"""

GET_FRAGMENT_BY_ID = """
MATCH (f:ActionFragment {id: $fragmentId})
OPTIONAL MATCH (adj:TacticalAdjustment)-[:BROKEN_INTO]->(f)
OPTIONAL MATCH (f)-[:ASSIGNED_TO]->(p:Player)
RETURN f.id AS id,
       f.teamId AS team_id,
       f.task AS task,
       f.kind AS kind,
       f.status AS status,
       f.feedback AS feedback,
       f.updatedAt AS updated_at,
       adj.id AS adjustment_id,
       adj.title AS adjustment_title,
       p.id AS player_id,
       p.name AS player_name,
       p.position AS player_position
"""

UPDATE_FRAGMENT = """
MATCH (f:ActionFragment {id: $fragmentId})
SET f.status = $status, f.feedback = $feedback, f.updatedAt = $updatedAt
RETURN f.id AS id, f.status AS status, f.feedback AS feedback, f.updatedAt AS updated_at
"""

# --- Entity Count Verification Queries ---

COUNT_ALL_NODES = """
MATCH (n) RETURN count(n) AS count
"""

COUNT_ALL_RELATIONSHIPS = """
MATCH ()-[r]->() RETURN count(r) AS count
"""

COUNT_NODES_BY_LABEL = """
MATCH (n)
RETURN labels(n)[0] AS label, count(n) AS count
ORDER BY label ASC
"""

COUNT_TEAM_ROSTER = """
MATCH (p:Player {teamId: $teamId})
RETURN count(p) AS count
"""

DELETE_PLAYER = """
MATCH (p:Player {id: $playerId, teamId: $teamId})
DETACH DELETE p
"""

CLAIM_PLAYER = """
MATCH (p:Player {id: $playerId, teamId: $teamId})
SET p.memberId = $memberId
RETURN p.id AS id, p.memberId AS memberId
"""

UNCLAIM_PLAYER = """
MATCH (p:Player {id: $playerId, teamId: $teamId})
SET p.memberId = null
RETURN p.id AS id
"""

# --- Additional Query Helpers for Routes ---

GET_ALL_SYMPTOMS = """
MATCH (s:Symptom)
RETURN s.id AS id, s.name AS name, s.category AS category
ORDER BY s.category ASC, s.name ASC
"""

GET_TEAM_REPORTS = """
MATCH (p:Player)-[:SUBMITTED]->(r:StruggleReport)
WHERE r.teamId = $teamId AND (r.isSpare IS NULL OR r.isSpare = false)
OPTIONAL MATCH (r)-[:MAPS_TO]->(s:Symptom)
RETURN r.id AS id,
       r.teamId AS teamId,
       r.situation AS situation,
       r.comment AS comment,
       r.visibility AS visibility,
       r.createdAt AS createdAt,
       p.id AS playerId,
       p.name AS playerName,
       p.number AS playerNumber,
       p.position AS playerPosition,
       s.id AS symptomId,
       s.name AS symptomName,
       s.category AS symptomCategory
ORDER BY r.createdAt DESC
"""

GET_TEAM_DRILLS = """
MATCH (p:Player)-[:SUBMITTED]->(r:StruggleReport)-[:MAPS_TO]->(s:Symptom)-[:MAY_INDICATE]->(pat:TeamPattern)
WHERE r.teamId = $teamId AND r.visibility IN ['Leaders', 'Team'] AND (r.isSpare IS NULL OR r.isSpare = false)
MATCH (pat)-[:SUGGESTS]->(adj:TacticalAdjustment)-[:ADDRESSES]->(pri:TacticalPrinciple)-[:IMPROVED_BY]->(d:Drill)
RETURN DISTINCT d.id AS id,
       d.title AS title,
       d.setup AS setup,
       d.coachingPoints AS coachingPoints,
       d.durationMinutes AS durationMinutes,
       coalesce(d.formats, ['11v11']) AS formats,
       pri.title AS principleTitle,
       adj.title AS adjustmentTitle,
       pat.name AS patternName
ORDER BY d.durationMinutes ASC
"""

GET_ALL_DRILLS = """
MATCH (d:Drill)
RETURN d.id AS id,
       d.title AS title,
       d.setup AS setup,
       d.coachingPoints AS coachingPoints,
       d.durationMinutes AS durationMinutes,
       coalesce(d.formats, ['11v11']) AS formats
ORDER BY d.title ASC
"""

DELETE_ALL_DATA_FOR_TEAM = """
MATCH (n {teamId: $teamId})
DETACH DELETE n
"""

# --- Time-Windowed Session Buckets ---

MERGE_SESSION_WINDOW = """
MATCH (t:Team {id: $teamId})
MERGE (w:SessionWindow {id: $windowId})
ON CREATE SET w.tier = $windowTier, w.teamId = $teamId, w.memberId = $memberId, w.expiresAt = $expiresAt, w.createdAt = $createdAt
ON MATCH SET w.expiresAt = $expiresAt, w.tier = $windowTier
MERGE (t)-[:HAS_SESSION_WINDOW]->(w)
RETURN w.id AS id, w.tier AS tier, w.expiresAt AS expiresAt
"""

LOOKUP_SESSION_WINDOW = """
MATCH (t:Team {id: $teamId})-[:HAS_SESSION_WINDOW]->(w:SessionWindow {tier: $windowTier})
WHERE w.expiresAt > $now
RETURN w.id AS id, w.tier AS tier, w.memberId AS memberId, w.expiresAt AS expiresAt
ORDER BY w.expiresAt DESC
"""

# --- Logged Player Weaknesses (Player -[:EXHIBITS]-> Symptom -[:IMPROVED_BY]-> Drill) ---

MERGE_PLAYER_WEAKNESS = """
MERGE (w:PlayerWeakness {id: $id})
ON CREATE SET w.teamId = $teamId,
              w.playerId = $playerId,
              w.playerName = $playerName,
              w.position = $position,
              w.weaknessText = $weaknessText,
              w.matchedDrillId = $matchedDrillId,
              w.matchedDrillTitle = $matchedDrillTitle,
              w.timestamp = $timestamp,
              w.status = $status
ON MATCH SET w.status = $status,
             w.weaknessText = $weaknessText,
             w.matchedDrillId = $matchedDrillId,
             w.matchedDrillTitle = $matchedDrillTitle
RETURN w.id AS id
"""

LINK_PLAYER_WEAKNESS_GRAPH = """
MATCH (p:Player {id: $playerId, teamId: $teamId})
MATCH (s:Symptom {id: $symptomId})
MATCH (d:Drill {id: $drillId})
MERGE (p)-[:EXHIBITS]->(s)
MERGE (s)-[:IMPROVED_BY]->(d)
RETURN p.id AS playerId, s.id AS symptomId, d.id AS drillId
"""

GET_TEAM_WEAKNESSES = """
MATCH (w:PlayerWeakness {teamId: $teamId})
RETURN w.id AS id,
       w.playerId AS playerId,
       w.playerName AS playerName,
       w.position AS position,
       w.weaknessText AS weaknessText,
       w.matchedDrillId AS matchedDrillId,
       w.matchedDrillTitle AS matchedDrillTitle,
       w.timestamp AS timestamp,
       w.status AS status
ORDER BY w.timestamp DESC
"""

UPDATE_WEAKNESS_STATUS = """
MATCH (w:PlayerWeakness {id: $id, teamId: $teamId})
SET w.status = $status
RETURN w.id AS id, w.status AS status
"""

DELETE_WEAKNESS = """
MATCH (w:PlayerWeakness {id: $id, teamId: $teamId})
DETACH DELETE w
RETURN count(w) AS deleted
"""

# --- Team Chat & Weekly Logs ---

MERGE_TEAM_MESSAGE = """
MATCH (t:Team {id: $teamId})
MERGE (m:TeamMessage {id: $id})
ON CREATE SET m.teamId = $teamId,
              m.senderName = $senderName,
              m.senderRole = $senderRole,
              m.text = $text,
              m.timestamp = $timestamp
MERGE (t)-[:HAS_MESSAGE]->(m)
RETURN m.id AS id
"""

GET_TEAM_MESSAGES = """
MATCH (m:TeamMessage {teamId: $teamId})
RETURN m.id AS id,
       m.teamId AS teamId,
       m.senderName AS senderName,
       m.senderRole AS senderRole,
       m.text AS text,
       m.timestamp AS timestamp
ORDER BY m.timestamp ASC
"""

MERGE_WEEKLY_LOG = """
MATCH (t:Team {id: $teamId})
MERGE (l:WeeklyLog {id: $id})
ON CREATE SET l.teamId = $teamId,
              l.authorName = $authorName,
              l.authorRole = $authorRole,
              l.weekLabel = $weekLabel,
              l.sessionsCompleted = $sessionsCompleted,
              l.focusArea = $focusArea,
              l.availability = $availability,
              l.notes = $notes,
              l.timestamp = $timestamp
MERGE (t)-[:HAS_WEEKLY_LOG]->(l)
RETURN l.id AS id
"""

GET_WEEKLY_LOGS = """
MATCH (l:WeeklyLog {teamId: $teamId})
RETURN l.id AS id,
       l.teamId AS teamId,
       l.authorName AS authorName,
       l.authorRole AS authorRole,
       l.weekLabel AS weekLabel,
       l.sessionsCompleted AS sessionsCompleted,
       l.focusArea AS focusArea,
       l.availability AS availability,
       l.notes AS notes,
       l.timestamp AS timestamp
ORDER BY l.timestamp DESC
"""
