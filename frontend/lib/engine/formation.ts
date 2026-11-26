import { z } from "zod";
import { ENGINE_CONFIG } from "./config";
import { getPositionBaseline } from "./positions";
import { deriveAttributes } from "./roles";
import type {
  AttributeKey,
  AttributeMap,
  EnginePlayer,
  EngineResult,
} from "./types";

export type FormationId = keyof typeof ENGINE_CONFIG.formations;

export interface FormationEffects {
  id: string;
  width: number;
  compactness: number;
  midfieldCount: number;
  lineHeight: number;
  linkUpBonus: number;
  laneUnlockThresholdOffset: number;
}

export type TeamActionKey =
  | "pass"
  | "throughBall"
  | "longBall"
  | "cross"
  | "dribble"
  | "shot"
  | "tackle"
  | "interception"
  | "press"
  | "save";

const FormationIdSchema = z.string().min(1);

export function getFormationEffects(
  formationInput: unknown
): EngineResult<FormationEffects> {
  const parsed = FormationIdSchema.safeParse(formationInput);
  if (parsed.success) {
    const key = parsed.data.trim();
    const cfg = ENGINE_CONFIG.formations[key];
    if (cfg) {
      return {
        value: { id: key, ...cfg },
        warnings: [],
      };
    }
  }
  const fallback = ENGINE_CONFIG.formations["4-4-2"];
  return {
    value: { id: "4-4-2", ...fallback },
    warnings: [
      `Unknown formation "${String(formationInput)}"; fell back to 4-4-2.`,
    ],
  };
}

function computeActionScore(
  attrs: AttributeMap,
  action: TeamActionKey
): number {
  const weights = ENGINE_CONFIG.actionWeights[action] ?? {};
  let sum = 0;
  let totalWeight = 0;
  for (const [k, w] of Object.entries(weights)) {
    if (typeof w === "number" && w > 0) {
      sum += (attrs[k as AttributeKey] ?? 50) * w;
      totalWeight += w;
    }
  }
  return totalWeight > 0 ? sum / totalWeight : 50;
}

function isPlayerRelevantForAction(
  position: string,
  action: TeamActionKey
): boolean {
  const pos = position.trim().toUpperCase();
  if (action === "save") return pos === "GK";
  if (pos === "GK") return false;
  if (action === "shot") {
    return ["ST", "SS", "CF", "LW", "RW", "LF", "RF", "AM", "CAM", "LM", "RM", "CM"].includes(pos);
  }
  if (action === "cross") {
    return ["LB", "RB", "LWB", "RWB", "LM", "RM", "LW", "RW"].includes(pos);
  }
  return true;
}

export function teamRating(
  playersInput: EnginePlayer[] | unknown,
  actionInput: TeamActionKey | unknown
): EngineResult<number> {
  const warnings: string[] = [];
  const validActions = Object.keys(ENGINE_CONFIG.actionWeights);
  const action: TeamActionKey =
    typeof actionInput === "string" && validActions.includes(actionInput)
      ? (actionInput as TeamActionKey)
      : "pass";

  if (action !== actionInput) {
    warnings.push(`Unknown action "${String(actionInput)}"; fell back to pass.`);
  }

  if (!Array.isArray(playersInput) || playersInput.length === 0) {
    const base = getPositionBaseline("CM");
    const score = computeActionScore(base.attributes, action) / 100;
    return {
      value: score,
      warnings: [...warnings, "Empty or invalid players list; fell back to CM baseline."],
    };
  }

  const relevantScores: number[] = [];
  const allScores: number[] = [];

  for (const p of playersInput) {
    const derived = deriveAttributes(p);
    warnings.push(...derived.warnings);
    const score = computeActionScore(derived.value.attributes, action);
    allScores.push(score);

    const pos =
      p && typeof p === "object" && "position" in p
        ? String((p as EnginePlayer).position ?? "")
        : "";
    if (isPlayerRelevantForAction(pos, action)) {
      relevantScores.push(score);
    }
  }

  const pool = relevantScores.length > 0 ? relevantScores : allScores;
  if (relevantScores.length === 0) {
    warnings.push(
      `No role-specific players for "${action}"; averaged across all ${allScores.length} players.`
    );
  }
  const mean = pool.reduce((acc, v) => acc + v, 0) / pool.length;
  return {
    value: Math.max(0.01, Math.min(0.99, mean / 100)),
    warnings,
  };
}
