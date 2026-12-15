import { deriveAttributes, type AttributeMap } from "@/lib/engine";
import { FORMATIONS, type Formation, type FormationSlot } from "@/lib/formations";
import { getFormatConfig, normalizeMatchFormat, type MatchFormat } from "@/lib/formats";
import type { AvailabilityStatus, PlayerRosterItem } from "@/lib/api";

export interface FormationRecommendation {
  formationId: string;
  formationName: string;
  fitScore: number; // 0 - 99
  reason: string;
  keyMetrics: {
    cbCount: number;
    strikerCount: number;
    wideCount: number;
    avgPassing: number;
    avgPace: number;
    avgDefending: number;
  };
}

const LINE_FAMILY: Record<string, string> = {
  GK: "GK",
  CB: "DEF_C",
  LCB: "DEF_C",
  RCB: "DEF_C",
  LB: "DEF_W",
  RB: "DEF_W",
  LWB: "DEF_W",
  RWB: "DEF_W",
  DM: "MID_D",
  CDM: "MID_D",
  CM: "MID_C",
  LCM: "MID_C",
  RCM: "MID_C",
  AM: "MID_A",
  CAM: "MID_A",
  LM: "WIDE_M",
  RM: "WIDE_M",
  LW: "WIDE_A",
  RW: "WIDE_A",
  ST: "FWD",
  LST: "FWD",
  RST: "FWD",
  CF: "FWD",
  FIXO: "DEF_C",
  CD: "DEF_C",
  LD: "DEF_W",
  RD: "DEF_W",
  ALA_L: "WIDE_M",
  ALA_R: "WIDE_M",
  PIVO: "FWD",
  LF: "FWD",
  RF: "FWD",
  LS: "FWD",
  RS: "FWD",
};

function normPos(pos?: string | null): string {
  return (pos || "").trim().toUpperCase();
}

function getSlotAttributeScore(attrs: AttributeMap, slotLabel: string): number {
  const pos = normPos(slotLabel);
  const defAvg = (attrs.tackling + attrs.interceptions + attrs.marking) / 3;
  const gkAvg = (attrs.reflexes + attrs.handling + attrs.distribution) / 3;

  if (pos === "GK") return gkAvg * 0.85 + attrs.composure * 0.15;
  if (pos === "CB" || pos === "LCB" || pos === "RCB" || pos === "FIXO" || pos === "CD") {
    return defAvg * 0.55 + attrs.strength * 0.2 + attrs.aerial * 0.15 + attrs.passing * 0.1;
  }
  if (pos === "LB" || pos === "RB" || pos === "LWB" || pos === "RWB" || pos === "LD" || pos === "RD") {
    return attrs.pace * 0.3 + attrs.stamina * 0.25 + defAvg * 0.25 + attrs.crossing * 0.2;
  }
  if (pos === "DM" || pos === "CDM") {
    return defAvg * 0.35 + attrs.passing * 0.3 + attrs.vision * 0.2 + attrs.stamina * 0.15;
  }
  if (pos === "CM" || pos === "LCM" || pos === "RCM") {
    return attrs.passing * 0.35 + attrs.vision * 0.25 + attrs.stamina * 0.2 + attrs.dribbling * 0.2;
  }
  if (pos === "AM" || pos === "CAM" || pos === "LAM" || pos === "RAM") {
    return attrs.vision * 0.3 + attrs.passing * 0.25 + attrs.dribbling * 0.25 + attrs.finishing * 0.2;
  }
  if (pos === "LW" || pos === "RW" || pos === "LM" || pos === "RM" || pos === "ALA_L" || pos === "ALA_R") {
    return attrs.pace * 0.3 + attrs.dribbling * 0.3 + attrs.crossing * 0.2 + attrs.finishing * 0.2;
  }
  // ST / CF / PIVO / LF / RF / LS / RS
  return attrs.finishing * 0.4 + attrs.composure * 0.2 + attrs.pace * 0.2 + attrs.strength * 0.2;
}

/**
 * Scores a player against a specific formation slot using position fit + core tactical attributes.
 */
export function scorePlayerForSlot(player: PlayerRosterItem, slot: FormationSlot): number {
  const slotPos = normPos(slot.label);
  const playerPos = normPos(player.position);
  const altPositions = (player.canAlsoPlay || []).map(normPos);

  const isSlotGk = slotPos === "GK";
  const isPlayerGk = playerPos === "GK" || altPositions.includes("GK");

  let posFit = 0;
  if (playerPos === slotPos) {
    posFit = isSlotGk ? 65 : 45;
  } else if (altPositions.includes(slotPos)) {
    posFit = 32;
  } else if (LINE_FAMILY[playerPos] && LINE_FAMILY[playerPos] === LINE_FAMILY[slotPos]) {
    posFit = 24;
  } else if (isSlotGk !== isPlayerGk) {
    posFit = -45;
  } else {
    posFit = 6;
  }

  const attrs = deriveAttributes(player).value.attributes;
  const attrScore = getSlotAttributeScore(attrs, slotPos);
  return posFit + attrScore * 0.75;
}

