import { clampAttribute } from "./attributes";
import { ENGINE_CONFIG } from "./config";
import { NATURAL_ZONES, normalizePosition, zoneFit } from "./positions";
import { deriveAttributes } from "./roles";
import type {
  AttributeKey,
  AttributeMap,
  EnginePlayer,
  EngineResult,
  Zone,
  ZoneCoord,
} from "./types";

export interface EffectiveAttributesResult {
  attributes: AttributeMap;
  penalty: number;
  distance: number;
  isNatural: boolean;
  zone: Zone;
  relevantAttributes: AttributeKey[];
  pressureTolerance: number;
  pressureResistance: number;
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

export function effectiveAttributes(
  playerInput: EnginePlayer | unknown,
  zoneInput: ZoneCoord | unknown
): EngineResult<EffectiveAttributesResult> {
  if (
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
    const effective: AttributeMap = { ...derived.value.attributes };
    if (fit.penalty > 0) {
      for (const key of fit.relevantAttributes) {
        effective[key] = clampAttribute(effective[key] - fit.penalty);
      }
    }
    const result: EngineResult<EffectiveAttributesResult> = {
      value: {
        attributes: effective,
        penalty: fit.penalty,
        distance: fit.distance,
        isNatural: fit.isNatural,
        zone: fit.zone,
        relevantAttributes: fit.relevantAttributes,
        pressureTolerance: derived.value.pressureTolerance,
        pressureResistance: computePressureResistance(derived.value.pressureTolerance, effective),
      },
      warnings: [...derived.warnings, ...fit.warnings],
    };
    if (!byZone) {
      byZone = new Map();
      effectiveCache.set(playerInput as object, byZone);
    }
    byZone.set(zKey, result);
    return result;
  }

  const derived = deriveAttributes(playerInput);
  const fit = zoneFit(playerInput, zoneInput);

  const effective: AttributeMap = { ...derived.value.attributes };
  if (fit.penalty > 0) {
    for (const key of fit.relevantAttributes) {
      effective[key] = clampAttribute(effective[key] - fit.penalty);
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
    },
    warnings: [...derived.warnings, ...fit.warnings],
  };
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
