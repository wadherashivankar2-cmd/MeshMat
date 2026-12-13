import { classifyRiskTier, type PassEvaluation, type ShotEvaluation } from "@/lib/engine";
import { getFormatConfig, normalizeMatchFormat, type MatchFormat } from "@/lib/formats";
import { getOpponent11, type OpponentMarker, type OpponentShape } from "@/lib/opponent-shapes";
import { SAMPLE_NEUTRAL_XI, SAMPLE_BENCH_RESERVES } from "@/lib/neutral-squad";
import type { PlayerRosterItem } from "@/lib/api";

export interface FormatSeedSquadResult {
  starters: PlayerRosterItem[];
  bench: PlayerRosterItem[];
}

/**
 * Populates exact 5 / 7 / 9 / 11 starters + bench for the selected MatchFormat.
 * Preserves exact 11v11 Seed XI behavior when format === "11v11".
 */
export function getFormatSeedSquad(format?: string | null): FormatSeedSquadResult {
  const fmt = normalizeMatchFormat(format);
  if (fmt === "11v11") {
    return {
      starters: SAMPLE_NEUTRAL_XI.map((p) => ({ ...p })),
      bench: SAMPLE_BENCH_RESERVES.map((p) => ({ ...p })),
    };
  }

  const cfg = getFormatConfig(fmt);
  const defaultFormation = cfg.formations[0];
  const allPool = [...SAMPLE_NEUTRAL_XI, ...SAMPLE_BENCH_RESERVES];

  const starters: PlayerRosterItem[] = [];
  const usedIds = new Set<string>();

  // Pick best-matching players for each slot in the format's default formation
  for (const slot of defaultFormation.slots) {
    const labelUpper = slot.label.toUpperCase();
    const match =
      allPool.find((p) => !usedIds.has(p.id) && p.position.toUpperCase() === labelUpper) ||
      allPool.find(
        (p) =>
          !usedIds.has(p.id) &&
          ((labelUpper === "FIXO" && p.position === "CB") ||
            (labelUpper === "ALA_L" && (p.position === "LW" || p.position === "LB")) ||
            (labelUpper === "ALA_R" && (p.position === "RW" || p.position === "CM" || p.position === "RB")) ||
            (labelUpper === "PIVO" && p.position === "ST") ||
            ((labelUpper === "LD" || labelUpper === "RD" || labelUpper === "CD") &&
              ["CB", "LB", "RB"].includes(p.position)) ||
            ((labelUpper === "LF" || labelUpper === "RF" || labelUpper === "LS" || labelUpper === "RS") &&
              ["ST", "LW", "RW", "AM"].includes(p.position)) ||
            ((labelUpper === "LCB" || labelUpper === "RCB") && ["CB", "LB", "RB"].includes(p.position)) ||
            ((labelUpper === "LM" || labelUpper === "RM" || labelUpper === "LAM" || labelUpper === "RAM") &&
              ["LW", "RW", "CM", "AM"].includes(p.position)) ||
            ((labelUpper === "LCM" || labelUpper === "RCM" || labelUpper === "CDM") &&
              ["CM", "DM", "AM"].includes(p.position)))
      ) ||
      allPool.find((p) => !usedIds.has(p.id) && p.position !== "GK");

    if (match) {
      usedIds.add(match.id);
      starters.push({
        ...match,
        status: "starter",
        playing: true,
        pitchX: slot.x,
        pitchY: slot.y,
        slotId: slot.id,
        slotLabel: slot.label,
      });
    }
  }

  const bench = allPool
    .filter((p) => !usedIds.has(p.id))
    .slice(0, 4)
    .map((p) => ({
      ...p,
      status: "bench" as const,
      playing: false,
      slotId: null,
      slotLabel: null,
    }));

  return { starters, bench };
}

/**
 * Returns format-appropriate opponent count (5, 7, 9, or 11) in defending shape.
 */
