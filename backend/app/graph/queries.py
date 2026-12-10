"""MeshMat Graph Chemistry & Multi-Hop Triangle Queries

Neo4j / Relate graph tactical chemistry engine:
- :SYNERGIZES_WITH and :VULNERABLE_TO edge materialization
- TacticalSystem / OpponentBlock benchmark nodes
- Multi-hop (1..3) passing triangle traversal
- Elite system alignment scoring

All Cypher lives exclusively here. Only relate_client talks to Relate.
"""

# --- Synergy Edge Materialization ---

MERGE_SYNERGY_EDGE = """
MATCH (a:Player {id: $fromPlayerId, teamId: $teamId})
MATCH (b:Player {id: $toPlayerId, teamId: $teamId})
MERGE (a)-[r:SYNERGIZES_WITH {link_type: $linkType}]->(b)
ON CREATE SET r.chemistry_score = $chemistryScore, r.created_at = $createdAt
ON MATCH SET  r.chemistry_score = $chemistryScore
RETURN r.chemistry_score AS chemistry_score
"""

MERGE_VULNERABILITY_EDGE = """
MATCH (a:Player {id: $fromPlayerId, teamId: $teamId})
MATCH (b:Player {id: $toPlayerId, teamId: $teamId})
MERGE (a)-[r:VULNERABLE_TO {threat_type: $threatType}]->(b)
ON CREATE SET r.risk_weight = $riskWeight, r.created_at = $createdAt
ON MATCH SET  r.risk_weight = $riskWeight
RETURN r.risk_weight AS risk_weight
"""

GET_PLAYER_SYNERGY_EDGES = """
MATCH (p:Player {teamId: $teamId})-[r:SYNERGIZES_WITH]->(q:Player {teamId: $teamId})
RETURN
  p.id   AS from_id,
  p.name AS from_name,
  p.significantFactor AS from_factor,
  p.leadershipRole    AS from_leadership,
  q.id   AS to_id,
  q.name AS to_name,
  q.significantFactor AS to_factor,
  q.leadershipRole    AS to_leadership,
  r.chemistry_score   AS chemistry_score,
  r.link_type         AS link_type
ORDER BY r.chemistry_score DESC
"""

DELETE_TEAM_SYNERGY_EDGES = """
MATCH (p:Player {teamId: $teamId})-[r:SYNERGIZES_WITH]->(:Player)
DELETE r
"""

DELETE_TEAM_VULNERABILITY_EDGES = """
MATCH (p:Player {teamId: $teamId})-[r:VULNERABLE_TO]->(:Player)
DELETE r
"""

# --- Multi-Hop Passing Triangle Traversal (1..3 hops) ---

MULTI_HOP_TRIANGLE_TRAVERSAL = """
MATCH path = (carrier:Player {id: $carrierId, teamId: $teamId})
             -[:SYNERGIZES_WITH*1..2]->(support:Player {teamId: $teamId})
             -[:SYNERGIZES_WITH]->(runner:Player {teamId: $teamId})
WHERE carrier.id <> support.id
  AND support.id <> runner.id
  AND carrier.id <> runner.id
WITH carrier, support, runner, path,
     [rel IN relationships(path) | rel.chemistry_score] AS scores
WITH carrier, support, runner, path, scores,
     reduce(acc = 0.0, s IN scores | acc + s) / size(scores) AS avg_score
ORDER BY avg_score DESC
LIMIT $limit
RETURN
  carrier.id   AS carrier_id,
  carrier.name AS carrier_name,
  carrier.number AS carrier_number,
  carrier.significantFactor AS carrier_factor,
  carrier.leadershipRole    AS carrier_leadership,
  support.id   AS support_id,
  support.name AS support_name,
  support.number AS support_number,
  support.significantFactor AS support_factor,
  runner.id    AS runner_id,
  runner.name  AS runner_name,
  runner.number AS runner_number,
  runner.significantFactor AS runner_factor,
  avg_score    AS avg_chemistry,
  scores       AS hop_scores,
  length(path) AS hop_count
"""

# Two-hop path only (carrier -> support -> runner)
TWO_HOP_TRIANGLE = """
MATCH (carrier:Player {id: $carrierId, teamId: $teamId})
      -[r1:SYNERGIZES_WITH]->(support:Player {teamId: $teamId})
      -[r2:SYNERGIZES_WITH]->(runner:Player {teamId: $teamId})
WHERE carrier.id <> support.id
  AND support.id <> runner.id
  AND carrier.id <> runner.id
RETURN
  carrier.id   AS carrier_id,
  carrier.name AS carrier_name,
  carrier.number AS carrier_number,
  carrier.significantFactor AS carrier_factor,
  carrier.leadershipRole    AS carrier_leadership,
  support.id   AS support_id,
  support.name AS support_name,
  support.number AS support_number,
  support.significantFactor AS support_factor,
  runner.id    AS runner_id,
  runner.name  AS runner_name,
  runner.number AS runner_number,
  runner.significantFactor AS runner_factor,
  r1.chemistry_score AS hop1_score,
  r2.chemistry_score AS hop2_score,
  (r1.chemistry_score + r2.chemistry_score) / 2.0 AS avg_chemistry,
  r1.link_type AS hop1_link_type,
  r2.link_type AS hop2_link_type
ORDER BY avg_chemistry DESC
LIMIT $limit
"""

