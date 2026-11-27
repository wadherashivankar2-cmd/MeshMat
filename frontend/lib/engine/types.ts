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
export type AttributeMap = Record<AttributeKey, number>;
export type PartialAttributeMap = Partial<Record<AttributeKey, number>>;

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
  explicitAttributes?: Partial<Record<AttributeKey, number>>;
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
  relevantAttributes: AttributeKey[];
  warnings: string[];
}
