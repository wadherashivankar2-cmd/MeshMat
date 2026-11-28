import {
  rateAction,
  resolvePitchPlayerZone,
  type ActionType,
  type PitchPlayer,
} from "./actions";
import {
  ENGINE_CONFIG,
  NEW_ATTRIBUTE_EFFECTS,
  SHOT_CONTEXT_CONFIG,
  TEAM_LANE_OPTIONS_CONFIG,
  TEAM_LANE_PLAYSTYLE_SPREAD_CONFIG,
} from "./config";
import { resolvePhase } from "./dynamicZone";
import { computePressureResistance, effectiveAttributes } from "./effective";
import { getFormationEffects } from "./formation";
import { getPlaystyleEffects } from "./playstyle";
import { getOptionalPositionBaseline, getPositionBaseline } from "./positions";
import { deriveAttributes } from "./roles";
import type {
  AttributeKey,
  AttributeMap,
  DynamicZoneContext,
  EnginePlayer,
  EngineResult,
  Playstyle,
} from "./types";

export type RiskTier = "Defensive" | "Fair" | "Risky" | "Super Risky";

export interface ReasonFactor {
  key: string;
  signedImpact: number;
  params: Record<string, string | number>;
}

export interface PassContext {
  passType?: "pass" | "throughBall" | "longBall" | "cross";
  formation?: string;
  playstyle?: Playstyle | string;
  secondaryPlaystyle?: Playstyle | string;
  secondaryPlaystyleWeight?: number;
  riskAppetite?: number;
  tempo?: number;
  laneWidthM?: number;
  noOffside?: boolean;
  markingScale?: number;
  isCorner?: boolean;
  isSetPiece?: boolean;
  dynamicZone?: DynamicZoneContext;
}

export interface PassEvaluation {
  successProbability: number;
  interceptionProbability: number;
  riskTier: RiskTier;
  unlocked: boolean;
  distanceM: number;
  laneWidthM: number;
  defendersInLane: number;
  offside: boolean;
  reasons: ReasonFactor[];
}

export interface ShotContext {
  formation?: string;
  playstyle?: Playstyle | string;
  secondaryPlaystyle?: Playstyle | string;
  secondaryPlaystyleWeight?: number;
  isPenalty?: boolean;
  isFreeKick?: boolean;
  isCorner?: boolean;
  bodyPart?: "foot" | "head";
  dynamicZone?: DynamicZoneContext;
}

export interface ShotEvaluation {
  successProbability: number;
  saveProbability: number;
  riskTier: RiskTier;
  unlocked: boolean;
  distanceM: number;
  angleRad: number;
  defendersInCone: number;
  reasons: ReasonFactor[];
}

export interface LaneEvaluationItem {
  targetId: string;
  passType: "pass" | "throughBall" | "longBall" | "cross";
  evaluation: PassEvaluation;
  progressionValue?: number;
  expectedValue?: number;
}

function clampProb(
  p: number,
  bounds: { min: number; max: number } = ENGINE_CONFIG.probability.clamps.pass
): number {
  return Math.max(bounds.min, Math.min(bounds.max, p));
}

function sigmoid(logit: number): number {
  return 1 / (1 + Math.exp(-logit));
}

function interpolateLogit(
  anchors: readonly number[],
  values: readonly number[],
  x: number
): number {
  if (x <= anchors[0]) return values[0];
  const last = anchors.length - 1;
  if (x >= anchors[last]) return values[last];
  for (let i = 0; i < last; i++) {
    if (x <= anchors[i + 1]) {
      const span = anchors[i + 1] - anchors[i];
      const t = span > 0 ? (x - anchors[i]) / span : 0;
      return values[i] + t * (values[i + 1] - values[i]);
    }
  }
  return values[last];
}

export function classifyRiskTier(successProbability: number): RiskTier {
  const t = ENGINE_CONFIG.probability.riskThresholds;
  if (successProbability >= t.defensiveMin) return "Defensive";
  if (successProbability >= t.fairMin) return "Fair";
  if (successProbability >= t.riskyMin) return "Risky";
  return "Super Risky";
}

function clampSignedUnit(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(-1, Math.min(1, v));
}

/**
 * Computes formation, playstyle, and combined attacking-vs-defensive context scores in [-1, +1].
 */
export function computeTeamAttackComponents(
  formationInput?: string,
  playstyleInput?: Playstyle | string,
  secondaryPlaystyleInput?: Playstyle | string,
  secondaryPlaystyleWeight?: number
): { formScore: number; styleScore: number; attackScore: number } {
  const cfg = TEAM_LANE_OPTIONS_CONFIG;
  let formScore = 0;
  if (formationInput !== undefined) {
    const f = getFormationEffects(formationInput).value;
    const rawForm =
      ((f.lineHeight - cfg.refLineHeight) / cfg.lineHeightScale) * cfg.formLineWeight +
      ((f.linkUpBonus - cfg.refLinkUpBonus) / cfg.linkUpScale) * cfg.formLinkWeight;
    formScore = clampSignedUnit(rawForm);
  }

  let styleScore = 0;
  if (playstyleInput !== undefined || secondaryPlaystyleInput !== undefined) {
    const primary = getPlaystyleEffects(playstyleInput ?? "balanced_direct").value;
    let risk = primary.riskAppetite;
    let fwd = primary.forwardGainBonus;
    let press = primary.pressIntensity;
    if (secondaryPlaystyleInput !== undefined) {
      const sec = getPlaystyleEffects(secondaryPlaystyleInput).value;
      const w =
        typeof secondaryPlaystyleWeight === "number" && Number.isFinite(secondaryPlaystyleWeight)
          ? Math.max(0, Math.min(1, secondaryPlaystyleWeight))
          : ENGINE_CONFIG.adapter.secondaryPlaystyleWeight;
      const pw = 1 - w;
      risk = primary.riskAppetite * pw + sec.riskAppetite * w;
      fwd = primary.forwardGainBonus * pw + sec.forwardGainBonus * w;
      press = primary.pressIntensity * pw + sec.pressIntensity * w;
    }
    const rawStyle =
      ((risk - cfg.refRiskAppetite) / cfg.riskAppetiteScale) * cfg.styleRiskWeight +
      ((fwd - cfg.refForwardGainBonus) / cfg.forwardGainScale) * cfg.styleForwardWeight +
      ((press - cfg.refPressIntensity) / cfg.pressIntensityScale) * cfg.stylePressWeight;
    styleScore = clampSignedUnit(rawStyle);
  }

  const attackScore = clampSignedUnit(
    formScore * cfg.formationWeight + styleScore * cfg.playstyleWeight
  );
  return { formScore, styleScore, attackScore };
}

/**
 * Computes a bounded attacking-vs-defensive team context index in [-1, +1]
 * from formation and playstyle effects. Returns 0 when neither is provided.
 */
