import { z } from "zod";
import { ENGINE_CONFIG } from "./config";
import { PLAYSTYLES, type EngineResult, type Playstyle } from "./types";

export interface PlaystyleEffects {
  playstyle: Playstyle;
  tempo: number;
  riskAppetite: number;
  directness: number;
  pressIntensity: number;
  laneUnlockOffset: number;
  shortLinkBonus: number;
  forwardGainBonus: number;
  carrierPressureBias: number;
}

const PlaystyleOrManagerSchema = z.string().min(1);

const PLAYSTYLE_ALIASES: Record<string, Playstyle> = {
  "tiki-taka": "tiki_taka",
  tiki_taka: "tiki_taka",
  possession: "possession",
  "possession control": "possession",
  gegenpressing: "gegenpressing",
  "high press": "gegenpressing",
  high_press: "gegenpressing",
  "counter-attack": "counter_attack",
  counter_attack: "counter_attack",
  "low block": "low_block",
  low_block: "low_block",
  "low block & break": "low_block",
  balanced_direct: "balanced_direct",
};

export function resolvePlaystyle(input: unknown): EngineResult<Playstyle> {
  const parsed = PlaystyleOrManagerSchema.safeParse(input);
  if (parsed.success) {
    const raw = parsed.data.trim();
    const mgr = ENGINE_CONFIG.managers[raw];
    if (mgr) {
      return { value: mgr.defaultPlaystyle, warnings: [] };
    }
    const lower = raw.toLowerCase();
    if ((PLAYSTYLES as readonly string[]).includes(lower)) {
      return { value: lower as Playstyle, warnings: [] };
    }
    const alias = PLAYSTYLE_ALIASES[lower];
    if (alias) {
      return { value: alias, warnings: [] };
    }
  }
  return {
    value: "possession",
    warnings: [
      `Unknown playstyle or manager "${String(input)}"; fell back to possession.`,
    ],
  };
}

export function getPlaystyleEffects(
  input: unknown
): EngineResult<PlaystyleEffects> {
  const resolved = resolvePlaystyle(input);
  const cfg = ENGINE_CONFIG.playstyleEffects[resolved.value];
  return {
    value: {
      playstyle: resolved.value,
      ...cfg,
    },
    warnings: resolved.warnings,
  };
}
