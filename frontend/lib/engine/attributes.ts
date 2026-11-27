import { z } from "zod";
import { ENGINE_CONFIG } from "./config";
import {
  ATTRIBUTE_KEYS,
  type AttributeKey,
  type AttributeMap,
  type PartialAttributeMap,
} from "./types";

export interface AttributeMetadata {
  key: AttributeKey;
  label: string;
  category: "technical" | "physical" | "tactical" | "goalkeeping";
}

export const ATTRIBUTE_CATALOG: Record<AttributeKey, AttributeMetadata> = {
  passing: { key: "passing", label: "Passing", category: "technical" },
  vision: { key: "vision", label: "Vision", category: "tactical" },
  longPassing: { key: "longPassing", label: "Long Passing", category: "technical" },
  crossing: { key: "crossing", label: "Crossing", category: "technical" },
  dribbling: { key: "dribbling", label: "Dribbling", category: "technical" },
  firstTouch: { key: "firstTouch", label: "First Touch", category: "technical" },
  pace: { key: "pace", label: "Pace", category: "physical" },
  acceleration: { key: "acceleration", label: "Acceleration", category: "physical" },
  stamina: { key: "stamina", label: "Stamina", category: "physical" },
  strength: { key: "strength", label: "Strength", category: "physical" },
  aerial: { key: "aerial", label: "Aerial", category: "physical" },
  finishing: { key: "finishing", label: "Finishing", category: "technical" },
  longShots: { key: "longShots", label: "Long Shots", category: "technical" },
  composure: { key: "composure", label: "Composure", category: "tactical" },
  positioning: { key: "positioning", label: "Positioning", category: "tactical" },
  tackling: { key: "tackling", label: "Tackling", category: "tactical" },
  interceptions: { key: "interceptions", label: "Interceptions", category: "tactical" },
  marking: { key: "marking", label: "Marking", category: "tactical" },
  pressing: { key: "pressing", label: "Pressing", category: "tactical" },
  reflexes: { key: "reflexes", label: "Reflexes", category: "goalkeeping" },
  handling: { key: "handling", label: "Handling", category: "goalkeeping" },
  distribution: { key: "distribution", label: "Distribution", category: "goalkeeping" },
  agility: { key: "agility", label: "Agility", category: "physical" },
  workRate: { key: "workRate", label: "Work Rate", category: "physical" },
  setPieces: { key: "setPieces", label: "Set Pieces", category: "technical" },
};

export const AttributeValueSchema = z
  .number()
  .finite()
  .min(ENGINE_CONFIG.attributes.inputMin)
  .max(ENGINE_CONFIG.attributes.inputMax);

export function clampAttribute(value: number): number {
  if (!Number.isFinite(value)) return ENGINE_CONFIG.attributes.min;
  const rounded = Math.round(value);
  return Math.max(
    ENGINE_CONFIG.attributes.min,
    Math.min(ENGINE_CONFIG.attributes.max, rounded)
  );
}

export function createUniformAttributes(fill: number): AttributeMap {
  const clamped = clampAttribute(fill);
  const map = {} as AttributeMap;
  for (const key of ATTRIBUTE_KEYS) {
    map[key] = clamped;
  }
  return map;
}

export function buildAttributeProfile(
  baseFill: number,
  overrides: PartialAttributeMap
): AttributeMap {
  const map = createUniformAttributes(baseFill);
  for (const key of ATTRIBUTE_KEYS) {
    const v = overrides[key];
    if (typeof v === "number" && Number.isFinite(v)) {
      map[key] = clampAttribute(v);
    }
  }
  return map;
}
