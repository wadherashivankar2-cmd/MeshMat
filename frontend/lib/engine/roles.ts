import { z } from "zod";
import { clampAttribute } from "./attributes";
import { ENGINE_CONFIG } from "./config";
import { getPositionBaseline } from "./positions";
import {
  ATTRIBUTE_KEYS,
  PREFERRED_FEET,
  type AttributeKey,
  type AttributeMap,
  type EnginePlayer,
  type EngineResult,
  type PreferredFoot,
  type RoleDefinition,
} from "./types";

export const ROLES: Record<string, RoleDefinition> = Object.fromEntries(
  Object.entries(ENGINE_CONFIG.roles).map(([name, cfg]) => [
    name,
    {
      name,
      boosts: cfg.boosts,
      pressureTolerance: cfg.pressureTolerance,
    },
  ])
);

const RawPlayerInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  position: z.unknown().optional(),
  canAlsoPlay: z.array(z.unknown()).optional(),
  role: z.unknown().optional(),
  strengths: z.array(z.unknown()).optional(),
  weaknesses: z.array(z.unknown()).optional(),
  preferredFoot: z.unknown().optional(),
  explicitAttributes: z.record(z.string(), z.unknown()).optional(),
});

export function normalizeRole(roleInput: unknown): {
  role: RoleDefinition;
  warnings: string[];
} {
  if (typeof roleInput === "string") {
    const trimmed = roleInput.trim();
    if (trimmed === "" || trimmed.toLowerCase() === "none" || trimmed.toLowerCase() === "none (standard)") {
      return { role: ROLES["None"], warnings: [] };
    }
    const exact = ROLES[trimmed];
    if (exact) {
      return { role: exact, warnings: [] };
    }
    const caseMatch = Object.keys(ROLES).find(
      (k) => k.toLowerCase() === trimmed.toLowerCase()
    );
    if (caseMatch) {
      return { role: ROLES[caseMatch], warnings: [] };
    }
  }
  return {
    role: ROLES["None"],
    warnings: [`Unknown role "${String(roleInput)}"; fell back to None.`],
  };
}

export function normalizePreferredFoot(input: unknown): {
  foot: PreferredFoot;
  warnings: string[];
} {
  if (typeof input === "string") {
    const match = PREFERRED_FEET.find(
      (f) => f.toLowerCase() === input.trim().toLowerCase()
    );
    if (match) return { foot: match, warnings: [] };
  }
  return {
    foot: "Right",
    warnings: [`Invalid preferredFoot "${String(input)}"; fell back to Right.`],
  };
}

function stackMonotonic(deltas: number[], decay: number): number {
  if (deltas.length === 0) return 0;
  const sorted = [...deltas].sort((a, b) => Math.abs(b) - Math.abs(a));
  let total = 0;
  let weight = 1;
  for (const d of sorted) {
    total += d * weight;
    weight *= decay;
  }
  return total;
}

export interface DerivedAttributesResult {
  attributes: AttributeMap;
  role: RoleDefinition;
  pressureTolerance: number;
}