export function computeTeamAttackScore(
  formationInput?: string,
  playstyleInput?: Playstyle | string,
  secondaryPlaystyleInput?: Playstyle | string,
  secondaryPlaystyleWeight?: number
): number {
  return computeTeamAttackComponents(
    formationInput,
    playstyleInput,
    secondaryPlaystyleInput,
    secondaryPlaystyleWeight
  ).attackScore;
}

function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): { dist: number; t: number } {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-6) {
    return { dist: Math.hypot(px - ax, py - ay), t: 0 };
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  return { dist: Math.hypot(px - projX, py - projY), t };
}

function topReasons(factors: ReasonFactor[]): ReasonFactor[] {
  return [...factors]
    .sort((a, b) => Math.abs(b.signedImpact) - Math.abs(a.signedImpact))
    .slice(0, 3);
}

function computeActionRatingFromAttrs(
  attrs: AttributeMap,
  action: ActionType,
  recvAttrs?: AttributeMap
): number {
  const weights = ENGINE_CONFIG.actionWeights[action] ?? {};
  let sum = 0;
  let totalWeight = 0;
  for (const [k, w] of Object.entries(weights)) {
    if (typeof w !== "number" || w <= 0) continue;
    const key = k as AttributeKey;
    const attrVal =
      action === "throughBall" && key === "pace" && recvAttrs
        ? recvAttrs.pace
        : attrs[key];
    sum += attrVal * w;
    totalWeight += w;
  }
  const rawRating = totalWeight > 0 ? sum / totalWeight : 50;
  return Math.max(
    ENGINE_CONFIG.attributes.min,
    Math.min(ENGINE_CONFIG.attributes.max, rawRating)
  );
}

function resolveDynamicPlayerInput(
  input: PitchPlayer | unknown,
  loc: { x: number; y: number },
  dynCtx: DynamicZoneContext
): {
  player: EnginePlayer | unknown;
  playerPos: { x: number; y: number };
  context: DynamicZoneContext;
} {
  const isPitch =
    input !== null && typeof input === "object" && "player" in (input as Record<string, unknown>);
  const player = isPitch ? (input as PitchPlayer).player : input;
  const playerId =
    player && typeof player === "object" && "id" in player
      ? String((player as EnginePlayer).id)
      : undefined;
  const slotAnchor =
    playerId && dynCtx.slotAnchors?.[playerId]
      ? dynCtx.slotAnchors[playerId]
      : dynCtx.slotAnchor;
  return {
    player,
    playerPos: { x: loc.x, y: loc.y },
    context: slotAnchor ? { ...dynCtx, slotAnchor } : dynCtx,
  };
}

function boundDynamicOffset(
  baseLogit: number,
  staticNetOffset: number,
  rawDynamicOffset: number,
  clampBounds: { min: number; max: number }
): { offset: number; probability: number } {
  const pCfg = ENGINE_CONFIG.probability;
  const dzCfg = ENGINE_CONFIG.dynamicZone;
  const staticProb = clampProb(
    sigmoid(baseLogit + pCfg.logisticK * staticNetOffset),
    clampBounds
  );
  if (!Number.isFinite(rawDynamicOffset) || Math.abs(rawDynamicOffset) < 1e-9) {
    return { offset: 0, probability: staticProb };
  }
  const initialOffset = dzCfg.maxNetOffset * Math.tanh(rawDynamicOffset / dzCfg.netOffsetScale);
  const evalAt = (off: number) =>
    clampProb(sigmoid(baseLogit + pCfg.logisticK * (staticNetOffset + off)), clampBounds);

  const initialProb = evalAt(initialOffset);
  const maxAllowedDiff = Math.max(0, dzCfg.maxProbImpact - 1e-6);
  if (Math.abs(initialProb - staticProb) <= maxAllowedDiff) {
    return { offset: initialOffset, probability: initialProb };
  }

  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (Math.abs(evalAt(initialOffset * mid) - staticProb) <= maxAllowedDiff) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const boundedOffset = initialOffset * lo;
  return { offset: boundedOffset, probability: evalAt(boundedOffset) };
}

function formatZoneDeltaParam(delta: number): string {
  const rounded = Math.round(delta * 10) / 10;
  const val = Math.abs(rounded - Math.round(rounded)) < 0.05 ? Math.round(rounded) : rounded;
  return val >= 0 ? `+${val}` : `${val}`;
}

function extractEnginePlayer(input: PitchPlayer | unknown): unknown {
  if (!input || typeof input !== "object") return input;
  if ("player" in (input as Record<string, unknown>)) {
    return (input as PitchPlayer).player;
  }
  return input;
}

function extractPlayerPosition(input: PitchPlayer | unknown): string | undefined {
  if (!input || typeof input !== "object") return undefined;
  if ("player" in (input as Record<string, unknown>)) {
    return (input as PitchPlayer).player?.position;
  }
  if ("position" in (input as Record<string, unknown>)) {
    return String((input as EnginePlayer).position ?? "");
  }
  return undefined;
}

function boundShotContextOffset(
  baseLogit: number,
  baseStaticOffset: number,
  rawContextOffset: number,
  clampBounds: { min: number; max: number }
): number {
  if (!Number.isFinite(rawContextOffset) || Math.abs(rawContextOffset) < 1e-9) {
    return 0;
  }
  const pCfg = ENGINE_CONFIG.probability;
  const sCfg = SHOT_CONTEXT_CONFIG;
  const baseProb = clampProb(
    sigmoid(baseLogit + pCfg.logisticK * baseStaticOffset),
    clampBounds
  );
  const initialOffset =
    sCfg.maxNetOffset * Math.tanh(rawContextOffset / sCfg.netOffsetScale);
  const evalAt = (off: number) =>
    clampProb(
      sigmoid(baseLogit + pCfg.logisticK * (baseStaticOffset + off)),
      clampBounds
    );
  const maxAllowedDiff = Math.max(0, sCfg.maxProbImpact - 1e-6);
  if (Math.abs(evalAt(initialOffset) - baseProb) <= maxAllowedDiff) {
    return initialOffset;
  }
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (Math.abs(evalAt(initialOffset * mid) - baseProb) <= maxAllowedDiff) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return initialOffset * lo;
}

