import { z } from "zod";
import { buildAttributeProfile, clampAttribute } from "./attributes";
import { ENGINE_CONFIG } from "./config";
import {
  POSITION_CODES,
  type AnyAttributeKey,
  type AttributeKey,
  type AttributeMap,
  type EnginePlayer,
  type OptionalAttributeKey,
  type PositionCode,
  type Zone,
  type ZoneCoord,
  type ZoneFitResult,
} from "./types";

const POSITION_ALIASES: Record<string, PositionCode> = {
  GK: "GK",
  CB: "CB",
  LCB: "CB",
  RCB: "CB",
  LB: "LB",
  RB: "RB",
  LWB: "LWB",
  RWB: "RWB",
  DM: "DM",
  CDM: "DM",
  LDM: "DM",
  RDM: "DM",
  CM: "CM",
  LCM: "CM",
  RCM: "CM",
  AM: "AM",
  CAM: "AM",
  LAM: "AM",
  RAM: "AM",
  LM: "LM",
  RM: "RM",
  LW: "LW",
  LF: "LW",
  RW: "RW",
  RF: "RW",
  SS: "SS",
  CF: "SS",
  ST: "ST",
};

const COL_NAMES = [
  "own_box",
  "own_third",
  "mid_def",
  "mid_att",
  "att_third",
  "opp_box",
] as const;

const ROW_NAMES = [
  "left_wing",
  "left_half",
  "center",
  "right_half",
  "right_wing",
] as const;

export const POSITION_BASELINES: Record<PositionCode, AttributeMap> = {
  GK: buildAttributeProfile(45, {
    reflexes: 76,
    handling: 74,
    distribution: 68,
    positioning: 72,
    composure: 59,
    aerial: 66,
    agility: 64,
    finishing: 20,
    tackling: 28,
    dribbling: 35,
  }),
  CB: buildAttributeProfile(55, {
    tackling: 76,
    marking: 75,
    interceptions: 74,
    aerial: 74,
    strength: 75,
    positioning: 73,
    composure: 66,
    passing: 64,
    longPassing: 62,
    pace: 62,
    finishing: 38,
    reflexes: 20,
    handling: 18,
    distribution: 35,
  }),
  LB: buildAttributeProfile(60, {
    tackling: 71,
    marking: 69,
    pace: 73,
    acceleration: 73,
    stamina: 74,
    crossing: 70,
    passing: 66,
    interceptions: 68,
    dribbling: 65,
    workRate: 72,
    reflexes: 20,
    handling: 18,
    distribution: 30,
  }),
  RB: buildAttributeProfile(60, {
    tackling: 71,
    marking: 69,
    pace: 73,
    acceleration: 73,
    stamina: 74,
    crossing: 70,
    passing: 66,
    interceptions: 68,
    dribbling: 65,
    workRate: 72,
    reflexes: 20,
    handling: 18,
    distribution: 30,
  }),
  LWB: buildAttributeProfile(61, {
    pace: 75,
    acceleration: 75,
    stamina: 76,
    crossing: 73,
    dribbling: 69,
    passing: 68,
    tackling: 67,
    workRate: 75,
    reflexes: 20,
    handling: 18,
    distribution: 30,
  }),
  RWB: buildAttributeProfile(61, {
    pace: 75,
    acceleration: 75,
    stamina: 76,
    crossing: 73,
    dribbling: 69,
    passing: 68,
    tackling: 67,
    workRate: 75,
    reflexes: 20,
    handling: 18,
    distribution: 30,
  }),
  DM: buildAttributeProfile(62, {
    interceptions: 75,
    tackling: 74,
    positioning: 74,
    passing: 73,
    composure: 72,
    stamina: 73,
    strength: 70,
    marking: 72,
    longPassing: 71,
    pressing: 72,
    reflexes: 20,
    handling: 18,
    distribution: 35,
  }),
  CM: buildAttributeProfile(64, {
    passing: 74,
    vision: 72,
    firstTouch: 72,
    stamina: 74,
    composure: 71,
    dribbling: 69,
    interceptions: 67,
    pressing: 70,
    workRate: 72,
    longPassing: 70,
    setPieces: 70,
    reflexes: 20,
    handling: 18,
    distribution: 35,
  }),
  AM: buildAttributeProfile(62, {
    vision: 76,
    passing: 75,
    firstTouch: 75,
    dribbling: 74,
    composure: 70,
    finishing: 69,
    longShots: 70,
    setPieces: 74,
    agility: 72,
    positioning: 70,
    tackling: 46,
    reflexes: 20,
    handling: 18,
    distribution: 30,
  }),
  LM: buildAttributeProfile(61, {
    pace: 74,
    acceleration: 74,
    crossing: 73,
    dribbling: 72,
    stamina: 73,
    passing: 69,
    workRate: 71,
    firstTouch: 70,
    reflexes: 20,
    handling: 18,
    distribution: 30,
  }),
  RM: buildAttributeProfile(61, {
    pace: 74,
    acceleration: 74,
    crossing: 73,
    dribbling: 72,
    stamina: 73,
    passing: 69,
    workRate: 71,
    firstTouch: 70,
    reflexes: 20,
    handling: 18,
    distribution: 30,
  }),
  LW: buildAttributeProfile(60, {
    pace: 77,
    acceleration: 77,
    dribbling: 76,
    firstTouch: 73,
    crossing: 71,
    finishing: 70,
    agility: 75,
    vision: 69,
    tackling: 40,
    reflexes: 20,
    handling: 18,
    distribution: 28,
  }),
  RW: buildAttributeProfile(60, {
    pace: 77,
    acceleration: 77,
    dribbling: 76,
    firstTouch: 73,
    crossing: 71,
    finishing: 70,
    agility: 75,
    vision: 69,
    tackling: 40,
    reflexes: 20,
    handling: 18,
    distribution: 28,
  }),
  SS: buildAttributeProfile(60, {
    finishing: 75,
    firstTouch: 74,
    dribbling: 74,
    vision: 73,
    composure: 70,
    positioning: 74,
    acceleration: 72,
    agility: 73,
    tackling: 38,
    reflexes: 20,
    handling: 18,
    distribution: 28,
  }),
  ST: buildAttributeProfile(57, {
    finishing: 78,
    positioning: 76,
    composure: 73,
    aerial: 71,
    strength: 71,
    firstTouch: 71,
    acceleration: 72,
    pace: 71,
    longShots: 69,
    tackling: 34,
    marking: 34,
    reflexes: 20,
    handling: 18,
    distribution: 25,
  }),
};

