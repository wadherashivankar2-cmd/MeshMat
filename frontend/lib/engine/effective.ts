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

export function effectiveAttributes(
  playerInput: EnginePlayer | unknown,
  zoneInput: ZoneCoord | unknown
): EngineResult<EffectiveAttributesResult> {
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