export function evaluatePass(
  passerInput: PitchPlayer | unknown,
  receiverInput: PitchPlayer | unknown,
  defendersInput: PitchPlayer[] | unknown,
  context: PassContext = {}
): EngineResult<PassEvaluation> {
  const warnings: string[] = [];
  const pCfg = ENGINE_CONFIG.probability;

  const passerLoc = resolvePitchPlayerZone(passerInput);
  const recvLoc = resolvePitchPlayerZone(receiverInput);
  warnings.push(...passerLoc.warnings, ...recvLoc.warnings);

  const distM = Math.hypot(recvLoc.x - passerLoc.x, recvLoc.y - passerLoc.y);
  const requestedType = context.passType ?? "pass";
  const actionType =
    requestedType === "throughBall" ||
    requestedType === "longBall" ||
    requestedType === "cross"
      ? requestedType
      : distM > pCfg.mediumPassMaxM
        ? "longBall"
        : "pass";

  const passerRate = rateAction(passerInput, actionType, receiverInput);
  warnings.push(...passerRate.warnings);

  const formFx = getFormationEffects(context.formation ?? "4-4-2");
  const styleFx = getPlaystyleEffects(context.playstyle ?? "possession");
  if (context.formation !== undefined) warnings.push(...formFx.warnings);
  if (context.playstyle !== undefined) warnings.push(...styleFx.warnings);

  let effectiveRiskAppetite = styleFx.value.riskAppetite;
  let effectiveTempo = styleFx.value.tempo;
  let effectiveDirectness = styleFx.value.directness;
  let effectivePressIntensity = styleFx.value.pressIntensity;
  let effectiveLaneUnlockOffset = styleFx.value.laneUnlockOffset;
  let effectiveShortLinkBonus = styleFx.value.shortLinkBonus;
  let effectiveForwardGainBonus = styleFx.value.forwardGainBonus;
  let effectiveCarrierPressureBias = styleFx.value.carrierPressureBias;

  if (context.secondaryPlaystyle !== undefined) {
    const secFx = getPlaystyleEffects(context.secondaryPlaystyle);
    warnings.push(...secFx.warnings);
    const rawW =
      typeof context.secondaryPlaystyleWeight === "number" &&
      Number.isFinite(context.secondaryPlaystyleWeight)
        ? Math.max(0, Math.min(1, context.secondaryPlaystyleWeight))
        : ENGINE_CONFIG.adapter.secondaryPlaystyleWeight;
    const primaryW = 1 - rawW;
    effectiveRiskAppetite =
      styleFx.value.riskAppetite * primaryW + secFx.value.riskAppetite * rawW;
    effectiveTempo = styleFx.value.tempo * primaryW + secFx.value.tempo * rawW;
    effectiveDirectness = styleFx.value.directness * primaryW + secFx.value.directness * rawW;
    effectivePressIntensity =
      styleFx.value.pressIntensity * primaryW + secFx.value.pressIntensity * rawW;
    effectiveLaneUnlockOffset =
      styleFx.value.laneUnlockOffset * primaryW + secFx.value.laneUnlockOffset * rawW;
    effectiveShortLinkBonus =
      styleFx.value.shortLinkBonus * primaryW + secFx.value.shortLinkBonus * rawW;
    effectiveForwardGainBonus =
      styleFx.value.forwardGainBonus * primaryW + secFx.value.forwardGainBonus * rawW;
    effectiveCarrierPressureBias =
      styleFx.value.carrierPressureBias * primaryW + secFx.value.carrierPressureBias * rawW;
  }

  if (typeof context.riskAppetite === "number" && Number.isFinite(context.riskAppetite)) {
    effectiveRiskAppetite = Math.max(0, Math.min(1, context.riskAppetite));
  }
  if (typeof context.tempo === "number" && Number.isFinite(context.tempo)) {
    effectiveTempo = Math.max(0, Math.min(1, context.tempo));
  }

  const laneWidthM =
    typeof context.laneWidthM === "number" &&
    Number.isFinite(context.laneWidthM) &&
    context.laneWidthM > 0
      ? context.laneWidthM
      : 5 + formFx.value.width * 3;
  const laneHalfWidth = laneWidthM / 2;

  const defenders = Array.isArray(defendersInput) ? defendersInput : [];
  if (!Array.isArray(defendersInput) && defendersInput !== undefined) {
    warnings.push("Invalid defenders array; treated as empty.");
  }

  let nearestToPasser = Infinity;
  let nearestPresser: PitchPlayer | unknown = null;
  let nearestToReceiver = Infinity;
  let defendersInLane = 0;
  let laneInterceptionSum = 0;
  const defenderXs: number[] = [];
  let hasGk = false;
  let recoveringDefPaceSum = 0;
  let recoveringDefWorkRateSum = 0;
  let recoveringDefBaseWorkRateSum = 0;
  let recoveringDefCount = 0;

  for (const def of defenders) {
    const defLoc = resolvePitchPlayerZone(def);
    warnings.push(...defLoc.warnings);
    defenderXs.push(defLoc.x);
    if (def && typeof def === "object" && "player" in def) {
      const p = (def as PitchPlayer).player;
      const pos = p?.position?.trim().toUpperCase();
      const role = p?.role?.trim().toUpperCase();
      if (pos === "GK" || role === "GK") hasGk = true;
    }

    const dPasser = Math.hypot(defLoc.x - passerLoc.x, defLoc.y - passerLoc.y);
    if (dPasser < nearestToPasser) {
      nearestToPasser = dPasser;
      nearestPresser = def;
    }

    const dRecv = Math.hypot(defLoc.x - recvLoc.x, defLoc.y - recvLoc.y);
    if (dRecv < nearestToReceiver) nearestToReceiver = dRecv;

    const seg = pointToSegmentDist(
      defLoc.x,
      defLoc.y,
      passerLoc.x,
      passerLoc.y,
      recvLoc.x,
      recvLoc.y
    );
    if (seg.t > 0.05 && seg.t < 0.95 && seg.dist <= laneHalfWidth) {
      defendersInLane += 1;
      const defRate = rateAction(def, "interception");
      warnings.push(...defRate.warnings);
      laneInterceptionSum += defRate.value.rating;
    }

    if (defLoc.x >= recvLoc.x - 10) {
      const defRate = rateAction(def, "interception");
      recoveringDefPaceSum += defRate.value.actorAttributes.pace;
      recoveringDefWorkRateSum += defRate.value.actorAttributes.workRate;
      recoveringDefBaseWorkRateSum += getPositionBaseline(extractPlayerPosition(def)).attributes.workRate;
      recoveringDefCount += 1;
    }
  }

  const avgDefIntercept =
    defendersInLane > 0 ? laneInterceptionSum / defendersInLane : 65;

  // Skill terms (normalized around 68 baseline, tanh-compressed to prevent saturation)
  const passerSkillImpact =
    pCfg.skillMaxImpact * Math.tanh((passerRate.value.rating - 68) / pCfg.skillScale);
  const recvAttrs = passerRate.value.receiverAttributes;
  const recvPos = extractPlayerPosition(receiverInput);
  const recvBaseAttrs = getPositionBaseline(recvPos).attributes;
  const recvBaseOpt = getOptionalPositionBaseline(recvPos);
  const recvSkillImpact = recvAttrs
    ? pCfg.recvMaxImpact *
      Math.tanh(((recvAttrs.firstTouch * 0.6 + recvAttrs.positioning * 0.4) - 68) / pCfg.recvScale)
    : 0;
  const aerialRelevant =
    actionType === "cross" ||
    context.passType === "longBall" ||
    (actionType === "longBall" && distM > 40) ||
    Boolean(context.isCorner) ||
    (Boolean(context.isSetPiece) && actionType !== "pass");
  const aerialImpact =
    recvAttrs && aerialRelevant
      ? (context.isCorner
          ? NEW_ATTRIBUTE_EFFECTS.aerialCornerPassMax
          : actionType === "cross"
            ? NEW_ATTRIBUTE_EFFECTS.aerialCrossMax
            : NEW_ATTRIBUTE_EFFECTS.aerialLongBallMax) *
        Math.tanh((recvAttrs.aerial - recvBaseAttrs.aerial) / NEW_ATTRIBUTE_EFFECTS.aerialScale)
      : 0;
  const derivedRecvOffBall =
    recvAttrs && (actionType === "pass" || actionType === "throughBall")
      ? (deriveAttributes(extractEnginePlayer(receiverInput)).value.attributes.offBallMovement ??
          recvBaseOpt.offBallMovement)
      : recvBaseOpt.offBallMovement;
  const recvOffBallImpact =
    recvAttrs && (actionType === "pass" || actionType === "throughBall")
      ? (actionType === "throughBall"
          ? NEW_ATTRIBUTE_EFFECTS.offBallThroughMax
          : NEW_ATTRIBUTE_EFFECTS.offBallPassMax) *
        Math.tanh(
          (derivedRecvOffBall - recvBaseOpt.offBallMovement) / NEW_ATTRIBUTE_EFFECTS.offBallScale
        )
      : 0;

  // Defender pressure on passer (mitigated by pressureTolerance, scaled by pressIntensity)
  const rawPressure =
    nearestToPasser < pCfg.pressureRadiusM
      ? (1 - nearestToPasser / pCfg.pressureRadiusM) * pCfg.pressureMaxPenalty
      : 0;
  const tolScale = Math.max(
    0.55,
    1 - passerRate.value.pressureTolerance * 0.03
  );
  const pressScale = 1 + (effectivePressIntensity - 0.5) * pCfg.pressIntensityPressureScale;
  const pressurePenalty = rawPressure * tolScale * pressScale;

  let workRatePressImpact = 0;
  if (nearestPresser !== null && nearestToPasser < pCfg.pressureRadiusM) {
    const presserRate = rateAction(nearestPresser, "press");
    const presserBaseWorkRate = getPositionBaseline(extractPlayerPosition(nearestPresser)).attributes.workRate;
    const distFrac = Math.max(0, 1 - nearestToPasser / pCfg.pressureRadiusM);
    workRatePressImpact =
      NEW_ATTRIBUTE_EFFECTS.workRatePressMax *
      (distFrac * distFrac * distFrac) *
      Math.tanh(
        (presserRate.value.actorAttributes.workRate - presserBaseWorkRate) /
          NEW_ATTRIBUTE_EFFECTS.workRateScale
      );
  }
  const workRateRecoveryImpact =
    (actionType === "throughBall" || actionType === "longBall") && recoveringDefCount > 0
      ? NEW_ATTRIBUTE_EFFECTS.workRateRecoveryMax *
        Math.tanh(
          (recoveringDefWorkRateSum / recoveringDefCount -
            recoveringDefBaseWorkRateSum / recoveringDefCount) /
            NEW_ATTRIBUTE_EFFECTS.workRateScale
        )
      : 0;

  // Receiver marking pressure (mitigated by receiver's pressureResistance)
  const rawMarking =
    nearestToReceiver < pCfg.pressureRadiusM
      ? (1 - nearestToReceiver / pCfg.pressureRadiusM) * (pCfg.pressureMaxPenalty * 0.55)
      : 0;
  const receiverPressureResistance = recvAttrs
    ? computePressureResistance(passerRate.value.receiverPressureTolerance ?? 0, recvAttrs)
    : (passerRate.value.receiverPressureTolerance ?? 0);
  const recvTolScale = Math.max(
    pCfg.recvTolMinScale,
    1 - receiverPressureResistance * 0.03
  );
  const markingPenalty =
    rawMarking *
    recvTolScale *
    (typeof context.markingScale === "number" && Number.isFinite(context.markingScale)
      ? Math.max(0.5, context.markingScale)
      : 1);

  // Lane defenders & interception skill penalty (monotonic: more defenders or higher interceptions -> lower x)
  const lanePenalty =
    defendersInLane *
    (pCfg.defenderInLanePenalty + Math.max(0, avgDefIntercept - 55) * 0.003);

  // Distance baseline in logit space (piecewise-linear across anchors)
  const baseLogit = interpolateLogit(
    pCfg.passAnchorsM,
    pCfg.passBaselineLogits[actionType],
    distM
  );
  const refLogit10 = interpolateLogit(
    pCfg.passAnchorsM,
    pCfg.passBaselineLogits[actionType],
    10
  );
  const distLogitDelta = (baseLogit - refLogit10) / pCfg.logisticK;
  const widthBonus = (laneWidthM - 5) * pCfg.laneWidthBonusPerM;

  // Through-ball pace duel & offside (Law 11: opponent half, ahead of ball, nearer goal than 2nd-last opponent; GK counts)
  let paceDuelImpact = 0;
  let offside = false;
  if (actionType === "throughBall") {
    const recvPace = recvAttrs ? recvAttrs.pace : 70;
    const defPace =
      recoveringDefCount > 0 ? recoveringDefPaceSum / recoveringDefCount : 68;
    paceDuelImpact = pCfg.skillMaxImpact * Math.tanh((recvPace - defPace) / pCfg.skillScale);

    if (!context.noOffside && defenders.length > 0) {
      const xs = hasGk ? [...defenderXs] : [...defenderXs, ENGINE_CONFIG.pitch.lengthM];
      xs.sort((a, b) => b - a);
      const secondLastOpponentX = xs.length >= 2 ? xs[1] : 0;
      if (
        recvLoc.x > secondLastOpponentX &&
        recvLoc.x > passerLoc.x &&
        recvLoc.x > ENGINE_CONFIG.pitch.lengthM / 2
      ) {
        offside = true;
      }
    }
  }
  const offsideImpact = offside ? -pCfg.offsidePenalty : 0;

  // Tempo & playstyle situational effects (bounded in config)
  const tempoDelta = (effectiveTempo - 0.5) * 2; // [-1, +1]
  const tempoRecoveryImpact =
    actionType === "throughBall" || actionType === "longBall"
      ? tempoDelta * pCfg.tempoRecoveryBonusMax
      : 0;
  const underPressure =
    nearestToPasser < pCfg.pressureRadiusM || nearestToReceiver < pCfg.pressureRadiusM;
  const tempoControlImpact =
    (actionType === "pass" && underPressure)
      ? -tempoDelta * pCfg.tempoFirstTouchPenaltyMax
      : 0;
  const possessionLinkBonus =
    distM <= 25 && effectiveDirectness < 0.45
      ? ((0.45 - effectiveDirectness) / 0.45) * pCfg.possessionShortLinkBonus
      : 0;
  const styleShortTerm = distM <= 22 ? effectiveShortLinkBonus : 0;
  const styleForwardTerm = recvLoc.x > passerLoc.x + 8 ? effectiveForwardGainBonus : 0;
  const stylePressureTerm = -effectiveCarrierPressureBias * 0.65;
  const styleImpact = Math.max(
    -0.15,
    Math.min(0.15, styleShortTerm + styleForwardTerm + stylePressureTerm)
  );

  // Team context
  const contextImpact =
    formFx.value.linkUpBonus * 0.5 +
    tempoRecoveryImpact +
    tempoControlImpact +
    possessionLinkBonus +
    styleImpact;

  const staticNetOffset =
    passerSkillImpact +
    recvSkillImpact +
    aerialImpact +
    recvOffBallImpact +
    paceDuelImpact +
    widthBonus +
    contextImpact -
    pressurePenalty -
    workRatePressImpact -
    workRateRecoveryImpact -
    markingPenalty -
    lanePenalty +
    offsideImpact;

  let dynamicOffset = 0;
  let dynamicDeltaValue = 0;
  let successProbability = clampProb(
    sigmoid(baseLogit + pCfg.logisticK * staticNetOffset),
    pCfg.clamps.pass
  );

  const dynCtx = context.dynamicZone;
  if (
    dynCtx &&
    dynCtx.ball &&
    Number.isFinite(dynCtx.ball.x) &&
    Number.isFinite(dynCtx.ball.y) &&
    resolvePhase(dynCtx) !== null
  ) {
    const passerDynIn = resolveDynamicPlayerInput(passerInput, passerLoc, dynCtx);
    const recvDynIn = resolveDynamicPlayerInput(receiverInput, recvLoc, dynCtx);
    const dynPasserEff = effectiveAttributes(passerDynIn.player, passerLoc.zone, {
      playerPos: passerDynIn.playerPos,
      context: passerDynIn.context,
    });
    const dynRecvEff = effectiveAttributes(recvDynIn.player, recvLoc.zone, {
      playerPos: recvDynIn.playerPos,
      context: recvDynIn.context,
    });
    warnings.push(...dynPasserEff.warnings, ...dynRecvEff.warnings);

    const dynPasserAttrs = dynPasserEff.value.attributes;
    const dynRecvAttrs = dynRecvEff.value.attributes;
    const dynPasserRating = computeActionRatingFromAttrs(
      dynPasserAttrs,
      actionType,
      dynRecvAttrs
    );
    const dynPasserSkillImpact =
      pCfg.skillMaxImpact * Math.tanh((dynPasserRating - 68) / pCfg.skillScale);
    const dynRecvSkillImpact =
      pCfg.recvMaxImpact *
      Math.tanh(
        ((dynRecvAttrs.firstTouch * 0.6 + dynRecvAttrs.positioning * 0.4) - 68) / pCfg.recvScale
      );
    const dynRecvTol = computePressureResistance(
      passerRate.value.receiverPressureTolerance ?? 0,
      dynRecvAttrs
    );
    const dynRecvTolScale = Math.max(pCfg.recvTolMinScale, 1 - dynRecvTol * 0.03);
    const dynMarkingPenalty =
      rawMarking *
      dynRecvTolScale *
      (typeof context.markingScale === "number" && Number.isFinite(context.markingScale)
        ? Math.max(0.5, context.markingScale)
        : 1);

    let dynPaceDuelImpact = paceDuelImpact;
    if (actionType === "throughBall") {
      const defPace =
        recoveringDefCount > 0 ? recoveringDefPaceSum / recoveringDefCount : 68;
      dynPaceDuelImpact =
        pCfg.skillMaxImpact * Math.tanh((dynRecvAttrs.pace - defPace) / pCfg.skillScale);
    }

    const dynAerialImpact = aerialRelevant
      ? (context.isCorner
          ? NEW_ATTRIBUTE_EFFECTS.aerialCornerPassMax
          : actionType === "cross"
            ? NEW_ATTRIBUTE_EFFECTS.aerialCrossMax
            : NEW_ATTRIBUTE_EFFECTS.aerialLongBallMax) *
        Math.tanh((dynRecvAttrs.aerial - recvBaseAttrs.aerial) / NEW_ATTRIBUTE_EFFECTS.aerialScale)
      : 0;
    const dynRecvOffBallImpact =
      actionType === "pass" || actionType === "throughBall"
        ? (actionType === "throughBall"
            ? NEW_ATTRIBUTE_EFFECTS.offBallThroughMax
            : NEW_ATTRIBUTE_EFFECTS.offBallPassMax) *
          Math.tanh(
            ((dynRecvAttrs.offBallMovement ?? recvBaseOpt.offBallMovement) -
              recvBaseOpt.offBallMovement) /
              NEW_ATTRIBUTE_EFFECTS.offBallScale
          )
        : 0;

    let oopCoverPenalty = 0;
    if (resolvePhase(dynCtx) === "out_of_possession" && defenders.length > 0) {
      let sumDelta = 0;
      for (const def of defenders) {
        const defRate = rateAction(def, "press");
        const baseWr = getPositionBaseline(extractPlayerPosition(def)).attributes.workRate;
        sumDelta += defRate.value.actorAttributes.workRate - baseWr;
      }
      oopCoverPenalty =
        NEW_ATTRIBUTE_EFFECTS.workRateOutOfPossessionMax *
        Math.tanh(sumDelta / defenders.length / NEW_ATTRIBUTE_EFFECTS.workRateScale);
    }

    const rawDynamicOffset =
      (dynPasserSkillImpact - passerSkillImpact) +
      (dynRecvSkillImpact - recvSkillImpact) +
      (dynAerialImpact - aerialImpact) +
      (dynRecvOffBallImpact - recvOffBallImpact) +
      (dynPaceDuelImpact - paceDuelImpact) -
      (dynMarkingPenalty - markingPenalty) -
      oopCoverPenalty;

    const bounded = boundDynamicOffset(
      baseLogit,
      staticNetOffset,
      rawDynamicOffset,
      pCfg.clamps.pass
    );
    dynamicOffset = bounded.offset;
    successProbability = bounded.probability;

    const pDelta = dynPasserEff.value.dynamicDelta ?? 0;
    const rDelta = dynRecvEff.value.dynamicDelta ?? 0;
    dynamicDeltaValue = Math.abs(pDelta) >= Math.abs(rDelta) ? pDelta : rDelta;
  }

  const rawIntercept =
    (1 - successProbability) *
    Math.min(
      0.95,
      pCfg.interceptionBaseShare + defendersInLane * pCfg.interceptionDefenderBoost
    );
  const interceptionProbability = clampProb(
    Math.min(1 - successProbability, rawIntercept)
  );

  // Unlock rules
  const unlockOffset =
    formFx.value.laneUnlockThresholdOffset + effectiveLaneUnlockOffset;
  let minLaneProb = Math.max(0.1, pCfg.unlockThresholds.baseLaneProbMin + unlockOffset);
  let throughBallVisionMin = pCfg.unlockThresholds.throughBallVision;
  let throughBallPaceMin = pCfg.unlockThresholds.throughBallReceiverPace;
  let longBallPassingMin = pCfg.unlockThresholds.longBallLongPassing;

  const hasTeamContext =
    context.formation !== undefined ||
    context.playstyle !== undefined ||
    context.secondaryPlaystyle !== undefined;
  if (hasTeamContext) {
    const tCfg = TEAM_LANE_OPTIONS_CONFIG;
    const spreadCfg = TEAM_LANE_PLAYSTYLE_SPREAD_CONFIG;
    const { styleScore, attackScore } = computeTeamAttackComponents(
      context.formation,
      context.playstyle,
      context.secondaryPlaystyle,
      context.secondaryPlaystyleWeight
    );
    const legacyBiasOffset =
      attackScore > 0 && effectiveLaneUnlockOffset > 0
        ? attackScore * effectiveLaneUnlockOffset
        : 0;
    const rawMinProb =
      minLaneProb -
      attackScore * tCfg.maxMinProbShift -
      styleScore * spreadCfg.styleGateProbShift -
      legacyBiasOffset -
      (actionType === "cross" ? attackScore * tCfg.maxCrossProbShift : 0);
    minLaneProb = Math.max(
      tCfg.minLaneProbFloor,
      Math.min(tCfg.minLaneProbCeiling, rawMinProb)
    );
    const styleSkillShift = Math.round(styleScore * spreadCfg.styleGateSkillShift);
    throughBallVisionMin = Math.max(
      1,
      Math.min(
        99,
        throughBallVisionMin - Math.round(attackScore * tCfg.maxThroughVisionShift) - styleSkillShift
      )
    );
    throughBallPaceMin = Math.max(
      1,
      Math.min(
        99,
        throughBallPaceMin - Math.round(attackScore * tCfg.maxThroughPaceShift) - styleSkillShift
      )
    );
    longBallPassingMin = Math.max(
      1,
      Math.min(
        99,
        longBallPassingMin - Math.round(attackScore * tCfg.maxLongPassingShift) - styleSkillShift
      )
    );
  }

  let unlocked = successProbability >= minLaneProb && !offside;
  if (actionType === "throughBall") {
    const visionOk = passerRate.value.actorAttributes.vision >= throughBallVisionMin;
    const paceOk = (recvAttrs?.pace ?? 0) >= throughBallPaceMin;
    unlocked = unlocked && visionOk && paceOk;
  } else if (actionType === "longBall") {
    const longPassOk = passerRate.value.actorAttributes.longPassing >= longBallPassingMin;
    unlocked = unlocked && longPassOk;
  }

  const reasons = topReasons([
    {
      key: "engine.reason.passerSkill",
      signedImpact: Number(passerSkillImpact.toFixed(3)),
      params: { rating: Math.round(passerRate.value.rating) },
    },
    {
      key: "engine.reason.laneDefenders",
      signedImpact: Number((-lanePenalty).toFixed(3)),
      params: { count: defendersInLane },
    },
    {
      key: "engine.reason.defenderPressure",
      signedImpact: Number((-pressurePenalty).toFixed(3)),
      params: { distanceM: Number.isFinite(nearestToPasser) ? Math.round(nearestToPasser) : 99 },
    },
    {
      key: "engine.reason.distance",
      signedImpact: Number(distLogitDelta.toFixed(3)),
      params: { distanceM: Math.round(distM) },
    },
    {
      key: "engine.reason.receiverControl",
      signedImpact: Number((recvSkillImpact - markingPenalty).toFixed(3)),
      params: { firstTouch: Math.round(recvAttrs?.firstTouch ?? 65) },
    },
    ...(Math.abs(styleImpact) > 0.001
      ? [
          {
            key: "engine.reason.style",
            signedImpact: Number(styleImpact.toFixed(3)),
            params: { style: String(context.playstyle ?? "possession") },
          },
        ]
      : []),
    ...(actionType === "throughBall"
      ? [
          {
            key: "engine.reason.paceDuel",
            signedImpact: Number(paceDuelImpact.toFixed(3)),
            params: { pace: Math.round(recvAttrs?.pace ?? 70) },
          },
        ]
      : []),
    ...(offside
      ? [
          {
            key: "engine.reason.offsideRisk",
            signedImpact: Number(offsideImpact.toFixed(3)),
            params: { offside: 1 },
          },
        ]
      : []),
    ...(Math.abs(dynamicOffset) > 0.0005
      ? [
          {
            key: "engine.reason.zoneFit",
            signedImpact: Number(dynamicOffset.toFixed(3)),
            params: { delta: formatZoneDeltaParam(dynamicDeltaValue) },
          },
        ]
      : []),
  ]);

  return {
    value: {
      successProbability,
      interceptionProbability,
      riskTier: classifyRiskTier(successProbability),
      unlocked,
      distanceM: distM,
      laneWidthM,
      defendersInLane,
      offside,
      reasons,
    },
    warnings,
  };
}

