import { clampAttribute } from "./attributes";
import { ENGINE_CONFIG } from "./config";
import { dynamicFit } from "./dynamicZone";
import { NATURAL_ZONES, normalizePosition, zoneFit } from "./positions";
import { deriveAttributes } from "./roles";
import type {
  AnyAttributeKey,
  AttributeKey,
  AttributeMap,
  DynamicZoneContext,
  EnginePlayer,
  EngineResult,
  Zone,
  ZoneCoord,
} from "./types";

export interface EffectiveDynamicInput {
  playerPos: { x: number; y: number };
  context: DynamicZoneContext;
}

export interface EffectiveAttributesResult {
  attributes: AttributeMap;
  penalty: number;
  distance: number;
  isNatural: boolean;
  zone: Zone;
  relevantAttributes: AnyAttributeKey[];
  pressureTolerance: number;
  pressureResistance: number;
  dynamicDelta?: number;
}

/**
 * Computes effective receiver pressure resistance from role tolerance plus a bounded
 * monotonic contribution from effective composure, firstTouch, and strength.
 */
export function computePressureResistance(
  rolePressureTolerance: number,
  attrs: Pick<AttributeMap, "composure" | "firstTouch" | "strength">
): number {
  const pCfg = ENGINE_CONFIG.probability;
  const w = pCfg.pressureResistanceWeights;
  const weighted =
    attrs.composure * w.composure +
    attrs.firstTouch * w.firstTouch +
    attrs.strength * w.strength;
  const attrContribution =
    pCfg.pressureResistanceCap *
    Math.tanh((weighted - pCfg.pressureResistanceBaseline) / pCfg.pressureResistanceScale);
  return rolePressureTolerance + attrContribution;
}

const effectiveCache = new WeakMap<
  object,
  Map<string, EngineResult<EffectiveAttributesResult>>
>();

function buildEffectiveResult(
  derived: ReturnType<typeof deriveAttributes>,
  fit: ReturnType<typeof zoneFit>,
  dynamicDelta?: number,
  dynamicRelevant?: AnyAttributeKey[]
): EngineResult<EffectiveAttributesResult> {
  const effective: AttributeMap = { ...derived.value.attributes };
  const relStatic = fit.penalty > 0 ? new Set(fit.relevantAttributes) : null;
  const relDyn =
    dynamicDelta && Math.abs(dynamicDelta) > 0
      ? new Set(dynamicRelevant ?? fit.relevantAttributes)
      : null;

  if (relStatic || relDyn) {
    for (const key of Object.keys(effective) as AnyAttributeKey[]) {
      const curVal = effective[key];
      if (typeof curVal !== "number") continue;
      const staticPenalty = relStatic?.has(key) ? fit.penalty : 0;
      const dynAdjust = relDyn?.has(key) ? (dynamicDelta ?? 0) : 0;
      if (staticPenalty !== 0 || dynAdjust !== 0) {
        effective[key] = clampAttribute(curVal - staticPenalty + dynAdjust);
      }
    }
  }

  return {
    value: {
      attributes: effective,
      penalty: fit.penalty,
      distance: fit.distance,
      isNatural: fit.isNatural,
      zone: fit.zone,
      relevantAttributes: fit.relevantAttributes,
      pressureTolerance: derived.value.pressureTolerance,
      pressureResistance: computePressureResistance(derived.value.pressureTolerance, effective),
      ...(dynamicDelta !== undefined ? { dynamicDelta } : {}),
    },
    warnings: [...derived.warnings, ...fit.warnings],
  };
}

export function effectiveAttributes(
  playerInput: EnginePlayer | unknown,
  zoneInput: ZoneCoord | unknown,
  dynamicInput?: EffectiveDynamicInput
): EngineResult<EffectiveAttributesResult> {
  const hasDynamic = Boolean(
    dynamicInput &&
      dynamicInput.context &&
      dynamicInput.context.ball &&
      (dynamicInput.context.phase || dynamicInput.context.possession)
  );

  if (
    !hasDynamic &&
    playerInput !== null &&
    typeof playerInput === "object" &&
    zoneInput !== null &&
    typeof zoneInput === "object" &&
    "col" in zoneInput &&
    "row" in zoneInput
  ) {
    const zCoord = zoneInput as ZoneCoord;
    const zKey = `${zCoord.col}:${zCoord.row}`;
    let byZone = effectiveCache.get(playerInput as object);
    const cached = byZone?.get(zKey);
    if (cached) return cached;

    const derived = deriveAttributes(playerInput);
    const fit = zoneFit(playerInput, zoneInput);
    const result = buildEffectiveResult(derived, fit);
    if (!byZone) {
      byZone = new Map();
      effectiveCache.set(playerInput as object, byZone);
    }
    byZone.set(zKey, result);
    return result;
  }

  const derived = deriveAttributes(playerInput);
  const fit = zoneFit(playerInput, zoneInput);

  if (hasDynamic && dynamicInput) {
    const playerMeta =
      playerInput && typeof playerInput === "object" && "position" in playerInput
        ? (playerInput as Pick<EnginePlayer, "position" | "canAlsoPlay"> & { id?: string })
        : { position: "CM", canAlsoPlay: [] };
    const dyn = dynamicFit(playerMeta, dynamicInput.playerPos, dynamicInput.context);
    return buildEffectiveResult(derived, fit, dyn.delta, dyn.relevantAttributes);
  }

  return buildEffectiveResult(derived, fit);
}

export function overallRating(
  playerInput: EnginePlayer | unknown,
  positionInput?: string
): EngineResult<number> {
  const warnings: string[] = [];
  const rawPos =
    positionInput ??
    (playerInput && typeof playerInput === "object" && "position" in playerInput
      ? String((playerInput as EnginePlayer).position ?? "CM")
      : "CM");
  const posRes = normalizePosition(rawPos);
  warnings.push(...posRes.warnings);

  const natZone = NATURAL_ZONES[posRes.position]?.[0] ?? { col: 2, row: 2 };
  const eff = effectiveAttributes(playerInput, natZone);
  warnings.push(...eff.warnings);

  const weights =
    ENGINE_CONFIG.overallWeights[posRes.position] ?? ENGINE_CONFIG.overallWeights.CM;
  let sum = 0;
  let totalW = 0;
  for (const [k, w] of Object.entries(weights)) {
    if (typeof w !== "number" || w <= 0) continue;
    sum += eff.value.attributes[k as AttributeKey] * w;
    totalW += w;
  }

  const rawScore = totalW > 0 ? sum / totalW : 60;
  const clamped = Math.max(0, Math.min(99, Math.round(rawScore)));
  return { value: clamped, warnings };
}
