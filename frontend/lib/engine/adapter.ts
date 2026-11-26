import { z } from "zod";
import { clampAttribute } from "./attributes";
import type { PitchPlayer } from "./actions";
import { ENGINE_CONFIG } from "./config";
import { getFormationEffects } from "./formation";
import { resolvePlaystyle } from "./playstyle";
import { getPositionBaseline } from "./positions";
import {
  ATTRIBUTE_KEYS,
  type AttributeKey,
  type AttributeMap,
  type EnginePlayer,
  type EngineResult,
  type Playstyle,
} from "./types";

export const OPPONENT_STRENGTHS = ["Weak", "Average", "Strong", "Elite"] as const;
export type OpponentStrength = (typeof OPPONENT_STRENGTHS)[number];

export interface PitchMetres {
  x: number; // 0..105
  y: number; // 0..68
}

export interface PitchPercent {
  x: number; // 0..100
  y: number; // 0..100
}

/**
 * ONLY conversion between token percentage coordinates (0..100) and pitch metres (105x68).
 */
export function toPitchMetres(xPct: number, yPct: number): PitchMetres {
  const safeX = Number.isFinite(xPct) ? Math.max(0, Math.min(100, xPct)) : 50;
  const safeY = Number.isFinite(yPct) ? Math.max(0, Math.min(100, yPct)) : 50;
  return {
    x: (safeX / 100) * ENGINE_CONFIG.pitch.lengthM,
    y: (safeY / 100) * ENGINE_CONFIG.pitch.widthM,
  };
}

/**
 * ONLY conversion from pitch metres (105x68) back to token percentage coordinates (0..100).
 */
export function fromPitchMetres(xM: number, yM: number): PitchPercent {
  const safeX = Number.isFinite(xM)
    ? Math.max(0, Math.min(ENGINE_CONFIG.pitch.lengthM, xM))
    : ENGINE_CONFIG.pitch.lengthM / 2;
  const safeY = Number.isFinite(yM)
    ? Math.max(0, Math.min(ENGINE_CONFIG.pitch.widthM, yM))
    : ENGINE_CONFIG.pitch.widthM / 2;
  return {
    x: (safeX / ENGINE_CONFIG.pitch.lengthM) * 100,
    y: (safeY / ENGINE_CONFIG.pitch.widthM) * 100,
  };
}

const AUTH_ROLES = new Set(["owner", "coach", "captain", "vice_captain", "player"]);

const RawStorePlayerSchema = z
  .object({
    id: z.string().min(1).optional(),
    playerId: z.string().min(1).optional(),
    name: z.string().optional(),
    number: z.coerce.number().finite().optional(),
    position: z.string().optional(),
    slotLabel: z.string().optional(),
    role: z.string().nullable().optional(),
    significantFactor: z.string().nullable().optional(),
    tacticalRole: z.string().nullable().optional(),
    strengths: z.array(z.string()).optional(),
    weaknesses: z.array(z.string()).optional(),
    canAlsoPlay: z.array(z.string()).optional(),
    preferredFoot: z.string().optional(),
    explicitAttributes: z.record(z.string(), z.number().finite()).optional(),
    x: z.number().finite().optional(),
    y: z.number().finite().optional(),
    pitchX: z.number().finite().optional(),
    pitchY: z.number().finite().optional(),
  })
  .passthrough();

export function toEnginePlayer(rawInput: unknown): EngineResult<EnginePlayer> {
  const warnings: string[] = [];
  const parsed = RawStorePlayerSchema.safeParse(rawInput);

  if (!parsed.success) {
    warnings.push("Invalid player record; fell back to default CM profile.");
    return {
      value: {
        id: "unknown_player",
        name: "Unknown Player",
        position: "CM",
        canAlsoPlay: [],
        role: "None",
        strengths: [],
        weaknesses: [],
        preferredFoot: "Right",
      },
      warnings,
    };
  }

  const raw = parsed.data;
  const id = raw.id || raw.playerId || "unknown_player";
  if (!raw.id && !raw.playerId) {
    warnings.push("Player missing id; used fallback id.");
  }

  const name = raw.name?.trim() || "Player";
  const position = (raw.position || raw.slotLabel || "CM").trim().toUpperCase();

  // Store players carry tactical role in significantFactor (while role may hold auth PlayerRole)
  let tacticalRole = "None";
  if (raw.significantFactor && raw.significantFactor.trim()) {
    tacticalRole = raw.significantFactor.trim();
  } else if (raw.role && raw.role.trim() && !AUTH_ROLES.has(raw.role.trim().toLowerCase())) {
    tacticalRole = raw.role.trim();
  }

  const preferredFoot =
    raw.preferredFoot === "Left" || raw.preferredFoot === "Both" || raw.preferredFoot === "Right"
      ? raw.preferredFoot
      : "Right";

  let explicitAttributes: Partial<Record<AttributeKey, number>> | undefined;
  if (raw.explicitAttributes) {
    const cleaned: Partial<Record<AttributeKey, number>> = {};
    for (const [k, v] of Object.entries(raw.explicitAttributes)) {
      if ((ATTRIBUTE_KEYS as readonly string[]).includes(k) && Number.isFinite(v)) {
        cleaned[k as AttributeKey] = clampAttribute(v);
      }
    }
    if (Object.keys(cleaned).length > 0) {
      explicitAttributes = cleaned;
    }
  }

  return {
    value: {
      id,
      name,
      position,
      canAlsoPlay: Array.isArray(raw.canAlsoPlay) ? raw.canAlsoPlay : [],
      role: tacticalRole,
      strengths: Array.isArray(raw.strengths) ? raw.strengths : [],
      weaknesses: Array.isArray(raw.weaknesses) ? raw.weaknesses : [],
      preferredFoot,
      ...(explicitAttributes ? { explicitAttributes } : {}),
    },
    warnings,
  };
}