/**
 * Builds the optimal Starting XI from existing roster/bench players without overwriting
 * players already placed on the pitch.
 */
export function buildOptimalXIFromRoster(
  slots: FormationSlot[],
  availablePlayers: PlayerRosterItem[],
  existingAssignments: Record<string, PlayerRosterItem> = {},
  availabilityMap?: Record<string, AvailabilityStatus>
): {
  nextAssignments: Record<string, PlayerRosterItem>;
  newlyAssignedSlotIds: string[];
} {
  const nextAssignments: Record<string, PlayerRosterItem> = { ...existingAssignments };
  const usedPlayerIds = new Set<string>(
    Object.values(existingAssignments)
      .filter(Boolean)
      .map((p) => p.id)
  );

  const emptySlots = slots.filter((s) => !nextAssignments[s.id]);
  const candidates = availablePlayers.filter(
    (p) => !usedPlayerIds.has(p.id) && availabilityMap?.[p.id] !== "out"
  );
  const newlyAssignedSlotIds: string[] = [];

  if (emptySlots.length === 0 || candidates.length === 0) {
    return { nextAssignments, newlyAssignedSlotIds };
  }

  // Score every (slot, candidate) pair and assign highest-scoring valid pairs greedily
  const pairs: Array<{ slot: FormationSlot; player: PlayerRosterItem; score: number }> = [];
  for (const slot of emptySlots) {
    for (const player of candidates) {
      pairs.push({ slot, player, score: scorePlayerForSlot(player, slot) });
    }
  }
  pairs.sort((a, b) => b.score - a.score);

  const filledSlots = new Set<string>();
  for (const pair of pairs) {
    if (filledSlots.has(pair.slot.id) || usedPlayerIds.has(pair.player.id)) continue;
    nextAssignments[pair.slot.id] = {
      ...pair.player,
      status: "starter",
      slotId: pair.slot.id,
      slotLabel: pair.slot.label,
      pitchX: pair.slot.x,
      pitchY: pair.slot.y,
    };
    filledSlots.add(pair.slot.id);
    usedPlayerIds.add(pair.player.id);
    newlyAssignedSlotIds.push(pair.slot.id);
    if (filledSlots.size === emptySlots.length) break;
  }

  return { nextAssignments, newlyAssignedSlotIds };
}

function isGerman(language?: string | null): boolean {
  if (!language) return false;
  const l = language.trim().toLowerCase();
  return l === "de" || l.includes("deutsch") || l.includes("german");
}