export const OPTIONAL_POSITION_BASELINES: Record<
  PositionCode,
  Record<OptionalAttributeKey, number>
> = {
  GK: { offBallMovement: 40 },
  CB: { offBallMovement: 48 },
  LB: { offBallMovement: 64 },
  RB: { offBallMovement: 64 },
  LWB: { offBallMovement: 68 },
  RWB: { offBallMovement: 68 },
  DM: { offBallMovement: 62 },
  CM: { offBallMovement: 68 },
  AM: { offBallMovement: 76 },
  LM: { offBallMovement: 70 },
  RM: { offBallMovement: 70 },
  LW: { offBallMovement: 75 },
  RW: { offBallMovement: 75 },
  SS: { offBallMovement: 77 },
  ST: { offBallMovement: 78 },
};

export function getOptionalPositionBaseline(
  position: unknown
): Record<OptionalAttributeKey, number> {
  const norm = normalizePosition(position);
  return { ...OPTIONAL_POSITION_BASELINES[norm.position] };
}

export const NATURAL_ZONES: Record<PositionCode, ZoneCoord[]> = {
  GK: [{ col: 0, row: 2 }],
  CB: [
    { col: 1, row: 1 },
    { col: 1, row: 2 },
    { col: 1, row: 3 },
  ],
  LB: [
    { col: 1, row: 0 },
    { col: 2, row: 0 },
  ],
  RB: [
    { col: 1, row: 4 },
    { col: 2, row: 4 },
  ],
  LWB: [
    { col: 2, row: 0 },
    { col: 3, row: 0 },
  ],
  RWB: [
    { col: 2, row: 4 },
    { col: 3, row: 4 },
  ],
  DM: [
    { col: 2, row: 1 },
    { col: 2, row: 2 },
    { col: 2, row: 3 },
  ],
  CM: [
    { col: 2, row: 2 },
    { col: 3, row: 1 },
    { col: 3, row: 2 },
    { col: 3, row: 3 },
  ],
  AM: [
    { col: 4, row: 1 },
    { col: 4, row: 2 },
    { col: 4, row: 3 },
  ],
  LM: [
    { col: 3, row: 0 },
    { col: 4, row: 0 },
  ],
  RM: [
    { col: 3, row: 4 },
    { col: 4, row: 4 },
  ],
  LW: [
    { col: 4, row: 0 },
    { col: 5, row: 0 },
    { col: 5, row: 1 },
  ],
  RW: [
    { col: 4, row: 4 },
    { col: 5, row: 4 },
    { col: 5, row: 3 },
  ],
  SS: [
    { col: 4, row: 2 },
    { col: 5, row: 2 },
  ],
  ST: [
    { col: 5, row: 1 },
    { col: 5, row: 2 },
    { col: 5, row: 3 },
  ],
};

const ZoneCoordSchema = z.object({
  col: z.number().int().min(0).max(ENGINE_CONFIG.pitch.gridCols - 1),
  row: z.number().int().min(0).max(ENGINE_CONFIG.pitch.gridRows - 1),
});

export function buildZone(col: number, row: number): Zone {
  const c = Math.max(0, Math.min(ENGINE_CONFIG.pitch.gridCols - 1, Math.round(col)));
  const r = Math.max(0, Math.min(ENGINE_CONFIG.pitch.gridRows - 1, Math.round(row)));
  const colWidth = ENGINE_CONFIG.pitch.lengthM / ENGINE_CONFIG.pitch.gridCols;
  const rowHeight = ENGINE_CONFIG.pitch.widthM / ENGINE_CONFIG.pitch.gridRows;
  return {
    col: c,
    row: r,
    id: `${COL_NAMES[c]}:${ROW_NAMES[r]}`,
    label: `${COL_NAMES[c]} / ${ROW_NAMES[r]}`,
    xMinM: c * colWidth,
    xMaxM: (c + 1) * colWidth,
    yMinM: r * rowHeight,
    yMaxM: (r + 1) * rowHeight,
  };
}

