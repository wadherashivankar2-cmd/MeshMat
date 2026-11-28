import { ENGINE_CONFIG } from "./config";
import {
  NATURAL_ZONES,
  buildZone,
  normalizePosition,
  relevantAttributesForZone,
} from "./positions";
import type {
  DynamicFitResult,
  DynamicZoneBounds,
  DynamicZoneContext,
  DynamicZoneRoleGroup,
  EnginePlayer,
  PositionCode,
  PossessionPhase,
  Zone,
} from "./types";

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function clamp01(val: number): number {
  return clamp(val, 0, 1);
}

export function roleGroupForPosition(positionInput: unknown): DynamicZoneRoleGroup {
  const pos = normalizePosition(positionInput).position;
  if (pos === "GK") return "GK";
  if (pos === "CB") return "CB";
  if (pos === "LB" || pos === "RB" || pos === "LWB" || pos === "RWB") return "FB";
  if (pos === "DM" || pos === "CM" || pos === "AM") return "MID";
  if (pos === "LM" || pos === "RM" || pos === "LW" || pos === "RW") return "WIDE";
  return "FWD";
}

export function coordsToGridZone(xM: number, yM: number): Zone {
  const pCfg = ENGINE_CONFIG.pitch;
  const safeX = Number.isFinite(xM) ? clamp(xM, 0, pCfg.lengthM - 0.001) : pCfg.lengthM / 2;
  const safeY = Number.isFinite(yM) ? clamp(yM, 0, pCfg.widthM - 0.001) : pCfg.widthM / 2;
  const col = Math.floor((safeX / pCfg.lengthM) * pCfg.gridCols);
  const row = Math.floor((safeY / pCfg.widthM) * pCfg.gridRows);
  return buildZone(col, row);
}

export function defaultSlotAnchorForPosition(positionInput: unknown): {
  x: number;
  y: number;
  position: PositionCode;
} {
  const pos = normalizePosition(positionInput).position;
  const natZones = NATURAL_ZONES[pos] ?? [{ col: 2, row: 2 }];
  let sumX = 0;
  let sumY = 0;
  for (const coord of natZones) {
    const z = buildZone(coord.col, coord.row);
    sumX += (z.xMinM + z.xMaxM) / 2;
    sumY += (z.yMinM + z.yMaxM) / 2;
  }
  return {
    x: sumX / natZones.length,
    y: sumY / natZones.length,
    position: pos,
  };
}

export function resolvePhase(context?: DynamicZoneContext | null): PossessionPhase | null {
  if (!context) return null;
  if (context.phase === "in_possession" || context.phase === "out_of_possession") {
    return context.phase;
  }
  if (context.possession === "own" || context.possession === "in_possession") {
    return "in_possession";
  }
  if (context.possession === "opponent" || context.possession === "out_of_possession") {
    return "out_of_possession";
  }
  return null;
}

function hasValidBallAndPhase(context?: DynamicZoneContext | null): {
  ballX: number;
  ballY: number;
  phase: PossessionPhase;
} | null {
  if (!context || !context.ball) return null;
  const { x, y } = context.ball;
  if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) {
    return null;
  }
  const phase = resolvePhase(context);
  if (!phase) return null;
  const pCfg = ENGINE_CONFIG.pitch;
  return {
    ballX: clamp(x, 0, pCfg.lengthM),
    ballY: clamp(y, 0, pCfg.widthM),
    phase,
  };
}

/**
 * Derives normalized team line heights in [0, 1] from outfield coordinates.
 * ownLineHeight increases toward opponent goal (x=105).
 * oppLineHeight increases as opponents push toward own goal (x=0).
 */
export function deriveTeamLineHeights(
  ownPlayers?: Array<{ x: number; y: number; position?: string }>,
  oppPlayers?: Array<{ x: number; y: number; position?: string }>
): { ownLineHeight: number; oppLineHeight: number } {
  const dzCfg = ENGINE_CONFIG.dynamicZone;
  const lengthM = ENGINE_CONFIG.pitch.lengthM;

  let ownLineHeight = dzCfg.defaultOwnLineHeight;
  if (Array.isArray(ownPlayers) && ownPlayers.length > 0) {
    const ownOut = ownPlayers
      .filter(
        (p) =>
          Number.isFinite(p.x) &&
          normalizePosition(p.position ?? "CM").position !== "GK"
      )
      .map((p) => clamp(p.x, 0, lengthM))
      .sort((a, b) => a - b);
    const pool = ownOut.length > 0 ? ownOut : ownPlayers.map((p) => clamp(p.x, 0, lengthM)).sort((a, b) => a - b);
    const take = Math.min(4, pool.length);
    if (take > 0) {
      let sum = 0;
      for (let i = 0; i < take; i++) sum += pool[i];
      ownLineHeight = clamp01(sum / take / lengthM);
    }
  }

  let oppLineHeight = dzCfg.defaultOppLineHeight;
  if (Array.isArray(oppPlayers) && oppPlayers.length > 0) {
    const oppOut = oppPlayers
      .filter(
        (p) =>
          Number.isFinite(p.x) &&
          normalizePosition(p.position ?? "CM").position !== "GK"
      )
      .map((p) => clamp(p.x, 0, lengthM))
      .sort((a, b) => a - b);
    const pool = oppOut.length > 0 ? oppOut : oppPlayers.map((p) => clamp(p.x, 0, lengthM)).sort((a, b) => a - b);
    const take = Math.min(4, pool.length);
    if (take > 0) {
      let sum = 0;
      for (let i = 0; i < take; i++) sum += pool[i];
      oppLineHeight = clamp01((lengthM - sum / take) / lengthM);
    }
  }

  return { ownLineHeight, oppLineHeight };
}