export function getFormatOpponents(
  format: MatchFormat | string | undefined,
  shape: OpponentShape | string
): OpponentMarker[] {
  const fmt = normalizeMatchFormat(format);
  if (fmt === "11v11") {
    return getOpponent11(shape);
  }

  if (fmt === "5v5") {
    if (shape === "5v5_3_1" || shape === "5_4_1" || shape === "low_block") {
      return [
        { id: "opp_gk", number: 1, name: "GK", role: "GK", x: 92, y: 50 },
        { id: "opp_ld", number: 4, name: "LD", role: "CB", x: 76, y: 26 },
        { id: "opp_cd", number: 5, name: "CD", role: "CB", x: 78, y: 50 },
        { id: "opp_rd", number: 6, name: "RD", role: "CB", x: 76, y: 74 },
        { id: "opp_pivo", number: 9, name: "PIVO", role: "ST", x: 54, y: 50 },
      ];
    }
    if (shape === "5v5_1_2_1" || shape === "4_3_3") {
      return [
        { id: "opp_gk", number: 1, name: "GK", role: "GK", x: 92, y: 50 },
        { id: "opp_fixo", number: 4, name: "FIXO", role: "CB", x: 72, y: 50 },
        { id: "opp_ala_l", number: 7, name: "ALA_L", role: "LM", x: 48, y: 24 },
        { id: "opp_ala_r", number: 11, name: "ALA_R", role: "RM", x: 48, y: 76 },
        { id: "opp_pivo", number: 9, name: "PIVO", role: "ST", x: 34, y: 50 },
      ];
    }
    // 5v5_2_2 (default)
    return [
      { id: "opp_gk", number: 1, name: "GK", role: "GK", x: 92, y: 50 },
      { id: "opp_ld", number: 4, name: "LD", role: "CB", x: 74, y: 30 },
      { id: "opp_rd", number: 5, name: "RD", role: "CB", x: 74, y: 70 },
      { id: "opp_lf", number: 8, name: "LF", role: "CM", x: 46, y: 32 },
      { id: "opp_rf", number: 9, name: "RF", role: "ST", x: 46, y: 68 },
    ];
  }

  if (fmt === "7v7") {
    if (shape === "7v7_3_2_1" || shape === "5_4_1") {
      return [
        { id: "opp_gk", number: 1, name: "GK", role: "GK", x: 92, y: 50 },
        { id: "opp_lcb", number: 4, name: "LCB", role: "CB", x: 78, y: 24 },
        { id: "opp_cb", number: 5, name: "CB", role: "CB", x: 80, y: 50 },
        { id: "opp_rcb", number: 6, name: "RCB", role: "CB", x: 78, y: 76 },
        { id: "opp_lcm", number: 8, name: "LCM", role: "CM", x: 60, y: 36 },
        { id: "opp_rcm", number: 10, name: "RCM", role: "CM", x: 60, y: 64 },
        { id: "opp_st", number: 9, name: "ST", role: "ST", x: 44, y: 50 },
      ];
    }
    if (shape === "7v7_2_1_2_1" || shape === "4_3_3") {
      return [
        { id: "opp_gk", number: 1, name: "GK", role: "GK", x: 92, y: 50 },
        { id: "opp_lcb", number: 4, name: "LCB", role: "CB", x: 78, y: 32 },
        { id: "opp_rcb", number: 5, name: "RCB", role: "CB", x: 78, y: 68 },
        { id: "opp_cdm", number: 6, name: "CDM", role: "DM", x: 64, y: 50 },
        { id: "opp_lam", number: 7, name: "LAM", role: "AM", x: 48, y: 26 },
        { id: "opp_ram", number: 11, name: "RAM", role: "AM", x: 48, y: 74 },
        { id: "opp_st", number: 9, name: "ST", role: "ST", x: 36, y: 50 },
      ];
    }
    // 7v7_2_3_1 (default)
    return [
      { id: "opp_gk", number: 1, name: "GK", role: "GK", x: 92, y: 50 },
      { id: "opp_lcb", number: 4, name: "LCB", role: "CB", x: 76, y: 32 },
      { id: "opp_rcb", number: 5, name: "RCB", role: "CB", x: 76, y: 68 },
      { id: "opp_lm", number: 7, name: "LM", role: "LM", x: 56, y: 20 },
      { id: "opp_cm", number: 8, name: "CM", role: "CM", x: 58, y: 50 },
      { id: "opp_rm", number: 11, name: "RM", role: "RM", x: 56, y: 80 },
      { id: "opp_st", number: 9, name: "ST", role: "ST", x: 42, y: 50 },
    ];
  }

  // 9v9
  if (shape === "9v9_3_2_3" || shape === "4_3_3") {
    return [
      { id: "opp_gk", number: 1, name: "GK", role: "GK", x: 92, y: 50 },
      { id: "opp_lcb", number: 4, name: "LCB", role: "CB", x: 78, y: 24 },
      { id: "opp_cb", number: 5, name: "CB", role: "CB", x: 80, y: 50 },
      { id: "opp_rcb", number: 6, name: "RCB", role: "CB", x: 78, y: 76 },
      { id: "opp_lcm", number: 8, name: "LCM", role: "CM", x: 60, y: 36 },
      { id: "opp_rcm", number: 10, name: "RCM", role: "CM", x: 60, y: 64 },
      { id: "opp_lw", number: 7, name: "LW", role: "LW", x: 40, y: 20 },
      { id: "opp_st", number: 9, name: "ST", role: "ST", x: 36, y: 50 },
      { id: "opp_rw", number: 11, name: "RW", role: "RW", x: 40, y: 80 },
    ];
  }
  if (shape === "9v9_2_4_2" || shape === "3_5_2") {
    return [
      { id: "opp_gk", number: 1, name: "GK", role: "GK", x: 92, y: 50 },
      { id: "opp_lcb", number: 4, name: "LCB", role: "CB", x: 76, y: 34 },
      { id: "opp_rcb", number: 5, name: "RCB", role: "CB", x: 76, y: 66 },
      { id: "opp_lm", number: 7, name: "LM", role: "LM", x: 58, y: 16 },
      { id: "opp_lcm", number: 8, name: "LCM", role: "CM", x: 60, y: 40 },
      { id: "opp_rcm", number: 10, name: "RCM", role: "CM", x: 60, y: 60 },
      { id: "opp_rm", number: 11, name: "RM", role: "RM", x: 58, y: 84 },
      { id: "opp_ls", number: 9, name: "LS", role: "ST", x: 42, y: 38 },
      { id: "opp_rs", number: 19, name: "RS", role: "ST", x: 42, y: 62 },
    ];
  }
  // 9v9_3_3_2 (default)
  return [
    { id: "opp_gk", number: 1, name: "GK", role: "GK", x: 92, y: 50 },
    { id: "opp_lcb", number: 4, name: "LCB", role: "CB", x: 78, y: 24 },
    { id: "opp_cb", number: 5, name: "CB", role: "CB", x: 80, y: 50 },
    { id: "opp_rcb", number: 6, name: "RCB", role: "CB", x: 78, y: 76 },
    { id: "opp_lm", number: 7, name: "LM", role: "LM", x: 58, y: 20 },
    { id: "opp_cm", number: 8, name: "CM", role: "CM", x: 60, y: 50 },
    { id: "opp_rm", number: 11, name: "RM", role: "RM", x: 58, y: 80 },
    { id: "opp_ls", number: 9, name: "LS", role: "ST", x: 43, y: 38 },
    { id: "opp_rs", number: 19, name: "RS", role: "ST", x: 43, y: 62 },
  ];
}