# --- Tactical Benchmark Nodes (TacticalSystem & OpponentBlock) ---

MERGE_TACTICAL_SYSTEM = """
MERGE (ts:TacticalSystem {id: $id})
ON CREATE SET ts.name = $name, ts.description = $description,
              ts.key_principles = $keyPrinciples, ts.suitable_against = $suitableAgainst
ON MATCH SET  ts.name = $name, ts.description = $description,
              ts.key_principles = $keyPrinciples, ts.suitable_against = $suitableAgainst
RETURN ts.id AS id
"""

MERGE_OPPONENT_BLOCK = """
MERGE (ob:OpponentBlock {id: $id})
ON CREATE SET ob.name = $name, ob.formation = $formation,
              ob.defensive_shape = $defensiveShape, ob.weakness_zones = $weaknessZones
ON MATCH SET  ob.name = $name, ob.formation = $formation,
              ob.defensive_shape = $defensiveShape, ob.weakness_zones = $weaknessZones
RETURN ob.id AS id
"""

MERGE_SYSTEM_EXPLOITS_ZONE = """
MATCH (ts:TacticalSystem {id: $systemId})
MATCH (ob:OpponentBlock {id: $blockId})
MERGE (ts)-[r:EXPLOITS_ZONE {zone_type: $zoneType, effectiveness: $effectiveness}]->(ob)
RETURN count(r) AS c
"""

MERGE_SYSTEM_COUNTERS = """
MATCH (ts:TacticalSystem {id: $systemId})
MATCH (ob:OpponentBlock {id: $blockId})
MERGE (ts)-[r:COUNTERS {counter_method: $counterMethod, win_rate_boost: $winRateBoost}]->(ob)
RETURN count(r) AS c
"""

GET_ALL_TACTICAL_SYSTEMS = """
MATCH (ts:TacticalSystem)
RETURN ts.id AS id, ts.name AS name, ts.description AS description,
       ts.key_principles AS key_principles, ts.suitable_against AS suitable_against
ORDER BY ts.name ASC
"""

GET_ALL_OPPONENT_BLOCKS = """
MATCH (ob:OpponentBlock)
RETURN ob.id AS id, ob.name AS name, ob.formation AS formation,
       ob.defensive_shape AS defensive_shape, ob.weakness_zones AS weakness_zones
ORDER BY ob.name ASC
"""

GET_SYSTEM_ALIGNMENT = """
MATCH (ts:TacticalSystem {id: $systemId})-[r:EXPLOITS_ZONE]->(ob:OpponentBlock {id: $blockId})
RETURN ts.name AS system_name, ob.name AS block_name,
       r.zone_type AS zone_type, r.effectiveness AS effectiveness
"""

GET_SYSTEM_COUNTERS = """
MATCH (ts:TacticalSystem {id: $systemId})-[r:COUNTERS]->(ob:OpponentBlock {id: $blockId})
RETURN ts.name AS system_name, ob.name AS block_name,
       r.counter_method AS counter_method, r.win_rate_boost AS win_rate_boost
"""

# --- Chemistry Chain for Judge Trace ---

GET_CHEMISTRY_CHAIN_FOR_CARRIER = """
MATCH (carrier:Player {id: $carrierId, teamId: $teamId})
      -[r:SYNERGIZES_WITH]->(teammate:Player {teamId: $teamId})
RETURN
  carrier.id   AS carrier_id,
  carrier.name AS carrier_name,
  carrier.number AS carrier_number,
  carrier.significantFactor AS carrier_factor,
  carrier.leadershipRole    AS carrier_leadership,
  teammate.id  AS mate_id,
  teammate.name AS mate_name,
  teammate.number AS mate_number,
  teammate.significantFactor AS mate_factor,
  r.chemistry_score AS chemistry_score,
  r.link_type AS link_type
ORDER BY r.chemistry_score DESC
LIMIT 5
"""

# --- Tactical Factor -> Simulation Outcome Weights ---

MERGE_TACTICAL_FACTOR_WEIGHT = """
MERGE (f:TacticalFactor {id: $factorId})
ON CREATE SET f.category = $category, f.label = $label, f.value = $value
ON MATCH SET f.value = $value
MERGE (o:SimOutcome {id: $outcomeId})
ON CREATE SET o.label = $outcomeLabel
MERGE (f)-[r:INFLUENCES_OUTCOME]->(o)
ON CREATE SET r.weight = $weight, r.direction = $direction
ON MATCH SET r.weight = $weight, r.direction = $direction
RETURN f.id AS factor_id, o.id AS outcome_id, r.weight AS weight
"""

GET_TACTICAL_FACTOR_GRAPH = """
MATCH (f:TacticalFactor)-[r:INFLUENCES_OUTCOME]->(o:SimOutcome)
RETURN f.id AS factor_id,
       f.category AS category,
       f.label AS label,
       f.value AS value,
       r.weight AS weight,
       r.direction AS direction,
       o.id AS outcome_id,
       o.label AS outcome_label
ORDER BY f.category ASC, abs(r.weight) DESC
"""