function buildFormationReason(
  formation: Formation,
  metrics: FormationRecommendation["keyMetrics"],
  de: boolean
): string {
  const id = formation.id;
  if (id.startsWith("1-2-1")) {
    return de
      ? `Raute 1-2-1 nutzt Fixo-Absicherung und Pivo-Wandspiel (${metrics.avgPassing} Passspiel).`
      : `1-2-1 Diamond pairs Fixo build-up (${metrics.avgPassing} passing) with wide Ala rotations around a target Pivo.`;
  }
  if (id.startsWith("2-2")) {
    return de
      ? `2-2 Box bietet symmetrische Passdreiecke (${metrics.avgPassing} Passspiel) für schnelles Umschalten.`
      : `2-2 Box creates clean rotation triangles (${metrics.avgPassing} passing) and balanced 5v5 transitions.`;
  }
  if (id.startsWith("3-1")) {
    return de
      ? `3-1 Block sichert die Restverteidigung (${metrics.avgDefending}) vor einem klaren Pivo.`
      : `3-1 Low Block anchors deep defending (${metrics.avgDefending}) behind a direct Pivo outlet.`;
  }
  if (id.startsWith("2-3-1")) {
    return de
      ? `2-3-1 Standard verbindet Zweier-Aufbau mit breitem Dreier-Mittelfeld (${metrics.avgPassing} Passspiel).`
      : `2-3-1 Standard balances twin CB distribution (${metrics.avgPassing} passing) with a 3-player midfield wave.`;
  }
  if (id.startsWith("3-2-1")) {
    return de
      ? `3-2-1 Kompakt stärkt das Zentrum (${metrics.avgDefending} Abwehr) hinter der Spitze.`
      : `3-2-1 Compact reinforces a three-defender base (${metrics.avgDefending} defence) with twin pivots.`;
  }
  if (id.startsWith("2-1-2-1")) {
    return de
      ? `2-1-2-1 Raute öffnet Halbräume (${metrics.avgPassing} Passspiel) mit tiefem Sechser.`
      : `2-1-2-1 Diamond unlocks half-space combinations (${metrics.avgPassing} passing) ahead of a holding CDM.`;
  }
  if (id.startsWith("3-2-3")) {
    return de
      ? `3-2-3 Hybrid kombiniert Dreierkette mit Flügelbreite (${metrics.avgPace} Tempo).`
      : `3-2-3 Hybrid pairs a back-three build-up with wide wingers (${metrics.avgPace} pace) in 9v9.`;
  }
  if (id.startsWith("3-3-2")) {
    return de
      ? `3-3-2 Kontrolle dominiert das Mittelfeld (${metrics.avgPassing} Passspiel) vor zwei Spitzen.`
      : `3-3-2 Control gives central midfield superiority (${metrics.avgPassing} passing) behind twin strikers.`;
  }
  if (id.startsWith("2-4-2")) {
    return de
      ? `2-4-2 Pressing nutzt hohes Tempo (${metrics.avgPace}) für frühe Ballgewinne.`
      : `2-4-2 High Press pushes four midfielders high (${metrics.avgPace} pace) to trap build-up early.`;
  }
  if (id.startsWith("3-5-2")) {
    return de
      ? `${metrics.cbCount} starke Innenverteidiger + ${metrics.strikerCount} Spitzen mit hohem Tempo (${metrics.avgPace}) machen 3-5-2 ideal für Flügel-Überzahl.`
      : `${metrics.cbCount} natural CBs + ${metrics.strikerCount} strikers with ${metrics.avgPace} avg pace unlock 3-5-2 wing-back overloads.`;
  }
  if (id.startsWith("5-3-2")) {
    return de
      ? `Hohe Defensivstärke (${metrics.avgDefending}) und ${metrics.cbCount} Innenverteidiger stützen eine kompakte 5er-Kette mit Konter-Duo.`
      : `High defensive rating (${metrics.avgDefending}) and ${metrics.cbCount} CBs anchor a compact back five with a strike pair.`;
  }
  if (id.startsWith("4-4-2")) {
    return de
      ? `${metrics.strikerCount} treffsichere Spitzen und starkes Flügeltempo (${metrics.avgPace}) passen perfekt zu zwei klaren Viererketten.`
      : `${metrics.strikerCount} strikers and ${metrics.avgPace} avg pace suit classic two-bank pressing and direct wide breaks.`;
  }
  if (id.startsWith("4-2-3-1")) {
    return de
      ? `Starkes Passspiel (${metrics.avgPassing}) im Zentrum schafft Kontrolle zwischen den Linien hinter einer klaren Spitze.`
      : `Strong central passing (${metrics.avgPassing}) controls half-spaces with double-pivot protection behind a lone #9.`;
  }
  if (id.startsWith("4-1-4-1")) {
    return de
      ? `Ausgewogenes Passspiel (${metrics.avgPassing}) und ${metrics.wideCount} Außenspieler sichern kompakte Pressing-Ketten.`
      : `Balanced passing (${metrics.avgPassing}) and ${metrics.wideCount} wide runners support compact midfield pressing waves.`;
  }
  if (id.startsWith("4-3-3") || id.startsWith("4-1-2-3")) {
    return de
      ? `${metrics.wideCount} Flügelspieler und ${metrics.avgPace} Tempo ermöglichen hohes Pressing und breite Angriffe.`
      : `${metrics.wideCount} wide attackers and ${metrics.avgPace} avg pace maximize high pressing and front-three width.`;
  }
  return de
    ? `Optimale Kader-Passung (${metrics.avgPassing} Passspiel, ${metrics.avgDefending} Abwehr) für alle ${formation.slots.length} Positionen.`
    : `Optimal squad balance (${metrics.avgPassing} passing, ${metrics.avgDefending} defence) across all ${formation.slots.length} slots.`;
}

/**
 * Evaluates all available formations once >= 11 players exist and returns the #1
 * best-suited formation with a specific attribute-backed tactical reason.
 */
