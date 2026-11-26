import { z } from "zod";
import { ATTRIBUTE_KEYS, PLAYSTYLES, type AttributeKey, type Playstyle } from "./types";

export const CONFIG_VERSION = "1.0.0";

const AttributeDeltaMapSchema = z
  .object(
    Object.fromEntries(
      ATTRIBUTE_KEYS.map((k) => [k, z.number().min(-30).max(30).optional()])
    ) as Record<AttributeKey, z.ZodOptional<z.ZodNumber>>
  )
  .strict();

const RoleConfigSchema = z.object({
  boosts: AttributeDeltaMapSchema,
  pressureTolerance: z.number().min(-20).max(20),
});

const EngineConfigSchema = z.object({
  version: z.string().min(1),
  pitch: z.object({
    lengthM: z.number().positive(),
    widthM: z.number().positive(),
    gridCols: z.number().int().positive(),
    gridRows: z.number().int().positive(),
  }),
  attributes: z.object({
    min: z.number().int().min(1),
    max: z.number().int().max(99),
    inputMin: z.number().int().min(0),
    inputMax: z.number().int().max(100),
    deltaCap: z.number().positive(),
    diminishingDecay: z.number().positive().max(1),
  }),
  positionFit: z.object({
    penaltyPerZone: z.number().nonnegative(),
    penaltyCap: z.number().nonnegative(),
  }),
  roles: z.record(z.string(), RoleConfigSchema),
  strengths: z.record(z.string(), AttributeDeltaMapSchema),
  weaknesses: z.record(z.string(), AttributeDeltaMapSchema),
  playstyles: z.record(z.enum(PLAYSTYLES), AttributeDeltaMapSchema),
  managers: z.record(
    z.string(),
    z.object({
      defaultPlaystyle: z.enum(PLAYSTYLES),
    })
  ),
});