export function computeDynamicZone(
  player: Pick<EnginePlayer, "position"> & { id?: string; canAlsoPlay?: string[] },
  slotAnchorInput?: { x: number; y: number; position?: string } | null,
  context?: DynamicZoneContext | null
): DynamicZoneBounds {
  const pCfg = ENGINE_CONFIG.pitch;
  const dzCfg = ENGINE_CONFIG.dynamicZone;

  const fallbackAnchor = defaultSlotAnchorForPosition(player?.position ?? "CM");
  const resolvedSlot = {
    x:
      slotAnchorInput && Number.isFinite(slotAnchorInput.x)
        ? clamp(slotAnchorInput.x, 0, pCfg.lengthM)
        : fallbackAnchor.x,
    y:
      slotAnchorInput && Number.isFinite(slotAnchorInput.y)
        ? clamp(slotAnchorInput.y, 0, pCfg.widthM)
        : fallbackAnchor.y,
  };

  const roleGroup = roleGroupForPosition(slotAnchorInput?.position ?? player?.position ?? "CM");
  const groupCfg = dzCfg.groups[roleGroup];

  const valid = hasValidBallAndPhase(context);
  if (!valid) {
    return {
      anchor: resolvedSlot,
      slotAnchor: resolvedSlot,
      radiusM: groupCfg.baseRadiusM,
      baseRadiusM: groupCfg.baseRadiusM,
      roleGroup,
      phase: null,
      ownLineHeight: dzCfg.defaultOwnLineHeight,
      oppLineHeight: dzCfg.defaultOppLineHeight,
      dangerScore: 0,
    };
  }

  const derivedHeights = deriveTeamLineHeights(context?.ownPlayers, context?.oppPlayers);
  const ownLineHeight =
    typeof context?.ownLineHeight === "number" && Number.isFinite(context.ownLineHeight)
      ? clamp01(context.ownLineHeight)
      : derivedHeights.ownLineHeight;
  const oppLineHeight =
    typeof context?.oppLineHeight === "number" && Number.isFinite(context.oppLineHeight)
      ? clamp01(context.oppLineHeight)
      : derivedHeights.oppLineHeight;

  const ballFracX = valid.ballX / pCfg.lengthM;
  const phaseSign = valid.phase === "in_possession" ? 1 : -1;

  const rawShiftX =
    (ballFracX - 0.5) * groupCfg.xBallShiftFrac * pCfg.lengthM +
    (ownLineHeight - dzCfg.refOwnLineHeight) * groupCfg.xLineShiftFrac * pCfg.lengthM +
    phaseSign * groupCfg.phaseShiftXFrac * pCfg.lengthM;

  const maxShiftX = groupCfg.maxShiftXFrac * pCfg.lengthM;
  const clampedShiftX = clamp(rawShiftX, -maxShiftX, maxShiftX);

  let anchorX = clamp(
    resolvedSlot.x + clampedShiftX,
    dzCfg.minAnchorMarginXM,
    pCfg.lengthM - dzCfg.minAnchorMarginXM
  );
  if (roleGroup === "CB") {
    const cbCeiling = Math.max(resolvedSlot.x, dzCfg.cbMaxAnchorXFrac * pCfg.lengthM);
    anchorX = Math.min(anchorX, cbCeiling);
  }

  const rawShiftY = (valid.ballY - resolvedSlot.y) * groupCfg.yBallShiftFrac;
  const maxShiftY = groupCfg.maxShiftYFrac * pCfg.widthM;
  const clampedShiftY = clamp(rawShiftY, -maxShiftY, maxShiftY);
  const anchorY = clamp(
    resolvedSlot.y + clampedShiftY,
    dzCfg.minAnchorMarginYM,
    pCfg.widthM - dzCfg.minAnchorMarginYM
  );

  // Danger widening as ball or opposition players advance toward own goal (x = 0)
  const ballDanger = clamp01(1 - valid.ballX / (pCfg.lengthM * dzCfg.ballDangerCutoffFrac));

  let oppDangerFromPlayers = 0;
  if (Array.isArray(context?.oppPlayers) && context.oppPlayers.length > 0) {
    const oppXs = context.oppPlayers
      .filter((p) => Number.isFinite(p.x))
      .map((p) => clamp(p.x, 0, pCfg.lengthM))
      .sort((a, b) => a - b);
    if (oppXs.length > 0) {
      const closestCount = Math.min(3, oppXs.length);
      let closeSum = 0;
      for (let i = 0; i < closestCount; i++) closeSum += oppXs[i];
      const closestMeanX = closeSum / closestCount;
      oppDangerFromPlayers = clamp01(
        1 - closestMeanX / (pCfg.lengthM * dzCfg.oppDangerCutoffFrac)
      );
    }
  }
  const oppDanger =
    Array.isArray(context?.oppPlayers) && context.oppPlayers.length > 0
      ? Math.max(oppLineHeight, oppDangerFromPlayers)
      : oppLineHeight;

  const dangerScore = clamp01(
    dzCfg.dangerBallWeight * ballDanger + dzCfg.dangerOppWeight * oppDanger
  );
  const radiusM = clamp(
    groupCfg.baseRadiusM + dzCfg.dangerWidenMaxM * dangerScore,
    dzCfg.minRadiusM,
    dzCfg.maxRadiusM
  );

  return {
    anchor: { x: anchorX, y: anchorY },
    slotAnchor: resolvedSlot,
    radiusM,
    baseRadiusM: groupCfg.baseRadiusM,
    roleGroup,
    phase: valid.phase,
    ownLineHeight,
    oppLineHeight,
    dangerScore,
  };
}