export function mapOpponentStrength(input: unknown): EngineResult<OpponentStrength> {
  if (typeof input === "string") {
    const match = OPPONENT_STRENGTHS.find(
      (s) => s.toLowerCase() === input.trim().toLowerCase()
    );
    if (match) return { value: match, warnings: [] };
  }
  return {
    value: "Average",
    warnings:
      input === undefined || input === null
        ? []
        : [`Unknown opponent strength "${String(input)}"; fell back to Average.`],
  };
}

export function buildOpponentEnginePlayer(
  rawInput: unknown,
  strengthInput: OpponentStrength | unknown = "Average"
): EngineResult<EnginePlayer> {
  const warnings: string[] = [];
  const parsed = RawStorePlayerSchema.safeParse(rawInput);
  const strengthRes = mapOpponentStrength(strengthInput);
  warnings.push(...strengthRes.warnings);

  const presetVal = ENGINE_CONFIG.adapter.opponentStrengthPresets[strengthRes.value];
  const avgVal = ENGINE_CONFIG.adapter.opponentStrengthPresets.Average;
  const scale = presetVal / avgVal;

  if (!parsed.success) {
    warnings.push("Invalid opponent record; fell back to CM baseline.");
    const base = getPositionBaseline("CM");
    const scaled = {} as AttributeMap;
    for (const key of ATTRIBUTE_KEYS) {
      scaled[key] = clampAttribute(base.attributes[key] * scale);
    }
    return {
      value: {
        id: "opp_unknown",
        name: "Opponent",
        position: "CM",
        canAlsoPlay: [],
        role: "None",
        strengths: [],
        weaknesses: [],
        preferredFoot: "Right",
        explicitAttributes: scaled,
      },
      warnings,
    };
  }

  const raw = parsed.data;
  const id = raw.id || raw.playerId || "opp_player";
  const rawPos = (raw.position || raw.role || raw.slotLabel || "CM").trim().toUpperCase();
  const isGk = rawPos === "GK";
  const base = getPositionBaseline(isGk ? "GK" : rawPos);
  warnings.push(...base.warnings);

  const shirtNumber =
    typeof raw.number === "number" && Number.isFinite(raw.number) ? Math.round(raw.number) : 5;
  // Deterministic spread by shirt number in [-4.5, +4.5]
  const spread = ((Math.abs(shirtNumber) % 7) - 3) * 1.5;

  const scaledAttrs = {} as AttributeMap;
  for (const key of ATTRIBUTE_KEYS) {
    scaledAttrs[key] = clampAttribute(base.attributes[key] * scale + spread);
  }

  return {
    value: {
      id,
      name: raw.name?.trim() || `${rawPos} #${shirtNumber}`,
      position: isGk ? "GK" : rawPos,
      canAlsoPlay: [],
      role: isGk ? "Shot Stopper" : "None",
      strengths: [],
      weaknesses: [],
      preferredFoot: "Right",
      explicitAttributes: scaledAttrs,
    },
    warnings,
  };
}

export interface ToEngineTeamOptions {
  isOpponent?: boolean;
  opponentStrength?: OpponentStrength | string;
}

