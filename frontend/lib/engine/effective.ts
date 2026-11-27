import { clampAttribute } from "./attributes";
import { zoneFit } from "./positions";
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
    },
    warnings: [...derived.warnings, ...fit.warnings],
  };
}