function isCanAlsoPlayOccupied(
  player: Pick<EnginePlayer, "canAlsoPlay">,
  occupiedZone: Zone,
  occupiedPosition?: string
): boolean {
  const rawAlso = Array.isArray(player?.canAlsoPlay) ? player.canAlsoPlay : [];
  if (rawAlso.length === 0) return false;
  const occNorm =
    typeof occupiedPosition === "string" && occupiedPosition.trim().length > 0
      ? normalizePosition(occupiedPosition)
      : null;

  for (const alt of rawAlso) {
    const normAlt = normalizePosition(alt);
    if (normAlt.warnings.length > 0) continue;
    if (occNorm && occNorm.warnings.length === 0 && occNorm.position === normAlt.position) {
      return true;
    }
    const natList = NATURAL_ZONES[normAlt.position] ?? [];
    for (const nat of natList) {
      if (nat.col === occupiedZone.col && nat.row === occupiedZone.row) {
        return true;
      }
    }
  }
  return false;
}

export function dynamicFit(
  playerInput: Pick<EnginePlayer, "position" | "canAlsoPlay"> & { id?: string },
  positionInput: { x: number; y: number; occupiedPosition?: string } | unknown,
  context?: DynamicZoneContext | null
): DynamicFitResult {
  const pCfg = ENGINE_CONFIG.pitch;
  const dzCfg = ENGINE_CONFIG.dynamicZone;

  const hasCoords =
    positionInput !== null &&
    typeof positionInput === "object" &&
    "x" in positionInput &&
    "y" in positionInput &&
    typeof (positionInput as { x: unknown }).x === "number" &&
    typeof (positionInput as { y: unknown }).y === "number" &&
    Number.isFinite((positionInput as { x: number }).x) &&
    Number.isFinite((positionInput as { y: number }).y);

  const px = hasCoords ? clamp((positionInput as { x: number }).x, 0, pCfg.lengthM) : pCfg.lengthM / 2;
  const py = hasCoords ? clamp((positionInput as { y: number }).y, 0, pCfg.widthM) : pCfg.widthM / 2;
  const zone = coordsToGridZone(px, py);

  const valid = hasCoords ? hasValidBallAndPhase(context) : null;
  if (!valid) {
    return {
      delta: 0,
      distanceM: 0,
      radiusM: 0,
      anchor: { x: px, y: py },
      insideZone: true,
      canAlsoPlayExempt: false,
      relevantAttributes: [],
      zone,
    };
  }

  const slotAnchor =
    context?.slotAnchor ??
    (playerInput.id ? context?.slotAnchors?.[playerInput.id] : undefined) ??
    defaultSlotAnchorForPosition(playerInput.position);

  const bounds = computeDynamicZone(playerInput, slotAnchor, context);
  const distanceM = Math.hypot(px - bounds.anchor.x, py - bounds.anchor.y);
  const insideZone = distanceM <= bounds.radiusM;

  let rawDelta: number;
  if (insideZone) {
    rawDelta = dzCfg.insideBonusMax * (1 - distanceM / bounds.radiusM);
  } else {
    const excess = distanceM / bounds.radiusM - 1;
    rawDelta = -dzCfg.outsidePenaltyMax * Math.min(1, excess / dzCfg.outsideRampSpan);
  }
  rawDelta = clamp(rawDelta, -dzCfg.deltaCap, dzCfg.deltaCap);

  const occPos =
    context?.occupiedPosition ??
    (positionInput && typeof positionInput === "object" && "occupiedPosition" in positionInput
      ? (positionInput as { occupiedPosition?: string }).occupiedPosition
      : undefined);

  const canAlsoPlayExempt = isCanAlsoPlayOccupied(playerInput, zone, occPos);
  const delta = canAlsoPlayExempt && rawDelta < 0 ? 0 : rawDelta;

  return {
    delta,
    distanceM,
    radiusM: bounds.radiusM,
    anchor: bounds.anchor,
    insideZone,
    canAlsoPlayExempt,
    relevantAttributes: relevantAttributesForZone(zone),
    zone,
  };
}