export function recommendBestFormation(
  players: PlayerRosterItem[],
  language?: string | null,
  format?: MatchFormat | string | null
): FormationRecommendation | null {
  const fmt = normalizeMatchFormat(format);
  const fmtCfg = getFormatConfig(fmt);
  const requiredCount = fmt === "11v11" ? 11 : fmtCfg.playerCount;
  if (players.length < requiredCount) return null;

  const de = isGerman(language);
  const profiles = players.map((p) => ({
    player: p,
    pos: normPos(p.position),
    attrs: deriveAttributes(p).value.attributes,
  }));

  const cbCount = profiles.filter((x) => ["CB", "LCB", "RCB", "FIXO", "CD"].includes(x.pos)).length;
  const strikerCount = profiles.filter((x) => ["ST", "CF", "LST", "RST", "PIVO", "LS", "RS", "LF", "RF"].includes(x.pos)).length;
  const wideCount = profiles.filter((x) => ["LW", "RW", "LM", "RM", "ALA_L", "ALA_R"].includes(x.pos)).length;
  const amCount = profiles.filter((x) => ["AM", "CAM", "LAM", "RAM"].includes(x.pos)).length;
  const dmCount = profiles.filter((x) => ["DM", "CDM"].includes(x.pos)).length;
  const wbCount = profiles.filter((x) => ["LB", "RB", "LWB", "RWB"].includes(x.pos)).length;

  const avgPassing = Math.round(
    profiles.reduce((sum, x) => sum + x.attrs.passing, 0) / profiles.length
  );
  const avgPace = Math.round(
    profiles.reduce((sum, x) => sum + x.attrs.pace, 0) / profiles.length
  );
  const avgDefending = Math.round(
    profiles.reduce(
      (sum, x) => sum + (x.attrs.tackling + x.attrs.interceptions + x.attrs.marking) / 3,
      0
    ) / profiles.length
  );

  const keyMetrics = {
    cbCount,
    strikerCount,
    wideCount,
    avgPassing,
    avgPace,
    avgDefending,
  };

  const candidateFormations: Formation[] =
    fmt === "11v11"
      ? Object.values(FORMATIONS)
      : fmtCfg.formations.map((f) => ({
          id: f.id,
          name: f.name,
          category: "4 at the back" as const,
          description: f.description,
          slots: f.slots.map((s) => ({
            id: s.id,
            label: s.label,
            role: s.role,
            x: s.x,
            y: s.y,
          })),
        }));

  let best: { formation: Formation; score: number } | null = null;

  for (const formation of candidateFormations) {
    const { nextAssignments } = buildOptimalXIFromRoster(formation.slots, players, {});
    const assignedEntries = Object.entries(nextAssignments);
    if (assignedEntries.length < requiredCount) continue;

    let slotTotal = 0;
    for (const slot of formation.slots) {
      const assigned = nextAssignments[slot.id];
      if (assigned) {
        slotTotal += scorePlayerForSlot(assigned, slot);
      }
    }
    const baseAvg = slotTotal / requiredCount; // typically ~60-115

    // Tactical shape alignment bonus
    let bonus = 0;
    if (formation.id === "3-5-2") {
      bonus += cbCount >= 3 ? 6 : -6;
      bonus += strikerCount >= 2 ? 5 : -4;
      bonus += wbCount >= 2 || wideCount >= 2 ? 3 : 0;
    } else if (formation.id === "5-3-2") {
      bonus += cbCount >= 3 ? 6 : -6;
      bonus += avgDefending >= 74 ? 4 : 0;
      bonus += strikerCount >= 2 ? 4 : 0;
    } else if (formation.id === "4-4-2") {
      bonus += strikerCount >= 2 ? 6 : -3;
      bonus += wideCount >= 2 ? 4 : 0;
    } else if (formation.id === "4-2-3-1") {
      bonus += amCount >= 1 ? 5 : 0;
      bonus += dmCount >= 1 ? 4 : 0;
      bonus += avgPassing >= 74 ? 3 : 0;
    } else if (formation.id === "4-3-3") {
      bonus += wideCount >= 2 ? 5 : -3;
      bonus += avgPace >= 74 ? 3 : 0;
    } else if (formation.id === "4-1-4-1") {
      bonus += dmCount >= 1 ? 4 : 0;
      bonus += wideCount >= 2 ? 3 : 0;
    }

    const totalScore = baseAvg + bonus;
    if (!best || totalScore > best.score) {
      best = { formation, score: totalScore };
    }
  }

  if (!best) return null;

  // Normalize raw score (~65..120) to clean percentage 72..99%
  const fitScore = Math.max(72, Math.min(99, Math.round(55 + best.score * 0.36)));

  return {
    formationId: best.formation.id,
    formationName: best.formation.name,
    fitScore,
    reason: buildFormationReason(best.formation, keyMetrics, de),
    keyMetrics,
  };
}
