export const ATTRIBUTE_KEYS = [
  "passing",
  "vision",
  "longPassing",
  "crossing",
  "dribbling",
  "firstTouch",
  "pace",
  "acceleration",
  "stamina",
  "strength",
  "aerial",
  "finishing",
  "longShots",
  "composure",
  "positioning",
  "tackling",
  "interceptions",
  "marking",
  "pressing",
  "reflexes",
  "handling",
  "distribution",
  "agility",
  "workRate",
  "setPieces",
] as const;

export type AttributeKey = (typeof ATTRIBUTE_KEYS)[number];
export const OPTIONAL_ATTRIBUTE_KEYS = ["offBallMovement"] as const;
export type OptionalAttributeKey = (typeof OPTIONAL_ATTRIBUTE_KEYS)[number];
export type AnyAttributeKey = AttributeKey | OptionalAttributeKey;
export type AttributeMap = Record<AttributeKey, number> &
  Partial<Record<OptionalAttributeKey, number>>;
export type PartialAttributeMap = Partial<Record<AnyAttributeKey, number>>;

export const POSITION_CODES = [
  "GK",
  "CB",
  "LB",
  "RB",
  "LWB",
  "RWB",
  "DM",
  "CM",
  "AM",
  "LM",
  "RM",
  "LW",
  "RW",
  "SS",
  "ST",
] as const;

export type PositionCode = (typeof POSITION_CODES)[number];

export const PREFERRED_FEET = ["Right", "Left", "Both"] as const;
export type PreferredFoot = (typeof PREFERRED_FEET)[number];

export const PLAYSTYLES = [
  "tiki_taka",
  "gegenpressing",
  "possession",
  "counter_attack",
  "low_block",
  "balanced_direct",
] as const;

export type Playstyle = (typeof PLAYSTYLES)[number];

export interface ZoneCoord {
  col: number; // 0..5 along x (own goal -> opponent goal)
  row: number; // 0..4 along y (left touchline -> right touchline)
}

export interface Zone extends ZoneCoord {
  id: string;
  label: string;
  xMinM: number;
  xMaxM: number;
  yMinM: number;
  yMaxM: number;
}

export interface FormationSlotSpec {
  id: string;
  position: PositionCode;
  x: number; // 0..105 metres
  y: number; // 0..68 metres
}

export interface Formation {
  id: string;
  name: string;
  slots: FormationSlotSpec[];
}

export interface EnginePlayer {
  id: string;
  name: string;
  position: string;
  canAlsoPlay: string[];
  role: string;
  strengths: string[];
  weaknesses: string[];
  preferredFoot: PreferredFoot | string;
  explicitAttributes?: Partial<Record<AnyAttributeKey, number>>;
}

export interface RoleDefinition {
  name: string;
  boosts: PartialAttributeMap;
  pressureTolerance: number; // modifier in [-0.25, +0.25] or [-15, +15]
}

export interface EngineResult<T> {
  value: T;
  warnings: string[];
}

export interface ZoneFitResult {
  penalty: number;
  distance: number;
  isNatural: boolean;
  zone: Zone;
  relevantAttributes: AnyAttributeKey[];
  warnings: string[];
}

export type PossessionPhase = "in_possession" | "out_of_possession";

export type DynamicZoneRoleGroup = "GK" | "CB" | "FB" | "MID" | "WIDE" | "FWD";

export interface DynamicZoneContext {
  ball?: { x: number; y: number } | null;
  phase?: PossessionPhase | null;
  possession?: "own" | "opponent" | PossessionPhase | null;
  ownLineHeight?: number;
  oppLineHeight?: number;
  ownPlayers?: Array<{ x: number; y: number; position?: string }>;
  oppPlayers?: Array<{ x: number; y: number; position?: string }>;
  slotAnchor?: { x: number; y: number; position?: string };
  slotAnchors?: Record<string, { x: number; y: number; position?: string }>;
  occupiedPosition?: string;
}

export interface DynamicZoneBounds {
  anchor: { x: number; y: number };
  slotAnchor: { x: number; y: number };
  radiusM: number;
  baseRadiusM: number;
  roleGroup: DynamicZoneRoleGroup;
  phase: PossessionPhase | null;
  ownLineHeight: number;
  oppLineHeight: number;
  dangerScore: number;
}

export interface DynamicFitResult {
  delta: number;
  distanceM: number;
  radiusM: number;
  anchor: { x: number; y: number };
  insideZone: boolean;
  canAlsoPlayExempt: boolean;
  relevantAttributes: AnyAttributeKey[];
  zone: Zone;
}