function pointToSegmentDistMetres(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * Calibrates shot xG distance decay per MatchFormat (`maxEffectiveShotM`).
 * Returns exact identity for 11v11.
 */
export function applyFormatShotCalibration(
  evaluation: ShotEvaluation,
  shooterPct: { x: number; y: number },
  format?: MatchFormat | string
): { evaluation: ShotEvaluation; distanceM: number } {
  const fmt = normalizeMatchFormat(format);
  if (fmt === "11v11") {
    return { evaluation, distanceM: evaluation.distanceM };
  }

  const cfg = getFormatConfig(fmt);
  const dxM = ((98.2 - shooterPct.x) / 100) * cfg.pitchLengthM;
  const dyM = ((50 - shooterPct.y) / 100) * cfg.pitchWidthM;
  const distM = Math.max(1, Math.round(Math.hypot(dxM, dyM) * 10) / 10);

  let prob = evaluation.successProbability;
  if (distM <= cfg.maxEffectiveShotM) {
    const closeness = 1 - distM / cfg.maxEffectiveShotM;
    prob += closeness * 0.1;
  } else {
    const overM = distM - cfg.maxEffectiveShotM;
    prob -= overM * 0.032;
  }

  const clampedProb = Math.max(0.03, Math.min(0.95, prob));
  const unlocked = distM <= cfg.maxEffectiveShotM * 1.45;

  return {
    distanceM: distM,
    evaluation: {
      ...evaluation,
      distanceM: distM,
      unlocked,
      successProbability: clampedProb,
      saveProbability: Math.max(0.02, 1 - clampedProb),
      riskTier: classifyRiskTier(clampedProb),
    },
  };
}

/**
 * Calibrates pass interception corridor, press turnover decay, offside rules,
 * and GK back-pass build-up outlets for 5v5, 7v7, 9v9. Identity for 11v11.
 */
export function applyFormatPassCalibration(
  evaluation: PassEvaluation,
  holder: { x: number; y: number; position?: string },
  receiver: { x: number; y: number; position?: string },
  opponents: Array<{ x: number; y: number; position?: string }>,
  format?: MatchFormat | string
): PassEvaluation {
  const fmt = normalizeMatchFormat(format);
  if (fmt === "11v11") {
    return evaluation;
  }

  const cfg = getFormatConfig(fmt);
  const ax = (holder.x / 100) * cfg.pitchLengthM;
  const ay = (holder.y / 100) * cfg.pitchWidthM;
  const bx = (receiver.x / 100) * cfg.pitchLengthM;
  const by = (receiver.y / 100) * cfg.pitchWidthM;
  const passDistM = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) * 10) / 10);

  // 1. Corridor interception scaling
  const corridorRadiusM = 2.6 * cfg.interceptionCorridorScale;
  let corridorDefenders = 0;
  let pressCount = 0;

  for (const opp of opponents) {
    if ((opp.position || "").toUpperCase() === "GK") continue;
    const ox = (opp.x / 100) * cfg.pitchLengthM;
    const oy = (opp.y / 100) * cfg.pitchWidthM;
    const laneDist = pointToSegmentDistMetres(ox, oy, ax, ay, bx, by);
    if (laneDist <= corridorRadiusM && Math.hypot(ox - ax, oy - ay) > 1.2) {
      corridorDefenders += 1;
    }
    const holderDist = Math.hypot(ox - ax, oy - ay);
    const recvDist = Math.hypot(ox - bx, oy - by);
    if (holderDist <= 5.2 || recvDist <= 4.5) {
      pressCount += 1;
    }
  }

  let prob = evaluation.successProbability;
  let unlocked = evaluation.unlocked;
  let offside = evaluation.offside;

  // Offside calibration per format
  if (cfg.offsideRule === "none" || cfg.offsideRule === "retreat_line") {
    if (offside) {
      offside = false;
      prob = Math.min(0.96, prob + 0.12);
    }
  } else if (cfg.offsideRule === "final_third" && offside && receiver.x < 66.7) {
    offside = false;
    prob = Math.min(0.96, prob + 0.12);
  }

  // Defender corridor interception penalty
  if (corridorDefenders > 0) {
    const extraCorridorPenalty =
      corridorDefenders * (cfg.interceptionCorridorScale - 1.0) * 0.12;
    prob -= extraCorridorPenalty;
  }

  // Press turnover decay penalty
  if (pressCount > 0) {
    const pressDecay =
      Math.min(2, pressCount) * (cfg.pressTurnoverDecayScale - 1.0) * 0.045;
    prob -= pressDecay;
  }

  // GK back-pass build-up outlet enabled in 5v5 and 7v7
  const isGkOutlet =
    cfg.gkBackPassOutlet &&
    (receiver.position || "").toUpperCase() === "GK" &&
    receiver.x < holder.x;
  if (isGkOutlet) {
    unlocked = true;
    prob = Math.max(prob, 0.84) + (fmt === "5v5" ? 0.06 : 0.04);
  }

  const clampedProb = Math.max(0.05, Math.min(0.97, prob));
  const interceptionProb = Math.min(
    0.85,
    Math.max(0.02, (1 - clampedProb) * 0.72 * cfg.interceptionCorridorScale)
  );

  return {
    ...evaluation,
    distanceM: passDistM,
    defendersInLane: Math.max(evaluation.defendersInLane, corridorDefenders),
    offside,
    unlocked,
    successProbability: clampedProb,
    interceptionProbability: interceptionProb,
    riskTier: classifyRiskTier(clampedProb),
  };
}
