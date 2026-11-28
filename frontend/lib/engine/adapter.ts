import { z } from "zod";
import { clampAttribute, ATTRIBUTE_CATALOG } from "./attributes";
import { rateAction, type PitchPlayer } from "./actions";
import {
  ENGINE_CONFIG,
  TEAM_LANE_OPTIONS_CONFIG,
  TEAM_LANE_PLAYSTYLE_SPREAD_CONFIG,
} from "./config";
import { deriveTeamLineHeights } from "./dynamicZone";
import { deriveAttributes } from "./roles";
import { getFormationEffects, teamRating } from "./formation";
import { getPlaystyleEffects, resolvePlaystyle } from "./playstyle";
import { overallRating } from "./effective";
import { NATURAL_ZONES, getPositionBaseline, normalizePosition, zoneFit } from "./positions";
import {
  computeTeamAttackComponents,
  evaluateAllLanes,
  evaluatePass,
  evaluateShot,
  type LaneEvaluationItem,
  type PassEvaluation,
  type ShotEvaluation,
} from "./probability";
import { mulberry32, resolveEvent } from "./rng";
import {
  ATTRIBUTE_KEYS,
  OPTIONAL_ATTRIBUTE_KEYS,
  type AnyAttributeKey,
  type AttributeKey,
  type AttributeMap,
  type DynamicZoneContext,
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

  let explicitAttributes: Partial<Record<AnyAttributeKey, number>> | undefined;
  if (raw.explicitAttributes) {
    const cleaned: Partial<Record<AnyAttributeKey, number>> = {};
    const validKeys: readonly string[] = [...ATTRIBUTE_KEYS, ...OPTIONAL_ATTRIBUTE_KEYS];
    for (const [k, v] of Object.entries(raw.explicitAttributes)) {
      if (validKeys.includes(k) && Number.isFinite(v)) {
        cleaned[k as AnyAttributeKey] = clampAttribute(v);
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

const ownPlayerCache = new WeakMap<object, EngineResult<EnginePlayer>>();
const oppPlayerCache = new WeakMap<
  object,
  Map<string, EngineResult<EnginePlayer>>
>();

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

  const strengthKey = String(options.opponentStrength ?? "Average");
  const result: PitchPlayer[] = [];
  for (let i = 0; i < rawTeamInput.length; i++) {
    const item = rawTeamInput[i];
    const obj = item !== null && typeof item === "object" ? (item as Record<string, unknown>) : null;
    const rawX = obj?.x ?? obj?.pitchX;
    const rawY = obj?.y ?? obj?.pitchY;
    const xPct = typeof rawX === "number" && Number.isFinite(rawX) ? rawX : 50;
    const yPct = typeof rawY === "number" && Number.isFinite(rawY) ? rawY : 50;

    if (typeof rawX !== "number" || !Number.isFinite(rawX)) {
      warnings.push(`Player at index ${i} missing valid x coordinate; defaulted to 50%.`);
    }

    const metres = toPitchMetres(xPct, yPct);
    let playerRes: EngineResult<EnginePlayer>;
    if (obj) {
      if (options.isOpponent) {
        let byStrength = oppPlayerCache.get(obj);
        const cached = byStrength?.get(strengthKey);
        if (cached) {
          playerRes = cached;
        } else {
          playerRes = buildOpponentEnginePlayer(item, options.opponentStrength);
          if (!byStrength) {
            byStrength = new Map();
            oppPlayerCache.set(obj, byStrength);
          }
          byStrength.set(strengthKey, playerRes);
        }
      } else {
        const cached = ownPlayerCache.get(obj);
        if (cached) {
          playerRes = cached;
        } else {
          playerRes = toEnginePlayer(item);
          ownPlayerCache.set(obj, playerRes);
        }
      }
    } else {
      playerRes = options.isOpponent
        ? buildOpponentEnginePlayer(item, options.opponentStrength)
        : toEnginePlayer(item);
    }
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

export type SimScenario = "open_play" | "throw_in" | "free_kick";

export function applyScenarioPositions<
  TUser extends { id: string; x: number; y: number; position?: string },
  TOpp extends { id: string; x: number; y: number; position?: string; role?: string }
>(
  userPlayers: TUser[],
  opponentPlayers: TOpp[],
  ballHolderId: string,
  scenarioMode: SimScenario | string,
  options: { throwInZone?: string; freeKickSpot?: { x: number; y: number } } = {}
): { userPlayers: TUser[]; opponentPlayers: TOpp[] } {
  if (scenarioMode === "throw_in") {
    const zoneX =
      options.throwInZone === "attacking_third"
        ? 78
        : options.throwInZone === "defensive_escape"
          ? 24
          : 52;
    const touchY = 4;
    const nextUsers = userPlayers.map((p) =>
      p.id === ballHolderId ? { ...p, x: zoneX, y: touchY } : p
    );
    // Closest 2 non-GK opponents tighten marking near the throw-in
    let shifted = 0;
    const nextOpps = opponentPlayers.map((o) => {
      if (o.position === "GK" || o.role === "GK" || shifted >= 2) return o;
      const dist = Math.hypot(o.x - zoneX, o.y - touchY);
      if (dist < 32) {
        shifted += 1;
        return {
          ...o,
          x: Math.max(8, Math.min(92, zoneX + (shifted === 1 ? 6 : -5))),
          y: Math.max(8, Math.min(90, touchY + (shifted === 1 ? 10 : 14))),
        };
      }
      return o;
    });
    return { userPlayers: nextUsers, opponentPlayers: nextOpps };
  }

  if (scenarioMode === "free_kick") {
    const spotPct = options.freeKickSpot ?? { x: 76, y: 34 };
    const spotM = toPitchMetres(spotPct.x, spotPct.y);
    const goalM = { x: ENGINE_CONFIG.pitch.lengthM, y: ENGINE_CONFIG.pitch.widthM / 2 };
    const dx = goalM.x - spotM.x;
    const dy = goalM.y - spotM.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    const perpX = -uy;
    const perpY = ux;

    // 4-man wall at 9.15 m from the ball toward goal
    const wallCenterM = { x: spotM.x + ux * 9.15, y: spotM.y + uy * 9.15 };
    const nextUsers = userPlayers.map((p) =>
      p.id === ballHolderId ? { ...p, x: spotPct.x, y: spotPct.y } : p
    );
    let wallIdx = 0;
    const nextOpps = opponentPlayers.map((o) => {
      if (o.position === "GK" || o.role === "GK" || wallIdx >= 4) return o;
      const offsetM = (wallIdx - 1.5) * 0.9;
      wallIdx += 1;
      const posPct = fromPitchMetres(
        wallCenterM.x + perpX * offsetM,
        wallCenterM.y + perpY * offsetM
      );
      return {
        ...o,
        x: Number(posPct.x.toFixed(1)),
        y: Number(posPct.y.toFixed(1)),
      };
    });
    return { userPlayers: nextUsers, opponentPlayers: nextOpps };
  }

  return { userPlayers, opponentPlayers };
}

export interface SimulateSlotAnchorPct {
  x: number;
  y: number;
  position?: string;
}

function buildSimulateDynamicZoneContext(
  engineUsers: PitchPlayer[],
  engineOpps: PitchPlayer[],
  holder: PitchPlayer | undefined,
  slotAnchorsPct?: Record<string, SimulateSlotAnchorPct>
): DynamicZoneContext | undefined {
  if (!holder) return undefined;
  const ownPlayers = engineUsers.map((u) => ({
    x: u.x,
    y: u.y,
    position: u.player.position,
  }));
  const oppPlayers = engineOpps.map((o) => ({
    x: o.x,
    y: o.y,
    position: o.player.position,
  }));
  const { ownLineHeight, oppLineHeight } = deriveTeamLineHeights(ownPlayers, oppPlayers);
  let slotAnchors: DynamicZoneContext["slotAnchors"];
  if (slotAnchorsPct) {
    slotAnchors = {};
    for (const [id, anchor] of Object.entries(slotAnchorsPct)) {
      const m = toPitchMetres(anchor.x, anchor.y);
      slotAnchors[id] = { x: m.x, y: m.y, position: anchor.position };
    }
  }
  return {
    ball: { x: holder.x, y: holder.y },
    phase: "in_possession",
    ownLineHeight,
    oppLineHeight,
    ownPlayers,
    oppPlayers,
    ...(slotAnchors ? { slotAnchors } : {}),
  };
}

export interface EvaluateSimulateLanesInput {
  userPlayers: unknown[];
  opponentPlayers: unknown[];
  ballHolderId: string;
  squadFormation: string;
  opponentStrength: OpponentStrength | string;
  selectedManager: string;
  playstyle: string;
  passRisk: string;
  tempo: string;
  passDelivery: string;
  scenarioMode?: SimScenario | string;
  maxLanes?: number;
  slotAnchors?: Record<string, SimulateSlotAnchorPct>;
}

export function evaluateSimulateLanes(
  input: EvaluateSimulateLanesInput
): EngineResult<LaneEvaluationItem[]> {
  const warnings: string[] = [];

  const userTeamRes = toEngineTeam(input.userPlayers, { isOpponent: false });
  const oppTeamRes = toEngineTeam(input.opponentPlayers, {
    isOpponent: true,
    opponentStrength: input.opponentStrength,
  });
  warnings.push(...userTeamRes.warnings, ...oppTeamRes.warnings);

  const engineUsers = userTeamRes.value;
  const engineOpps = oppTeamRes.value;
  const holder =
    engineUsers.find((p) => p.player.id === input.ballHolderId) || engineUsers[0];
  if (!holder || engineUsers.length < 2) {
    return { value: [], warnings };
  }

  const teammates = engineUsers.filter((p) => p.player.id !== holder.player.id);
  const primaryRes = mapManagerToPlaystyle(input.selectedManager);
  const secondaryRes = mapTacticalStyleToPlaystyle(input.playstyle);
  const riskRes = mapPassRisk(input.passRisk);
  const tempoRes = mapTempo(input.tempo);
  const formRes = mapSquadFormation(input.squadFormation);
  const deliveryRes = mapPassDelivery(input.passDelivery);

  warnings.push(
    ...primaryRes.warnings,
    ...secondaryRes.warnings,
    ...riskRes.warnings,
    ...tempoRes.warnings,
    ...formRes.warnings,
    ...deliveryRes.warnings
  );

  const baseContext = {
    formation: formRes.value,
    playstyle: primaryRes.value,
    secondaryPlaystyle: secondaryRes.value,
    secondaryPlaystyleWeight: ENGINE_CONFIG.adapter.secondaryPlaystyleWeight,
    riskAppetite: riskRes.value,
    tempo: tempoRes.value,
    noOffside: input.scenarioMode === "throw_in",
    markingScale: input.scenarioMode === "throw_in" ? 1.35 : 1,
    dynamicZone:
      input.scenarioMode === "throw_in" || input.scenarioMode === "free_kick"
        ? undefined
        : buildSimulateDynamicZoneContext(
            engineUsers,
            engineOpps,
            holder,
            input.slotAnchors
          ),
  };

  let candidates: LaneEvaluationItem[] = [];
  let fallbackPool: LaneEvaluationItem[] = [];

  if (input.scenarioMode === "throw_in") {
    const passRes = evaluateAllLanes(holder, teammates, engineOpps, {
      ...baseContext,
      passType: "pass",
    });
    warnings.push(...passRes.warnings);
    const shortPool = passRes.value.filter(
      (item) => item.evaluation.distanceM <= ENGINE_CONFIG.probability.mediumPassMaxM
    );
    fallbackPool = shortPool.length >= 2 ? shortPool : passRes.value;
    candidates = shortPool.filter((item) => item.evaluation.unlocked);
  } else if (input.scenarioMode === "free_kick") {
    const crossRes = evaluateAllLanes(holder, teammates, engineOpps, {
      ...baseContext,
      passType: "cross",
    });
    warnings.push(...crossRes.warnings);
    fallbackPool = crossRes.value;
    candidates = crossRes.value.filter((item) => item.evaluation.unlocked);
  } else if (deliveryRes.value === "auto") {
    const passRes = evaluateAllLanes(holder, teammates, engineOpps, {
      ...baseContext,
      passType: "pass",
    });
    const throughRes = evaluateAllLanes(holder, teammates, engineOpps, {
      ...baseContext,
      passType: "throughBall",
    });
    warnings.push(...passRes.warnings, ...throughRes.warnings);
    fallbackPool = passRes.value;
    candidates = [...passRes.value, ...throughRes.value].filter(
      (item) => item.evaluation.unlocked
    );
  } else {
    const forcedRes = evaluateAllLanes(holder, teammates, engineOpps, {
      ...baseContext,
      passType: deliveryRes.value,
    });
    warnings.push(...forcedRes.warnings);
    fallbackPool = forcedRes.value;
    candidates = forcedRes.value.filter((item) => item.evaluation.unlocked);
  }

  // Ensure at least minVisibleLanesClamp (2) unique-receiver lanes when >=2 teammates exist
  const minFloor = Math.min(TEAM_LANE_OPTIONS_CONFIG.minVisibleLanesClamp, teammates.length);
  const uniqueCandidateReceivers = new Set(candidates.map((c) => c.targetId));
  if (uniqueCandidateReceivers.size < minFloor && fallbackPool.length > 0) {
    const sortedFallback = [...fallbackPool]
      .filter((c) => !c.evaluation.offside && !uniqueCandidateReceivers.has(c.targetId))
      .sort((a, b) => b.evaluation.successProbability - a.evaluation.successProbability);
    for (const item of sortedFallback) {
      if (uniqueCandidateReceivers.size >= minFloor) break;
      candidates.push(item);
      uniqueCandidateReceivers.add(item.targetId);
    }
  }

  // Compute progressionValue and expectedValue = success * progressionValue^w
  const progCfg = ENGINE_CONFIG.adapter.progression;
  const pStyleFx = getPlaystyleEffects(primaryRes.value).value;
  const sStyleFx = getPlaystyleEffects(secondaryRes.value).value;
  const secW = ENGINE_CONFIG.adapter.secondaryPlaystyleWeight;
  const blendedDirectness =
    pStyleFx.directness * (1 - secW) + sStyleFx.directness * secW;

  const riskMin = ENGINE_CONFIG.adapter.passRiskMap.safe;
  const riskMax = ENGINE_CONFIG.adapter.passRiskMap.high;
  const blendedRiskAppetite =
    pStyleFx.riskAppetite * (1 - secW) + sStyleFx.riskAppetite * secW;
  const riskInputNorm = Math.max(
    0,
    Math.min(1, (riskRes.value - riskMin) / Math.max(0.01, riskMax - riskMin))
  );
  const riskNorm = Math.max(0, Math.min(1, riskInputNorm * 0.65 + blendedRiskAppetite * 0.35));
  const w =
    progCfg.riskExponentMin +
    riskNorm * (progCfg.riskExponentMax - progCfg.riskExponentMin);

  const pitchLen = ENGINE_CONFIG.pitch.lengthM;
  const halfWidth = ENGINE_CONFIG.pitch.widthM / 2;

  const scoredCandidates = candidates.map((item) => {
    const recv = engineUsers.find((u) => u.player.id === item.targetId);
    const rx = recv?.x ?? holder.x;
    const ry = recv?.y ?? holder.y;
    const metresGain = Math.max(0, rx - holder.x) / 45;
    let brokenLines = 0;
    for (const opp of engineOpps) {
      if (opp.x > holder.x && opp.x <= rx) brokenLines += 1;
    }
    const lineBreak = Math.min(1, brokenLines / 4);
    const zoneThreat = (rx / pitchLen) * 0.7 + (1 - Math.abs(ry - halfWidth) / halfWidth) * 0.3;

    const shortLinkPref =
      item.evaluation.distanceM <= 25 && blendedDirectness < 0.4
        ? (0.4 - blendedDirectness) * 1.4
        : 0;

    const progressionValue = Math.max(
      0.2,
      Math.min(
        1.6,
        progCfg.baseValue +
          progCfg.metresGainWeight * (0.35 + blendedDirectness * progCfg.directnessShift) * metresGain +
          progCfg.lineBreakBonus * lineBreak +
          progCfg.zoneThreatWeight * zoneThreat +
          shortLinkPref
      )
    );
    const expectedValue = item.evaluation.successProbability * Math.pow(progressionValue, w);
    return {
      ...item,
      progressionValue: Number(progressionValue.toFixed(4)),
      expectedValue: Number(expectedValue.toFixed(4)),
    };
  });

  const tCfg = TEAM_LANE_OPTIONS_CONFIG;
  const spreadCfg = TEAM_LANE_PLAYSTYLE_SPREAD_CONFIG;
  const { formScore, styleScore, attackScore } = computeTeamAttackComponents(
    formRes.value,
    primaryRes.value,
    secondaryRes.value,
    ENGINE_CONFIG.adapter.secondaryPlaystyleWeight
  );
  const blendedPressIntensity =
    pStyleFx.pressIntensity * (1 - secW) + sStyleFx.pressIntensity * secW;
  let dynamicMaxLanes = ENGINE_CONFIG.adapter.maxVisibleLanes;
  if (
    attackScore >= tCfg.attackingVisibleMinScore ||
    (formScore >= tCfg.attackingVisibleMinFormScore &&
      styleScore >= tCfg.attackingVisibleMinStyleScore) ||
    (styleScore >= spreadCfg.playstyleAttackMinStyleScore &&
      attackScore >= spreadCfg.playstyleAttackMinAttackScore &&
      (blendedPressIntensity >= spreadCfg.playstyleAttackHighPressMin ||
        formScore <= spreadCfg.playstyleAttackCompactFormMax))
  ) {
    dynamicMaxLanes = tCfg.maxAttackingVisibleLanes;
  } else if (
    attackScore <= tCfg.defensiveVisibleMaxScore ||
    (styleScore <= spreadCfg.playstyleDefenseMaxStyleScore &&
      attackScore <= spreadCfg.playstyleDefenseMaxAttackScore)
  ) {
    dynamicMaxLanes = tCfg.minDefensiveVisibleLanes;
  }

  const limit =
    typeof input.maxLanes === "number" && input.maxLanes > 0
      ? input.maxLanes
      : Math.max(
          tCfg.minVisibleLanesClamp,
          Math.min(tCfg.maxVisibleLanesClamp, dynamicMaxLanes)
        );

  // Tier-diverse selection:
  // 1. Always keep at least one safe option (Defensive or highest probability)
  // 2. Pick the best lane per distinct tier by expectedValue (never two lanes to one receiver)
  // 3. Fill remaining slots up to N by expectedValue
  const sortedByProb = [...scoredCandidates].sort(
    (a, b) => b.evaluation.successProbability - a.evaluation.successProbability
  );
  const safeAnchor =
    sortedByProb.find((c) => c.evaluation.riskTier === "Defensive") || sortedByProb[0];

  const sortedByEv = [...scoredCandidates].sort(
    (a, b) => (b.expectedValue ?? 0) - (a.expectedValue ?? 0)
  );

  const picked: LaneEvaluationItem[] = [];
  const usedReceivers = new Set<string>();
  const coveredTiers = new Set<string>();
  const riskMode = typeof input.passRisk === "string" ? input.passRisk.trim().toLowerCase() : "balanced";

  if (riskMode === "safe") {
    const safePool = sortedByEv.filter(
      (c) => c.evaluation.riskTier === "Defensive" || c.evaluation.riskTier === "Fair"
    );
    // Tier-diverse pass across Defensive and Fair first
    for (const item of safePool) {
      if (picked.length >= limit) break;
      if (coveredTiers.has(item.evaluation.riskTier)) continue;
      if (usedReceivers.has(item.targetId)) continue;
      picked.push(item);
      usedReceivers.add(item.targetId);
      coveredTiers.add(item.evaluation.riskTier);
    }
    for (const item of safePool) {
      if (picked.length >= limit) break;
      if (usedReceivers.has(item.targetId)) continue;
      picked.push(item);
      usedReceivers.add(item.targetId);
    }
    // Only if fewer than 4 unique-receiver lanes are Defensive or Fair, allow at most 1 Risky lane
    if (picked.length < limit) {
      const oneRisky = sortedByEv.find(
        (c) => c.evaluation.riskTier === "Risky" && !usedReceivers.has(c.targetId)
      );
      if (oneRisky) {
        picked.push(oneRisky);
        usedReceivers.add(oneRisky.targetId);
      }
    }
    // Guarantee minimum visible floor (2) when enough unique receivers exist
    if (picked.length < Math.min(tCfg.minVisibleLanesClamp, teammates.length)) {
      for (const item of sortedByProb) {
        if (picked.length >= Math.min(tCfg.minVisibleLanesClamp, teammates.length)) break;
        if (usedReceivers.has(item.targetId)) continue;
        picked.push(item);
        usedReceivers.add(item.targetId);
      }
    }
  } else {
    // First pass: best lane per distinct tier by expectedValue
    for (const item of sortedByEv) {
      if (picked.length >= limit) break;
      if (coveredTiers.has(item.evaluation.riskTier)) continue;
      if (usedReceivers.has(item.targetId)) continue;
      picked.push(item);
      usedReceivers.add(item.targetId);
      coveredTiers.add(item.evaluation.riskTier);
    }

    // Ensure safe option is included if not already covered
    if (safeAnchor && !coveredTiers.has("Defensive") && !usedReceivers.has(safeAnchor.targetId)) {
      if (picked.length >= limit) {
        const removed = picked.pop();
        if (removed) usedReceivers.delete(removed.targetId);
      }
      picked.push(safeAnchor);
      usedReceivers.add(safeAnchor.targetId);
    }

    // Fill remaining slots by expectedValue
    for (const item of sortedByEv) {
      if (picked.length >= limit) break;
      if (usedReceivers.has(item.targetId)) continue;
      picked.push(item);
      usedReceivers.add(item.targetId);
    }

    // In High mode, ensure at least one Risky or Super Risky lane when one is unlocked
    if (riskMode === "high") {
      const hasRisky = picked.some(
        (c) => c.evaluation.riskTier === "Risky" || c.evaluation.riskTier === "Super Risky"
      );
      if (!hasRisky) {
        const riskyCandidate =
          sortedByEv.find(
            (c) =>
              (c.evaluation.riskTier === "Risky" || c.evaluation.riskTier === "Super Risky") &&
              !usedReceivers.has(c.targetId)
          ) ||
          sortedByEv.find(
            (c) => c.evaluation.riskTier === "Risky" || c.evaluation.riskTier === "Super Risky"
          );
        if (riskyCandidate) {
          if (picked.length >= limit) {
            // Replace the lowest-EV item that isn't the safeAnchor (if possible)
            let replaceIdx = picked.length - 1;
            for (let i = picked.length - 1; i >= 0; i--) {
              if (!safeAnchor || picked[i].targetId !== safeAnchor.targetId) {
                replaceIdx = i;
                break;
              }
            }
            picked.splice(replaceIdx, 1, riskyCandidate);
          } else {
            picked.push(riskyCandidate);
          }
        }
      }
    }
  }

  picked.sort((a, b) => (b.expectedValue ?? 0) - (a.expectedValue ?? 0));

  return { value: picked, warnings };
}

export function deriveStepSeed(playSeed: number, stepIndex: number): number {
  const s = Number.isFinite(playSeed) ? Math.floor(playSeed) >>> 0 : 42;
  const idx = Number.isFinite(stepIndex) ? Math.floor(stepIndex) >>> 0 : 0;
  return (((s * 2654435761) ^ (idx * 2246822519)) >>> 0) || 1;
}

export interface InterceptorResult {
  id: string;
  name: string;
  number: number;
  xPct: number;
  yPct: number;
  onLane: boolean;
}

function pointToSeg(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): { dist: number; t: number } {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-6) return { dist: Math.hypot(px - ax, py - ay), t: 0 };
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return { dist: Math.hypot(px - (ax + t * dx), py - (ay + t * dy)), t };
}

export function findLaneInterceptor(
  passer: PitchPlayer | undefined,
  receiver: PitchPlayer | undefined,
  defenders: Array<{ pitchPlayer: PitchPlayer; number: number; xPct: number; yPct: number }>,
  squadFormation: string
): InterceptorResult | null {
  if (defenders.length === 0 || !passer || !receiver) return null;
  const formFx = getFormationEffects(squadFormation);
  const laneHalfWidth = (5 + formFx.value.width * 3) / 2;

  const onLaneCandidates: Array<{
    def: (typeof defenders)[number];
    rating: number;
    dist: number;
  }> = [];
  const fallbackCandidates: Array<{
    def: (typeof defenders)[number];
    dist: number;
  }> = [];

  for (const d of defenders) {
    const seg = pointToSeg(
      d.pitchPlayer.x,
      d.pitchPlayer.y,
      passer.x,
      passer.y,
      receiver.x,
      receiver.y
    );
    if (seg.t > 0.05 && seg.t < 0.95 && seg.dist <= laneHalfWidth) {
      const rate = rateAction(d.pitchPlayer, "interception");
      onLaneCandidates.push({ def: d, rating: rate.value.rating, dist: seg.dist });
    } else {
      fallbackCandidates.push({ def: d, dist: seg.dist });
    }
  }

  if (onLaneCandidates.length > 0) {
    onLaneCandidates.sort((a, b) => {
      if (Math.abs(b.rating - a.rating) > 1e-9) return b.rating - a.rating;
      return a.def.number - b.def.number;
    });
    const best = onLaneCandidates[0].def;
    return {
      id: best.pitchPlayer.player.id,
      name: best.pitchPlayer.player.name,
      number: best.number,
      xPct: best.xPct,
      yPct: best.yPct,
      onLane: true,
    };
  }

  fallbackCandidates.sort((a, b) => {
    if (Math.abs(a.dist - b.dist) > 1e-9) return a.dist - b.dist;
    return a.def.number - b.def.number;
  });
  const fb = fallbackCandidates[0].def;
  return {
    id: fb.pitchPlayer.player.id,
    name: fb.pitchPlayer.player.name,
    number: fb.number,
    xPct: fb.xPct,
    yPct: fb.yPct,
    onLane: false,
  };
}

export interface ResolvePassAttemptInput {
  userPlayers: unknown[];
  opponentPlayers: Array<{ id: string; name?: string; number?: number; x: number; y: number; position?: string; role?: string }>;
  fromId: string;
  toId: string;
  passType: "pass" | "throughBall";
  squadFormation: string;
  opponentStrength: OpponentStrength | string;
  selectedManager: string;
  playstyle: string;
  passRisk: string;
  tempo: string;
  playSeed: number;
  stepIndex: number;
  scenarioMode?: SimScenario | string;
  slotAnchors?: Record<string, SimulateSlotAnchorPct>;
}

export interface ResolvePassAttemptResult {
  success: boolean;
  evaluation: PassEvaluation;
  roll: number;
  interceptor: InterceptorResult | null;
}

export function resolvePassAttempt(
  input: ResolvePassAttemptInput
): EngineResult<ResolvePassAttemptResult> {
  const warnings: string[] = [];
  const userTeamRes = toEngineTeam(input.userPlayers, { isOpponent: false });
  const oppTeamRes = toEngineTeam(input.opponentPlayers, {
    isOpponent: true,
    opponentStrength: input.opponentStrength,
  });
  warnings.push(...userTeamRes.warnings, ...oppTeamRes.warnings);

  const passer = userTeamRes.value.find((p) => p.player.id === input.fromId) || userTeamRes.value[0];
  const receiver = userTeamRes.value.find((p) => p.player.id === input.toId) || userTeamRes.value[1];

  const primaryRes = mapManagerToPlaystyle(input.selectedManager);
  const secondaryRes = mapTacticalStyleToPlaystyle(input.playstyle);
  const riskRes = mapPassRisk(input.passRisk);
  const tempoRes = mapTempo(input.tempo);
  const formRes = mapSquadFormation(input.squadFormation);

  const dynCtx =
    input.scenarioMode === "throw_in" || input.scenarioMode === "free_kick"
      ? undefined
      : buildSimulateDynamicZoneContext(
          userTeamRes.value,
          oppTeamRes.value,
          passer,
          input.slotAnchors
        );

  const evalRes = evaluatePass(passer, receiver, oppTeamRes.value, {
    passType: input.passType,
    formation: formRes.value,
    playstyle: primaryRes.value,
    secondaryPlaystyle: secondaryRes.value,
    secondaryPlaystyleWeight: ENGINE_CONFIG.adapter.secondaryPlaystyleWeight,
    riskAppetite: riskRes.value,
    tempo: tempoRes.value,
    noOffside: input.scenarioMode === "throw_in",
    markingScale: input.scenarioMode === "throw_in" ? 1.35 : 1,
    dynamicZone: dynCtx,
  });
  warnings.push(...evalRes.warnings);

  const rng = mulberry32(deriveStepSeed(input.playSeed, input.stepIndex));
  const eventRes = resolveEvent(evalRes.value.successProbability, rng);
  warnings.push(...eventRes.warnings);

  let interceptor: InterceptorResult | null = null;
  if (!eventRes.value.success) {
    const oppMeta = oppTeamRes.value.map((pp, idx) => {
      const raw = input.opponentPlayers[idx];
      return {
        pitchPlayer: pp,
        number: typeof raw?.number === "number" ? raw.number : idx + 1,
        xPct: typeof raw?.x === "number" ? raw.x : 50,
        yPct: typeof raw?.y === "number" ? raw.y : 50,
      };
    });
    interceptor = findLaneInterceptor(passer, receiver, oppMeta, formRes.value);
  }

  return {
    value: {
      success: eventRes.value.success,
      evaluation: evalRes.value,
      roll: eventRes.value.roll,
      interceptor,
    },
    warnings,
  };
}

export interface ShotBlockerInfo {
  id: string;
  name: string;
  number: number;
  xPct: number;
  yPct: number;
}

export interface EvaluateSimulateShotInput {
  userPlayers: unknown[];
  opponentPlayers: Array<{ id: string; name?: string; number?: number; x: number; y: number; position?: string; role?: string }>;
  ballHolderId: string;
  squadFormation: string;
  opponentStrength: OpponentStrength | string;
  selectedManager: string;
  playstyle?: string;
  isFreeKick?: boolean;
  slotAnchors?: Record<string, SimulateSlotAnchorPct>;
}

export interface EvaluateSimulateShotResult {
  evaluation: ShotEvaluation;
  chancePct: number;
  expectedValue: number;
  blockers: ShotBlockerInfo[];
}

export function evaluateSimulateShot(
  input: EvaluateSimulateShotInput
): EngineResult<EvaluateSimulateShotResult> {
  const warnings: string[] = [];
  const userTeamRes = toEngineTeam(input.userPlayers, { isOpponent: false });
  const oppTeamRes = toEngineTeam(input.opponentPlayers, {
    isOpponent: true,
    opponentStrength: input.opponentStrength,
  });
  warnings.push(...userTeamRes.warnings, ...oppTeamRes.warnings);

  const shooter = userTeamRes.value.find((p) => p.player.id === input.ballHolderId) || userTeamRes.value[0];
  const gkIdx = oppTeamRes.value.findIndex((p) => p.player.position === "GK");
  const gk = gkIdx >= 0 ? oppTeamRes.value[gkIdx] : oppTeamRes.value[0];
  const defenders = oppTeamRes.value.filter((_, idx) => idx !== gkIdx);

  const formRes = mapSquadFormation(input.squadFormation);
  const styleRes = mapManagerToPlaystyle(input.selectedManager);
  const secondaryStyleRes =
    input.playstyle !== undefined ? mapTacticalStyleToPlaystyle(input.playstyle) : null;
  warnings.push(...formRes.warnings, ...styleRes.warnings);
  if (secondaryStyleRes) warnings.push(...secondaryStyleRes.warnings);
  const dynCtx = input.isFreeKick
    ? undefined
    : buildSimulateDynamicZoneContext(
        userTeamRes.value,
        oppTeamRes.value,
        shooter,
        input.slotAnchors
      );
  const shotRes = evaluateShot(shooter, gk, defenders, {
    formation: formRes.value,
    playstyle: styleRes.value,
    ...(secondaryStyleRes
      ? {
          secondaryPlaystyle: secondaryStyleRes.value,
          secondaryPlaystyleWeight: ENGINE_CONFIG.adapter.secondaryPlaystyleWeight,
        }
      : {}),
    isFreeKick: Boolean(input.isFreeKick),
    dynamicZone: dynCtx,
  });
  warnings.push(...shotRes.warnings);

  const goalX = ENGINE_CONFIG.pitch.lengthM;
  const goalY = ENGINE_CONFIG.pitch.widthM / 2;
  const shooterX = shooter?.x ?? goalX / 2;
  const shooterY = shooter?.y ?? goalY;
  const blockers: ShotBlockerInfo[] = [];

  for (let i = 0; i < oppTeamRes.value.length; i++) {
    if (i === gkIdx) continue;
    const def = oppTeamRes.value[i];
    const seg = pointToSeg(def.x, def.y, shooterX, shooterY, goalX, goalY);
    if (seg.t > 0.02 && seg.t < 0.98 && seg.dist <= 2.2) {
      const raw = input.opponentPlayers[i];
      blockers.push({
        id: def.player.id,
        name: def.player.name,
        number: typeof raw?.number === "number" ? raw.number : i + 1,
        xPct: typeof raw?.x === "number" ? raw.x : 50,
        yPct: typeof raw?.y === "number" ? raw.y : 50,
      });
    }
  }

  return {
    value: {
      evaluation: shotRes.value,
      chancePct: Math.round(shotRes.value.successProbability * 100),
      expectedValue: Number((shotRes.value.successProbability * 1.6).toFixed(4)),
      blockers,
    },
    warnings,
  };
}

export type ShotOutcome = "goal" | "saved" | "blocked" | "off_target";

export interface ResolveShotAttemptResult {
  outcome: ShotOutcome;
  evaluation: ShotEvaluation;
  chancePct: number;
  roll: number;
  blocker: ShotBlockerInfo | null;
}

export function resolveShotAttempt(
  input: EvaluateSimulateShotInput & { playSeed: number; stepIndex: number }
): EngineResult<ResolveShotAttemptResult> {
  const evalRes = evaluateSimulateShot(input);
  const rng = mulberry32(deriveStepSeed(input.playSeed, input.stepIndex + 1000));
  const eventRes = resolveEvent(evalRes.value.evaluation.successProbability, rng);
  const subRoll = rng();

  let outcome: ShotOutcome;
  let blocker: ShotBlockerInfo | null = null;

  if (eventRes.value.success) {
    outcome = "goal";
  } else if (evalRes.value.blockers.length > 0 && subRoll < 0.35) {
    outcome = "blocked";
    blocker = evalRes.value.blockers[0];
  } else if (subRoll < 0.8) {
    outcome = "saved";
  } else {
    outcome = "off_target";
  }

  return {
    value: {
      outcome,
      evaluation: evalRes.value.evaluation,
      chancePct: evalRes.value.chancePct,
      roll: eventRes.value.roll,
      blocker,
    },
    warnings: [...evalRes.warnings, ...eventRes.warnings],
  };
}

export interface TeamStripRatings {
  passing: number;
  press: number;
  finishing: number;
  defence: number;
}

export function computeTeamRatingsStrip(input: {
  userPlayers: unknown[];
  opponentPlayers: unknown[];
  opponentStrength: OpponentStrength | string;
}): EngineResult<{ own: TeamStripRatings; opp: TeamStripRatings }> {
  const userTeam = toEngineTeam(input.userPlayers, { isOpponent: false });
  const oppTeam = toEngineTeam(input.opponentPlayers, {
    isOpponent: true,
    opponentStrength: input.opponentStrength,
  });

  const ownPlayers = userTeam.value.map((p) => p.player);
  const oppPlayers = oppTeam.value.map((p) => p.player);

  const ownPass = teamRating(ownPlayers, "pass");
  const ownPress = teamRating(ownPlayers, "press");
  const ownFin = teamRating(ownPlayers, "shot");
  const ownDef = teamRating(ownPlayers, "tackle");

  const oppPass = teamRating(oppPlayers, "pass");
  const oppPress = teamRating(oppPlayers, "press");
  const oppFin = teamRating(oppPlayers, "shot");
  const oppDef = teamRating(oppPlayers, "tackle");

  return {
    value: {
      own: {
        passing: Math.round(ownPass.value * 100),
        press: Math.round(ownPress.value * 100),
        finishing: Math.round(ownFin.value * 100),
        defence: Math.round(ownDef.value * 100),
      },
      opp: {
        passing: Math.round(oppPass.value * 100),
        press: Math.round(oppPress.value * 100),
        finishing: Math.round(oppFin.value * 100),
        defence: Math.round(oppDef.value * 100),
      },
    },
    warnings: [
      ...userTeam.warnings,
      ...oppTeam.warnings,
      ...ownPass.warnings,
      ...ownPress.warnings,
      ...ownFin.warnings,
      ...ownDef.warnings,
      ...oppPass.warnings,
      ...oppPress.warnings,
      ...oppFin.warnings,
      ...oppDef.warnings,
    ],
  };
}

export interface RoleCatalogOption {
  name: string;
  hint: string; // 3-word effect hint
}

export const ROLE_CATALOG_OPTIONS: RoleCatalogOption[] = Object.entries(
  ENGINE_CONFIG.roles
).map(([name, cfg]) => {
  if (name === "None") {
    return { name: "None", hint: "Balanced baseline profile" };
  }
  const top3 = Object.entries(cfg.boosts)
    .sort((a, b) => Math.abs(b[1] ?? 0) - Math.abs(a[1] ?? 0))
    .slice(0, 3)
    .map(([k]) => ATTRIBUTE_CATALOG[k as AttributeKey]?.label ?? k);
  const hint =
    top3.length >= 3
      ? `${top3[0]}, ${top3[1]}, ${top3[2]}`
      : top3.join(", ") || "Balanced role boosts";
  return { name, hint };
});

function groupCatalogKeys(
  keys: string[],
  configs: Record<string, Partial<Record<AttributeKey, number>>>,
  groups: Array<{ label: string; match: (attr: AttributeKey) => boolean }>
): Array<{ label: string; items: string[] }> {
  const buckets = new Map<string, string[]>();
  for (const g of groups) buckets.set(g.label, []);
  const otherLabel = groups[groups.length - 1].label;

  for (const name of keys) {
    const entry = configs[name] || {};
    const topAttr = Object.entries(entry).sort(
      (a, b) => Math.abs(b[1] ?? 0) - Math.abs(a[1] ?? 0)
    )[0]?.[0] as AttributeKey | undefined;
    const matched = topAttr ? groups.find((g) => g.match(topAttr)) : undefined;
    buckets.get(matched ? matched.label : otherLabel)!.push(name);
  }
  return Array.from(buckets.entries())
    .filter(([, items]) => items.length > 0)
    .map(([label, items]) => ({ label, items }));
}

export const STRENGTH_CATALOG_GROUPS = groupCatalogKeys(
  Object.keys(ENGINE_CONFIG.strengths),
  ENGINE_CONFIG.strengths,
  [
    {
      label: "Passing & Vision",
      match: (a) => ["passing", "vision", "longPassing", "crossing", "composure"].includes(a),
    },
    {
      label: "Attacking & Dribbling",
      match: (a) => ["finishing", "longShots", "dribbling", "firstTouch", "acceleration", "pace"].includes(a),
    },
    {
      label: "Defending & Physical",
      match: (a) =>
        ["tackling", "marking", "interceptions", "pressing", "positioning", "aerial", "strength", "stamina", "workRate", "agility"].includes(a),
    },
    {
      label: "Goalkeeping",
      match: (a) => ["reflexes", "handling", "distribution"].includes(a),
    },
  ]
);

export const WEAKNESS_CATALOG_GROUPS = groupCatalogKeys(
  Object.keys(ENGINE_CONFIG.weaknesses),
  ENGINE_CONFIG.weaknesses,
  [
    {
      label: "Technical & Mental",
      match: (a) =>
        ["passing", "longPassing", "crossing", "firstTouch", "finishing", "longShots", "composure", "positioning", "marking"].includes(a),
    },
    {
      label: "Physical & Aerial",
      match: (a) => ["pace", "acceleration", "stamina", "strength", "aerial", "agility", "workRate"].includes(a),
    },
  ]
);

export const SquadPlayerFormSchema = z.object({
  name: z.string().trim().min(1, "Please enter the player's name."),
  number: z.coerce.number().int().min(1).max(99).default(16),
  position: z.string().trim().min(1).default("CM"),
  preferredFoot: z.enum(["Right", "Left", "Both"]).default("Right"),
  canAlsoPlay: z.array(z.string()).default([]),
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  significantFactor: z.string().optional(),
  explicitAttributes: z.record(z.string(), z.number().min(0).max(100)).optional(),
});

export type SquadPlayerFormValues = z.infer<typeof SquadPlayerFormSchema>;

export function validatePlayerForm(raw: unknown): {
  success: boolean;
  data?: SquadPlayerFormValues;
  error?: string;
} {
  const res = SquadPlayerFormSchema.safeParse(raw ?? {});
  if (!res.success) {
    return {
      success: false,
      error: res.error.issues[0]?.message || "Invalid player details.",
    };
  }
  return { success: true, data: res.data };
}

export interface PositionFitFeedback {
  status: "natural" | "also_plays" | "out_of_position";
  penalty: number;
  label: string;
}

export function getSlotFitFeedback(
  rawPlayer: unknown,
  slotLabel: string
): PositionFitFeedback {
  const eng = toEnginePlayer(rawPlayer).value;
  const slotNorm = normalizePosition(slotLabel).position;
  const playerNorm = normalizePosition(eng.position).position;
  if (slotNorm === playerNorm) {
    return { status: "natural", penalty: 0, label: "Natural" };
  }
  const natZone = NATURAL_ZONES[slotNorm]?.[0] ?? { col: 2, row: 2 };
  const fit = zoneFit(eng, natZone);
  if (fit.penalty === 0) {
    return { status: "also_plays", penalty: 0, label: "Can also play" };
  }
  return {
    status: "out_of_position",
    penalty: fit.penalty,
    label: `Out of position (-${fit.penalty})`,
  };
}

export interface SquadOverviewMetrics {
  teamOverall: number;
  gk: number;
  def: number;
  mid: number;
  att: number;
  formationFitPct: number;
  assignedCount: number;
}

export function computeSquadOverview(
  slots: Array<{ id: string; label: string }>,
  assignments: Record<string, unknown>
): SquadOverviewMetrics {
  const allOvrs: number[] = [];
  const gkOvrs: number[] = [];
  const defOvrs: number[] = [];
  const midOvrs: number[] = [];
  const attOvrs: number[] = [];
  const fitScores: number[] = [];

  for (const slot of slots) {
    const player = assignments[slot.id];
    if (!player) continue;
    const eng = toEnginePlayer(player).value;
    const ovr = overallRating(eng, slot.label).value;
    const fit = getSlotFitFeedback(eng, slot.label);
    const fitScore = fit.penalty === 0 ? 100 : Math.max(0, 100 - fit.penalty * 6);

    allOvrs.push(ovr);
    fitScores.push(fitScore);

    const pos = normalizePosition(slot.label).position;
    if (pos === "GK") gkOvrs.push(ovr);
    else if (["CB", "LB", "RB", "LWB", "RWB"].includes(pos)) defOvrs.push(ovr);
    else if (["DM", "CM", "AM", "LM", "RM"].includes(pos)) midOvrs.push(ovr);
    else attOvrs.push(ovr);
  }

  const mean = (arr: number[]) =>
    arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;

  return {
    teamOverall: mean(allOvrs),
    gk: mean(gkOvrs),
    def: mean(defOvrs),
    mid: mean(midOvrs),
    att: mean(attOvrs),
    formationFitPct: mean(fitScores),
    assignedCount: allOvrs.length,
  };
}