export function toEngineTeam(
  rawTeamInput: unknown,
  options: ToEngineTeamOptions = {}
): EngineResult<PitchPlayer[]> {
  const warnings: string[] = [];
  if (!Array.isArray(rawTeamInput)) {
    return {
      value: [],
      warnings: ["Team input is not an array; returned empty team."],
    };
  }

  const result: PitchPlayer[] = [];
  for (let i = 0; i < rawTeamInput.length; i++) {
    const item = rawTeamInput[i];
    const parsed = RawStorePlayerSchema.safeParse(item);
    const raw = parsed.success ? parsed.data : {};

    const xPct =
      typeof raw.x === "number" && Number.isFinite(raw.x)
        ? raw.x
        : typeof raw.pitchX === "number" && Number.isFinite(raw.pitchX)
          ? raw.pitchX
          : 50;
    const yPct =
      typeof raw.y === "number" && Number.isFinite(raw.y)
        ? raw.y
        : typeof raw.pitchY === "number" && Number.isFinite(raw.pitchY)
          ? raw.pitchY
          : 50;

    if (
      (raw.x === undefined || !Number.isFinite(raw.x)) &&
      (raw.pitchX === undefined || !Number.isFinite(raw.pitchX))
    ) {
      warnings.push(`Player at index ${i} missing valid x coordinate; defaulted to 50%.`);
    }

    const metres = toPitchMetres(xPct, yPct);
    const playerRes = options.isOpponent
      ? buildOpponentEnginePlayer(item, options.opponentStrength)
      : toEnginePlayer(item);
    warnings.push(...playerRes.warnings);

    result.push({
      player: playerRes.value,
      x: metres.x,
      y: metres.y,
    });
  }

  return { value: result, warnings };
}

export function mapManagerToPlaystyle(managerName: unknown): EngineResult<Playstyle> {
  return resolvePlaystyle(managerName);
}

export function mapTacticalStyleToPlaystyle(style: unknown): EngineResult<Playstyle> {
  return resolvePlaystyle(style);
}

export function mapPassRisk(risk: unknown): EngineResult<number> {
  if (typeof risk === "string") {
    const key = risk.trim().toLowerCase() as keyof typeof ENGINE_CONFIG.adapter.passRiskMap;
    if (key in ENGINE_CONFIG.adapter.passRiskMap) {
      return { value: ENGINE_CONFIG.adapter.passRiskMap[key], warnings: [] };
    }
  }
  return {
    value: ENGINE_CONFIG.adapter.passRiskMap.balanced,
    warnings: [`Unknown passRisk "${String(risk)}"; fell back to balanced.`],
  };
}

export function mapTempo(tempo: unknown): EngineResult<number> {
  if (typeof tempo === "string") {
    const key = tempo.trim().toLowerCase() as keyof typeof ENGINE_CONFIG.adapter.tempoMap;
    if (key in ENGINE_CONFIG.adapter.tempoMap) {
      return { value: ENGINE_CONFIG.adapter.tempoMap[key], warnings: [] };
    }
  }
  return {
    value: ENGINE_CONFIG.adapter.tempoMap.normal,
    warnings: [`Unknown tempo "${String(tempo)}"; fell back to normal.`],
  };
}

export function mapOpponentShapeToFormation(shape: unknown): EngineResult<string> {
  if (typeof shape === "string") {
    const normalized = shape.trim().replace(/_/g, "-");
    const fx = getFormationEffects(normalized);
    return { value: fx.value.id, warnings: fx.warnings };
  }
  return {
    value: "4-4-2",
    warnings: [`Unknown opponent shape "${String(shape)}"; fell back to 4-4-2.`],
  };
}

export function mapSquadFormation(formationId: unknown): EngineResult<string> {
  if (typeof formationId === "string") {
    const trimmed = formationId.trim();
    if (trimmed in ENGINE_CONFIG.formations) {
      return { value: trimmed, warnings: [] };
    }
    const base = trimmed.split("-").slice(0, 3).join("-");
    if (base in ENGINE_CONFIG.formations) {
      return { value: base, warnings: [] };
    }
  }
  return {
    value: "4-3-3",
    warnings: [`Unknown squad formation "${String(formationId)}"; fell back to 4-3-3.`],
  };
}

export type MappedPassDelivery = "auto" | "pass" | "throughBall";

export function mapPassDelivery(mode: unknown): EngineResult<MappedPassDelivery> {
  if (typeof mode === "string") {
    const lower = mode.trim().toLowerCase();
    if (lower === "auto") return { value: "auto", warnings: [] };
    if (lower === "feet" || lower === "pass") return { value: "pass", warnings: [] };
    if (lower === "through" || lower === "throughball" || lower === "through_ball") {
      return { value: "throughBall", warnings: [] };
    }
  }
  return {
    value: "auto",
    warnings: [`Unknown passDelivery "${String(mode)}"; fell back to auto.`],
  };
}