const RAW_CONFIG = {
  version: CONFIG_VERSION,
  pitch: {
    lengthM: 105,
    widthM: 68,
    gridCols: 6,
    gridRows: 5,
  },
  attributes: {
    min: 1,
    max: 99,
    inputMin: 0,
    inputMax: 100,
    deltaCap: 25,
    diminishingDecay: 0.75,
  },
  positionFit: {
    penaltyPerZone: 3,
    penaltyCap: 12,
  },
  roles: {
    None: { boosts: {}, pressureTolerance: 0 },
    Playmaker: {
      boosts: { vision: 10, passing: 9, composure: 7, longPassing: 7 },
      pressureTolerance: 6,
    },
    "Ball Winner": {
      boosts: { tackling: 10, interceptions: 9, pressing: 8, strength: 6 },
      pressureTolerance: 4,
    },
    Speedster: {
      boosts: { pace: 11, acceleration: 11, dribbling: 6, agility: 6 },
      pressureTolerance: 2,
    },
    "Aerial Threat": {
      boosts: { aerial: 12, strength: 8, positioning: 6 },
      pressureTolerance: 2,
    },
    "Shot Stopper": {
      boosts: { reflexes: 11, handling: 9, positioning: 6 },
      pressureTolerance: 5,
    },
    "Press Resistant": {
      boosts: { composure: 10, firstTouch: 9, dribbling: 7, agility: 6 },
      pressureTolerance: 10,
    },
    "Clinical Finisher": {
      boosts: { finishing: 12, composure: 8, positioning: 7 },
      pressureTolerance: 6,
    },
    "Box-to-Box Engine": {
      boosts: { stamina: 11, workRate: 10, pressing: 7, passing: 5 },
      pressureTolerance: 5,
    },
    "Deep-Lying Playmaker": {
      boosts: { longPassing: 10, vision: 9, passing: 8, composure: 7 },
      pressureTolerance: 8,
    },
    "Target Man": {
      boosts: { strength: 11, aerial: 10, firstTouch: 6, finishing: 6 },
      pressureTolerance: 4,
    },
    "Sweeper Keeper": {
      boosts: { distribution: 10, reflexes: 8, pace: 6, composure: 6 },
      pressureTolerance: 7,
    },
    Poacher: {
      boosts: { finishing: 11, positioning: 10, acceleration: 6 },
      pressureTolerance: 5,
    },
    "Inverted Winger": {
      boosts: { dribbling: 9, finishing: 8, longShots: 8, agility: 6 },
      pressureTolerance: 4,
    },
    "Inverted Fullback": {
      boosts: { passing: 8, interceptions: 8, positioning: 8, composure: 6 },
      pressureTolerance: 6,
    },
    "Ball-Playing CB": {
      boosts: { passing: 9, longPassing: 8, composure: 8, interceptions: 6 },
      pressureTolerance: 7,
    },
    "Two-Footed Maestro": {
      boosts: { passing: 9, firstTouch: 9, vision: 8, dribbling: 7 },
      pressureTolerance: 8,
    },
    "Pressing Engine": {
      boosts: { pressing: 11, stamina: 10, workRate: 10, acceleration: 6 },
      pressureTolerance: 5,
    },
    Anchor: {
      boosts: { positioning: 10, interceptions: 9, tackling: 8, composure: 6 },
      pressureTolerance: 7,
    },
  },
  strengths: {
    "1v1 Defending": { tackling: 9, marking: 8 },
    Acceleration: { acceleration: 10, agility: 6 },
    Aerial: { aerial: 10, strength: 6 },
    "Aerial Dominance": { aerial: 11, strength: 7 },
    "Aerial Duels": { aerial: 10, positioning: 6 },
    "Aerial Threat": { aerial: 10, finishing: 6 },
    Anticipation: { interceptions: 10, positioning: 8 },
    "Clean Passing": { passing: 9, firstTouch: 7 },
    "Clinical Finishing": { finishing: 11, composure: 7 },
    "Close Control": { firstTouch: 10, dribbling: 8 },
    "Commanding Box": { handling: 9, positioning: 8, aerial: 6 },
    Composure: { composure: 10, passing: 6 },
    "Counter-Pressing": { pressing: 10, interceptions: 7 },
    Crossing: { crossing: 10, vision: 6 },
    "Deep Vision": { vision: 10, longPassing: 9 },
    "Defensive Work Rate": { workRate: 9, pressing: 8, tackling: 6 },
    "Direct Dribbling": { dribbling: 10, acceleration: 7 },
    Dribbling: { dribbling: 10, agility: 6 },
    Experience: { composure: 8, positioning: 8 },
    Finishing: { finishing: 10, composure: 6 },
    "Half-Space Cuts": { dribbling: 8, positioning: 7, finishing: 7 },
    "Hold-Up Play": { strength: 10, firstTouch: 8 },
    "Near-Post Movement": { positioning: 10, finishing: 7 },
    Overlapping: { stamina: 9, pace: 8, crossing: 7 },
    Pace: { pace: 10, acceleration: 7 },
    "Passing Range": { longPassing: 10, passing: 8 },
    "Physical Dominance": { strength: 11, aerial: 7 },
    Physicality: { strength: 10, stamina: 6 },
    Positioning: { positioning: 10, interceptions: 6 },
    "Press Resistance": { composure: 10, firstTouch: 8, dribbling: 6 },
    Reflexes: { reflexes: 11, agility: 6 },
    "Relentless Work Rate": { workRate: 11, stamina: 9 },
    "Shot Stopping": { reflexes: 10, handling: 9 },
    Stamina: { stamina: 11, workRate: 6 },
    Sweeping: { pace: 8, positioning: 8, distribution: 7 },
    "Tactical Discipline": { positioning: 9, marking: 8 },
    "Tempo Control": { passing: 9, composure: 8, vision: 7 },
    "Through Balls": { vision: 10, passing: 9 },
    "Two-Footed Mastery": { passing: 8, firstTouch: 8, finishing: 7 },
    Vision: { vision: 10, passing: 7 },
    "Work Rate": { workRate: 10, stamina: 7 },
  },
  weaknesses: {
    "Aerial Duels": { aerial: -10, strength: -6 },
    Agility: { agility: -10, dribbling: -6 },
    "Burst Acceleration": { acceleration: -10, pace: -6 },
    Composure: { composure: -10, firstTouch: -6 },
    "Direct Aerial": { aerial: -10, positioning: -6 },
    Discipline: { positioning: -8, marking: -8 },
    "Explosive Speed": { acceleration: -9, pace: -8 },
    Finishing: { finishing: -10, composure: -6 },
    "First Touch": { firstTouch: -10, composure: -6 },
    "Hold-Up Play": { strength: -9, firstTouch: -7 },
    "Long-Distance Shots": { longShots: -10 },
    Pace: { pace: -10, acceleration: -7 },
    "Passing Range": { longPassing: -10, passing: -6 },
    "Physical Strength": { strength: -10, aerial: -6 },
    "Recovery Pace": { pace: -10, acceleration: -7 },
    "Sprint Speed": { pace: -10, acceleration: -7 },
    Stamina: { stamina: -10, workRate: -6 },
    "Tracking Back": { workRate: -9, marking: -8 },
    "Weak Foot": { passing: -6, finishing: -6, crossing: -6 },
  },
  playstyles: {
    tiki_taka: { passing: 6, firstTouch: 6, vision: 5 },
    gegenpressing: { pressing: 8, stamina: 6, workRate: 6 },
    possession: { passing: 5, composure: 5, positioning: 5 },
    counter_attack: { pace: 7, acceleration: 6, longPassing: 5 },
    low_block: { marking: 7, positioning: 7, tackling: 6 },
    balanced_direct: { passing: 4, positioning: 4, workRate: 4 },
  } as Record<Playstyle, Partial<Record<AttributeKey, number>>>,
  managers: {
    "Brian Clough": { defaultPlaystyle: "counter_attack" as Playstyle },
    "Pep Guardiola": { defaultPlaystyle: "tiki_taka" as Playstyle },
    "José Mourinho": { defaultPlaystyle: "low_block" as Playstyle },
    "Ralf Rangnick": { defaultPlaystyle: "gegenpressing" as Playstyle },
  },
} as const;

export const ENGINE_CONFIG = EngineConfigSchema.parse(RAW_CONFIG);

export function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
