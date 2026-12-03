import {
  type AttributeKey,
  deriveAttributes,
  toEnginePlayer,
} from "@/lib/engine";

export const MANAGER_FIT_LABEL = "Manager fit (design assumption)";

export const MANAGER_DEFAULT_FORMATIONS: Record<string, string> = {
  "Brian Clough": "4-4-2",
  "Pep Guardiola": "4-3-3",
  "José Mourinho": "4-2-3-1",
  "Ralf Rangnick": "4-4-2",
};

const MANAGER_FIT_WEIGHTS: Record<string, Partial<Record<AttributeKey, number>>> = {
  "Ralf Rangnick": {
    workRate: 0.45,
    stamina: 0.3,
    acceleration: 0.25,
  },
  "Pep Guardiola": {
    passing: 0.3,
    vision: 0.25,
    composure: 0.25,
    firstTouch: 0.2,
  },
  "José Mourinho": {
    positioning: 0.4,
    strength: 0.3,
    marking: 0.3,
  },
  "Brian Clough": {
    longPassing: 0.35,
    finishing: 0.35,
    pace: 0.3,
  },
};

const BASELINE_ATTR = 70;
const DELTA_SCALE = 5;
const MAX_DELTA = 3;

function normalizeManagerKey(managerName: string): string {
  const trimmed = managerName.trim().toLowerCase();
  if (trimmed.includes("rangnick")) return "Ralf Rangnick";
  if (trimmed.includes("pep") || trimmed.includes("guardiola")) return "Pep Guardiola";
  if (trimmed.includes("mourinho")) return "José Mourinho";
  if (trimmed.includes("clough")) return "Brian Clough";
  return managerName;
}

export function getManagerDefaultFormation(managerName: string): string {
  const key = normalizeManagerKey(managerName);
  return MANAGER_DEFAULT_FORMATIONS[key] || "4-4-2";
}

function clampDelta(val: number): number {
  const rounded = Math.round(val);
  const clamped = Math.max(-MAX_DELTA, Math.min(MAX_DELTA, rounded));
  return clamped === 0 ? 0 : clamped;
}

function resolveAttributes(
  playerOrAttrs: Record<string, unknown> | Partial<Record<AttributeKey, number>>
): Partial<Record<AttributeKey, number>> {
  if (!playerOrAttrs || typeof playerOrAttrs !== "object") return {};

  // If it looks like a direct attribute map (e.g. unit tests passing { workRate: 95, ... })
  const hasPlayerIdentity =
    "name" in playerOrAttrs || "position" in playerOrAttrs || "id" in playerOrAttrs;
  if (!hasPlayerIdentity) {
    return playerOrAttrs as Partial<Record<AttributeKey, number>>;
  }

  const enginePlayer = toEnginePlayer(playerOrAttrs as Parameters<typeof toEnginePlayer>[0]).value;
  return deriveAttributes(enginePlayer).value.attributes;
}

/**
 * Pure display-only Manager Fit delta in [-3, +3], 0 for an average (70) player.
 * Never mutates or feeds into engine simulation inputs.
 */
export function computeManagerFit(
  playerOrAttrs: Record<string, unknown> | Partial<Record<AttributeKey, number>>,
  managerName: string
): number {
  const key = normalizeManagerKey(managerName);
  const weights = MANAGER_FIT_WEIGHTS[key];
  if (!weights) return 0;

  const attrs = resolveAttributes(playerOrAttrs);
  let weightedSum = 0;
  let totalWeight = 0;

  for (const [attrKey, weight] of Object.entries(weights) as [AttributeKey, number][]) {
    const raw = attrs[attrKey];
    const val = typeof raw === "number" && Number.isFinite(raw) ? raw : BASELINE_ATTR;
    weightedSum += val * weight;
    totalWeight += weight;
  }

  if (totalWeight <= 0) return 0;
  const weightedAvg = weightedSum / totalWeight;
  return clampDelta((weightedAvg - BASELINE_ATTR) / DELTA_SCALE);
}

export function computeTeamManagerFit(
  players: Array<Record<string, unknown>>,
  managerName: string
): number {
  if (!Array.isArray(players) || players.length === 0) return 0;
  let sum = 0;
  for (const p of players) {
    sum += computeManagerFit(p, managerName);
  }
  return clampDelta(sum / players.length);
}

export function formatManagerFit(delta: number): string {
  if (delta > 0) return `+${delta}`;
  if (delta < 0) return `${delta}`;
  return "0";
}