export function normalizeZone(input: unknown): { zone: Zone; warnings: string[] } {
  const parsed = ZoneCoordSchema.safeParse(input);
  if (parsed.success) {
    return { zone: buildZone(parsed.data.col, parsed.data.row), warnings: [] };
  }
  return {
    zone: buildZone(2, 2),
    warnings: ["Invalid zone coordinates; fell back to central zone (col=2, row=2)."],
  };
}

export function normalizePosition(input: unknown): {
  position: PositionCode;
  warnings: string[];
} {
  if (typeof input === "string") {
    const key = input.trim().toUpperCase();
    const mapped = POSITION_ALIASES[key];
    if (mapped) {
      return { position: mapped, warnings: [] };
    }
    if ((POSITION_CODES as readonly string[]).includes(key)) {
      return { position: key as PositionCode, warnings: [] };
    }
  }
  return {
    position: "CM",
    warnings: [`Unknown position "${String(input)}"; fell back to CM baseline.`],
  };
}

export function getPositionBaseline(position: unknown): {
  attributes: AttributeMap;
  position: PositionCode;
  warnings: string[];
} {
  const norm = normalizePosition(position);
  const base = POSITION_BASELINES[norm.position];
  const copy = { ...base };
  for (const k of Object.keys(copy) as AttributeKey[]) {
    copy[k] = clampAttribute(copy[k]);
  }
  return { attributes: copy, position: norm.position, warnings: norm.warnings };
}

export function relevantAttributesForZone(zone: Zone): AnyAttributeKey[] {
  const attrs = new Set<AnyAttributeKey>();
  if (zone.col === 0 && zone.row === 2) {
    attrs.add("reflexes");
    attrs.add("handling");
    attrs.add("distribution");
    attrs.add("positioning");
  } else if (zone.col <= 1) {
    attrs.add("tackling");
    attrs.add("marking");
    attrs.add("interceptions");
    attrs.add("positioning");
    attrs.add("aerial");
  } else if (zone.col <= 3) {
    attrs.add("passing");
    attrs.add("vision");
    attrs.add("firstTouch");
    attrs.add("composure");
    attrs.add("interceptions");
    attrs.add("pressing");
    attrs.add("workRate");
  } else if (zone.col === 4) {
    attrs.add("passing");
    attrs.add("vision");
    attrs.add("dribbling");
    attrs.add("firstTouch");
    attrs.add("longShots");
    attrs.add("offBallMovement");
  } else {
    // col 5: opponent box / final third
    attrs.add("finishing");
    attrs.add("dribbling");
    attrs.add("firstTouch");
    attrs.add("composure");
    attrs.add("positioning");
    attrs.add("offBallMovement");
  }

  if (zone.row === 0 || zone.row === 4) {
    attrs.add("crossing");
    attrs.add("pace");
    attrs.add("dribbling");
    attrs.add("workRate");
  }

  return Array.from(attrs);
}

export function zoneFit(
  player: Pick<EnginePlayer, "position" | "canAlsoPlay"> | unknown,
  zoneInput: ZoneCoord | unknown
): ZoneFitResult {
  const warnings: string[] = [];
  const { zone, warnings: zWarnings } = normalizeZone(zoneInput);
  warnings.push(...zWarnings);

  const rawPos =
    player && typeof player === "object" && "position" in player
      ? (player as EnginePlayer).position
      : undefined;
  const { position, warnings: pWarnings } = normalizePosition(rawPos);
  warnings.push(...pWarnings);

  const rawAlso =
    player &&
    typeof player === "object" &&
    "canAlsoPlay" in player &&
    Array.isArray((player as EnginePlayer).canAlsoPlay)
      ? (player as EnginePlayer).canAlsoPlay
      : [];

  const allPositions: PositionCode[] = [position];
  for (const alt of rawAlso) {
    const normAlt = normalizePosition(alt);
    if (normAlt.warnings.length > 0) {
      warnings.push(...normAlt.warnings);
    } else if (!allPositions.includes(normAlt.position)) {
      allPositions.push(normAlt.position);
    }
  }

  let minDistance = Infinity;
  for (const pos of allPositions) {
    for (const nat of NATURAL_ZONES[pos]) {
      const dist = Math.abs(nat.col - zone.col) + Math.abs(nat.row - zone.row);
      if (dist < minDistance) {
        minDistance = dist;
      }
    }
  }

  const isNatural = minDistance === 0;
  const rawPenalty = isNatural
    ? 0
    : Math.min(
        ENGINE_CONFIG.positionFit.penaltyCap,
        minDistance * ENGINE_CONFIG.positionFit.penaltyPerZone
      );

  return {
    penalty: rawPenalty,
    distance: minDistance,
    isNatural,
    zone,
    relevantAttributes: relevantAttributesForZone(zone),
    warnings,
  };
}