export function deriveAttributes(
  playerInput: EnginePlayer | unknown
): EngineResult<DerivedAttributesResult> {
  const warnings: string[] = [];

  if (!playerInput || typeof playerInput !== "object") {
    const base = getPositionBaseline("CM");
    warnings.push("Invalid player object; fell back to CM baseline.");
    return {
      value: {
        attributes: base.attributes,
        role: ROLES["None"],
        pressureTolerance: 0,
      },
      warnings: [...warnings, ...base.warnings],
    };
  }

  const parsed = RawPlayerInputSchema.safeParse(playerInput);
  const raw = parsed.success
    ? parsed.data
    : (playerInput as Record<string, unknown>);

  const base = getPositionBaseline(raw.position);
  warnings.push(...base.warnings);

  const { role, warnings: roleWarnings } = normalizeRole(raw.role);
  warnings.push(...roleWarnings);

  const posBuckets: Record<AttributeKey, number[]> = {} as Record<
    AttributeKey,
    number[]
  >;
  const negBuckets: Record<AttributeKey, number[]> = {} as Record<
    AttributeKey,
    number[]
  >;
  const swPosBuckets: Record<AttributeKey, number[]> = {} as Record<
    AttributeKey,
    number[]
  >;
  const swNegBuckets: Record<AttributeKey, number[]> = {} as Record<
    AttributeKey,
    number[]
  >;
  for (const key of ATTRIBUTE_KEYS) {
    posBuckets[key] = [];
    negBuckets[key] = [];
    swPosBuckets[key] = [];
    swNegBuckets[key] = [];
  }

  for (const [k, v] of Object.entries(role.boosts)) {
    const key = k as AttributeKey;
    if (typeof v === "number" && Number.isFinite(v)) {
      if (v > 0) posBuckets[key].push(v);
      else if (v < 0) negBuckets[key].push(v);
    }
  }

  const rawStrengths = Array.isArray(raw.strengths) ? raw.strengths : [];
  if (!Array.isArray(raw.strengths) && raw.strengths !== undefined) {
    warnings.push("Invalid strengths array; treated as empty.");
  }
  for (const s of rawStrengths) {
    if (typeof s !== "string") {
      warnings.push(`Invalid strength entry "${String(s)}"; ignored.`);
      continue;
    }
    const trimmed = s.trim();
    const mapping = ENGINE_CONFIG.strengths[trimmed];
    if (!mapping) {
      warnings.push(`Unknown strength "${trimmed}"; mapped to 0.`);
      continue;
    }
    for (const [k, v] of Object.entries(mapping)) {
      const key = k as AttributeKey;
      if (typeof v === "number" && v > 0) {
        posBuckets[key].push(v);
        swPosBuckets[key].push(v);
      }
    }
  }

  const rawWeaknesses = Array.isArray(raw.weaknesses) ? raw.weaknesses : [];
  if (!Array.isArray(raw.weaknesses) && raw.weaknesses !== undefined) {
    warnings.push("Invalid weaknesses array; treated as empty.");
  }
  for (const w of rawWeaknesses) {
    if (typeof w !== "string") {
      warnings.push(`Invalid weakness entry "${String(w)}"; ignored.`);
      continue;
    }
    const trimmed = w.trim();
    const mapping = ENGINE_CONFIG.weaknesses[trimmed];
    if (!mapping) {
      warnings.push(`Unknown weakness "${trimmed}"; mapped to 0.`);
      continue;
    }
    for (const [k, v] of Object.entries(mapping)) {
      const key = k as AttributeKey;
      if (typeof v === "number" && v < 0) {
        negBuckets[key].push(v);
        swNegBuckets[key].push(v);
      }
    }
  }

  const decay = ENGINE_CONFIG.attributes.diminishingDecay;
  const cap = ENGINE_CONFIG.attributes.deltaCap;

  const derived = {} as AttributeMap;
  for (const key of ATTRIBUTE_KEYS) {
    const posTotal = Math.min(cap, stackMonotonic(posBuckets[key], decay));
    const negTotal = Math.max(-cap, stackMonotonic(negBuckets[key], decay));
    const netDelta = Math.max(-cap, Math.min(cap, posTotal + negTotal));
    derived[key] = clampAttribute(base.attributes[key] + netDelta);
  }

  // Explicit user numbers apply strength/weakness deltas on top of the explicit value (clamped 1-99)
  if (raw.explicitAttributes && typeof raw.explicitAttributes === "object") {
    for (const [k, val] of Object.entries(raw.explicitAttributes)) {
      if (!(ATTRIBUTE_KEYS as readonly string[]).includes(k)) {
        warnings.push(`Unknown explicit attribute "${k}"; ignored.`);
        continue;
      }
      if (
        typeof val !== "number" ||
        !Number.isFinite(val) ||
        val < ENGINE_CONFIG.attributes.inputMin ||
        val > ENGINE_CONFIG.attributes.inputMax
      ) {
        warnings.push(
          `Invalid explicit attribute value for "${k}" (${String(val)}); kept derived value.`
        );
        continue;
      }
      const key = k as AttributeKey;
      const swPos = Math.min(cap, stackMonotonic(swPosBuckets[key], decay));
      const swNeg = Math.max(-cap, stackMonotonic(swNegBuckets[key], decay));
      const swNetDelta = Math.max(-cap, Math.min(cap, swPos + swNeg));
      derived[key] = clampAttribute(val + swNetDelta);
    }
  }

  return {
    value: {
      attributes: derived,
      role,
      pressureTolerance: role.pressureTolerance,
    },
    warnings,
  };
}