export function evaluateShot(
  shooterInput: PitchPlayer | unknown,
  goalkeeperInput: PitchPlayer | unknown,
  defendersInput: PitchPlayer[] | unknown,
  context: ShotContext = {}
): EngineResult<ShotEvaluation> {
  const warnings: string[] = [];
  const pCfg = ENGINE_CONFIG.probability;
  const goalX = ENGINE_CONFIG.pitch.lengthM;
  const goalY = ENGINE_CONFIG.pitch.widthM / 2;
  const halfGoal = pCfg.goalWidthM / 2;

  const shooterLoc = resolvePitchPlayerZone(shooterInput);
  warnings.push(...shooterLoc.warnings);

  const shooterRate = rateAction(
    shooterInput,
    context.isFreeKick ? "freeKickShot" : "shot"
  );
  const gkRate = rateAction(goalkeeperInput, "save");
  warnings.push(...shooterRate.warnings, ...gkRate.warnings);

  const isPenalty = Boolean(context.isPenalty);
  const distM = isPenalty
    ? 11
    : Math.hypot(goalX - shooterLoc.x, goalY - shooterLoc.y);

  // Angle subtended by the two goalposts
  const dx = Math.max(0.5, goalX - (isPenalty ? goalX - 11 : shooterLoc.x));
  const dyTop = goalY - halfGoal - (isPenalty ? goalY : shooterLoc.y);
  const dyBot = goalY + halfGoal - (isPenalty ? goalY : shooterLoc.y);
  const a1 = Math.atan2(dyTop, dx);
  const a2 = Math.atan2(dyBot, dx);
  const angleRad = Math.abs(a2 - a1);

  const defenders = isPenalty
    ? []
    : Array.isArray(defendersInput)
      ? defendersInput
      : [];

  let defendersInCone = 0;
  for (const def of defenders) {
    const defLoc = resolvePitchPlayerZone(def);
    warnings.push(...defLoc.warnings);
    const seg = pointToSegmentDist(
      defLoc.x,
      defLoc.y,
      shooterLoc.x,
      shooterLoc.y,
      goalX,
      goalY
    );
    if (seg.t > 0.02 && seg.t < 0.98 && seg.dist <= 2.2) {
      defendersInCone += 1;
    }
  }

  const shooterImpact = (shooterRate.value.rating - 68) / 35;
  const gkImpact = ((gkRate.value.rating - 68) / 35) * pCfg.gkSaveWeight;
  const angleDeg = (angleRad * 180) / Math.PI;
  const clampBounds = isPenalty
    ? pCfg.clamps.shot
    : context.isFreeKick
      ? pCfg.clamps.freeKick
      : pCfg.clamps.shot;

  let baseShotLogit = 0;
  let distImpact = 0;
  let angleImpact = 0;
  let coneImpact = 0;

  if (isPenalty) {
    baseShotLogit = pCfg.penaltyBaseLogit;
  } else if (context.isFreeKick) {
    baseShotLogit = interpolateLogit(
      pCfg.freeKickDistanceAnchorsM,
      pCfg.freeKickDistanceLogits,
      distM
    );
    const refFkLogit = interpolateLogit(
      pCfg.freeKickDistanceAnchorsM,
      pCfg.freeKickDistanceLogits,
      20
    );
    distImpact = (baseShotLogit - refFkLogit) / pCfg.logisticK;
    coneImpact = defendersInCone * pCfg.freeKickWallPenaltyPerBlocker;
  } else {
    const distLogit = interpolateLogit(
      pCfg.shotDistanceAnchorsM,
      pCfg.shotDistanceLogits,
      distM
    );
    const angleLogit = interpolateLogit(
      pCfg.shotAngleAnchorsDeg,
      pCfg.shotAngleOffsetLogits,
      angleDeg
    );
    const bodyLogit = context.bodyPart === "head" ? pCfg.headerLogitOffset : 0;
    baseShotLogit = distLogit + angleLogit + bodyLogit;
    const refShotLogit = interpolateLogit(
      pCfg.shotDistanceAnchorsM,
      pCfg.shotDistanceLogits,
      12
    );
    distImpact = (distLogit - refShotLogit) / pCfg.logisticK;
    angleImpact = angleLogit / pCfg.logisticK;
    coneImpact = defendersInCone * pCfg.shotDefenderPenalty;
  }

  const shooterPos = extractPlayerPosition(shooterInput);
  const shooterBaseAttrs = getPositionBaseline(shooterPos).attributes;
  const shooterBaseOpt = getOptionalPositionBaseline(shooterPos);
  const shooterAttrs = shooterRate.value.actorAttributes;
  const derivedShooterOffBall =
    !isPenalty && !context.isFreeKick && defendersInCone > 0
      ? (deriveAttributes(extractEnginePlayer(shooterInput)).value.attributes.offBallMovement ??
          shooterBaseOpt.offBallMovement)
      : shooterBaseOpt.offBallMovement;
  const aerialShotImpact =
    !isPenalty && !context.isFreeKick && (context.bodyPart === "head" || Boolean(context.isCorner))
      ? NEW_ATTRIBUTE_EFFECTS.aerialHeaderShotMax *
        Math.tanh(
          (shooterAttrs.aerial - shooterBaseAttrs.aerial) / NEW_ATTRIBUTE_EFFECTS.aerialScale
        )
      : 0;
  const offBallShotImpact =
    !isPenalty && !context.isFreeKick && defendersInCone > 0
      ? NEW_ATTRIBUTE_EFFECTS.offBallShotMax *
        Math.tanh(
          (derivedShooterOffBall - shooterBaseOpt.offBallMovement) /
            NEW_ATTRIBUTE_EFFECTS.offBallScale
        )
      : 0;

  const baseStaticShotOffset =
    shooterImpact - gkImpact - coneImpact + aerialShotImpact + offBallShotImpact;

  let shotContextOffset = 0;
  let shotContextFormation = "";
  let shotContextStyle = "";
  const hasShotContext =
    !isPenalty &&
    !context.isFreeKick &&
    (context.formation !== undefined ||
      context.playstyle !== undefined ||
      context.secondaryPlaystyle !== undefined);
  if (hasShotContext) {
    let formTerm = 0;
    if (context.formation !== undefined) {
      const formFx = getFormationEffects(context.formation);
      warnings.push(...formFx.warnings);
      shotContextFormation = formFx.value.id;
      formTerm =
        SHOT_CONTEXT_CONFIG.formationLineHeightWeight *
          (formFx.value.lineHeight - SHOT_CONTEXT_CONFIG.refLineHeight) +
        SHOT_CONTEXT_CONFIG.formationLinkUpWeight *
          (formFx.value.linkUpBonus - SHOT_CONTEXT_CONFIG.refLinkUpBonus);
    }

    let styleTerm = 0;
    if (context.playstyle !== undefined || context.secondaryPlaystyle !== undefined) {
      const primaryFx = getPlaystyleEffects(context.playstyle ?? "balanced_direct");
      if (context.playstyle !== undefined) warnings.push(...primaryFx.warnings);
      let effRisk = primaryFx.value.riskAppetite;
      let effFwd = primaryFx.value.forwardGainBonus;
      let effPress = primaryFx.value.pressIntensity;
      shotContextStyle = primaryFx.value.playstyle;

      if (context.secondaryPlaystyle !== undefined) {
        const secFx = getPlaystyleEffects(context.secondaryPlaystyle);
        warnings.push(...secFx.warnings);
        const rawW =
          typeof context.secondaryPlaystyleWeight === "number" &&
          Number.isFinite(context.secondaryPlaystyleWeight)
            ? Math.max(0, Math.min(1, context.secondaryPlaystyleWeight))
            : ENGINE_CONFIG.adapter.secondaryPlaystyleWeight;
        const primaryW = 1 - rawW;
        effRisk = primaryFx.value.riskAppetite * primaryW + secFx.value.riskAppetite * rawW;
        effFwd =
          primaryFx.value.forwardGainBonus * primaryW + secFx.value.forwardGainBonus * rawW;
        effPress =
          primaryFx.value.pressIntensity * primaryW + secFx.value.pressIntensity * rawW;
      }

      styleTerm =
        SHOT_CONTEXT_CONFIG.playstyleRiskWeight *
          (effRisk - SHOT_CONTEXT_CONFIG.refRiskAppetite) +
        SHOT_CONTEXT_CONFIG.playstyleForwardWeight *
          (effFwd - SHOT_CONTEXT_CONFIG.refForwardGainBonus) +
        SHOT_CONTEXT_CONFIG.playstylePressWeight *
          (effPress - SHOT_CONTEXT_CONFIG.refPressIntensity);
    }

    shotContextOffset = boundShotContextOffset(
      baseShotLogit,
      baseStaticShotOffset,
      formTerm + styleTerm,
      clampBounds
    );
  }

  const staticShotNetOffset = baseStaticShotOffset + shotContextOffset;
  let dynamicShotOffset = 0;
  let dynamicShotDelta = 0;
  let successProbability = clampProb(
    sigmoid(baseShotLogit + pCfg.logisticK * staticShotNetOffset),
    clampBounds
  );

  const dynCtx = context.dynamicZone;
  if (
    dynCtx &&
    dynCtx.ball &&
    Number.isFinite(dynCtx.ball.x) &&
    Number.isFinite(dynCtx.ball.y) &&
    resolvePhase(dynCtx) !== null &&
    !isPenalty &&
    !context.isFreeKick
  ) {
    const shooterDynIn = resolveDynamicPlayerInput(shooterInput, shooterLoc, dynCtx);
    const dynShooterEff = effectiveAttributes(shooterDynIn.player, shooterLoc.zone, {
      playerPos: shooterDynIn.playerPos,
      context: shooterDynIn.context,
    });
    warnings.push(...dynShooterEff.warnings);
    const dynShooterRating = computeActionRatingFromAttrs(
      dynShooterEff.value.attributes,
      "shot"
    );
    const dynShooterImpact = (dynShooterRating - 68) / 35;
    const rawDynamicShotOffset = dynShooterImpact - shooterImpact;
    const bounded = boundDynamicOffset(
      baseShotLogit,
      staticShotNetOffset,
      rawDynamicShotOffset,
      clampBounds
    );
    dynamicShotOffset = bounded.offset;
    successProbability = bounded.probability;
    dynamicShotDelta = dynShooterEff.value.dynamicDelta ?? 0;
  }

  const saveProbability = clampProb(1 - successProbability, clampBounds);

  const probWithoutWall = clampProb(
    sigmoid(baseShotLogit + pCfg.logisticK * (shooterImpact - gkImpact)),
    clampBounds
  );
  const wallBlockPct =
    context.isFreeKick && defendersInCone > 0
      ? Math.max(
          1,
          Math.min(
            99,
            Math.round(((probWithoutWall - successProbability) / Math.max(0.005, probWithoutWall)) * 100)
          )
        )
      : 0;

  const baseReasons = topReasons([
    {
      key: "engine.reason.finishingSkill",
      signedImpact: Number(shooterImpact.toFixed(3)),
      params: { rating: Math.round(shooterRate.value.rating) },
    },
    {
      key: "engine.reason.gkSave",
      signedImpact: Number((-gkImpact).toFixed(3)),
      params: { gkRating: Math.round(gkRate.value.rating) },
    },
    {
      key: "engine.reason.shotDistance",
      signedImpact: Number(distImpact.toFixed(3)),
      params: { distanceM: Math.round(distM) },
    },
    {
      key: "engine.reason.shotAngle",
      signedImpact: Number(angleImpact.toFixed(3)),
      params: { angleDeg: Math.round(angleDeg) },
    },
    ...(context.isFreeKick && defendersInCone > 0
      ? []
      : [
          {
            key: "engine.reason.defendersInCone",
            signedImpact: Number((-coneImpact).toFixed(3)),
            params: { count: defendersInCone },
          },
        ]),
    ...(Math.abs(dynamicShotOffset) > 0.0005
      ? [
          {
            key: "engine.reason.zoneFit",
            signedImpact: Number(dynamicShotOffset.toFixed(3)),
            params: { delta: formatZoneDeltaParam(dynamicShotDelta) },
          },
        ]
      : []),
  ]);

  const shotContextReason: ReasonFactor | null =
    Math.abs(shotContextOffset) > 0.0005
      ? {
          key: "engine.reason.shotContext",
          signedImpact: Number(shotContextOffset.toFixed(3)),
          params: {
            formation: shotContextFormation || "4-4-2",
            style: (shotContextStyle || "balanced_direct").replace(/_/g, "-"),
          },
        }
      : null;

  const reasons: ReasonFactor[] =
    context.isFreeKick && defendersInCone > 0
      ? [
          ...baseReasons.slice(0, 2),
          {
            key: "engine.reason.wallBlock",
            signedImpact: Number((-coneImpact).toFixed(3)),
            params: { pct: wallBlockPct },
          },
        ].sort((a, b) => Math.abs(b.signedImpact) - Math.abs(a.signedImpact))
      : shotContextReason
        ? (baseReasons.some((r) => r.key === "engine.reason.shotContext")
            ? baseReasons
            : [...baseReasons.slice(0, 2), shotContextReason]
          ).sort((a, b) => Math.abs(b.signedImpact) - Math.abs(a.signedImpact))
        : baseReasons;

  return {
    value: {
      successProbability,
      saveProbability,
      riskTier: classifyRiskTier(successProbability),
      unlocked: isPenalty || distM <= 35,
      distanceM: distM,
      angleRad,
      defendersInCone,
      reasons,
    },
    warnings,
  };
}

export function evaluateAllLanes(
  ballHolder: PitchPlayer,
  teammates: PitchPlayer[],
  defenders: PitchPlayer[],
  context: PassContext = {}
): EngineResult<LaneEvaluationItem[]> {
  const warnings: string[] = [];
  const items: LaneEvaluationItem[] = [];

  for (const mate of teammates) {
    if (mate.player.id === ballHolder.player.id) continue;
    const res = evaluatePass(ballHolder, mate, defenders, context);
    warnings.push(...res.warnings);
    items.push({
      targetId: mate.player.id,
      passType: context.passType ?? "pass",
      evaluation: res.value,
    });
  }

  return { value: items, warnings };
}
