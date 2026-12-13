export type MatchFormat = "5v5" | "7v7" | "9v9" | "11v11";

export const MATCH_FORMATS: readonly MatchFormat[] = ["5v5", "7v7", "9v9", "11v11"] as const;
export const DEFAULT_MATCH_FORMAT: MatchFormat = "11v11";

export type OffsideRule = "none" | "retreat_line" | "final_third" | "full";
export type GkOutletRule = "sweeper_pivot" | "cb_distribution" | "standard";

export interface FormatSlotDef {
  id: string;
  label: string;
  role: string;
  /** Logical landscape X (0 = own goal, 100 = opponent goal) */
  x: number;
  /** Logical landscape Y (0 = left touchline, 100 = right touchline) */
  y: number;
  /** Canonical portrait X (0 = left, 100 = right) */
  portraitX: number;
  /** Canonical portrait Y (92 = GK, 22 = Striker) */
  portraitY: number;
}

export interface FormatFormationDef {
  id: string;
  name: string;
  category: string;
  description: string;
  slots: FormatSlotDef[];
}

export interface FormatOpponentShapeDef {
  id: string;
  name: string;
  desc: string;
  backendShape: "5_4_1" | "4_4_2" | "4_3_3" | "3_5_2";
}

export interface FormatConfig {
  id: MatchFormat;
  label: string;
  subtitle: string;
  playerCount: 5 | 7 | 9 | 11;
  outfieldCount: 4 | 6 | 8 | 10;
  pitchWidthM: number;
  pitchLengthM: number;
  tokenScale: number;
  offsideRule: OffsideRule;
  offsideLabel: string;
  gkOutletRule: GkOutletRule;
  gkBackPassOutlet: boolean;
  gkOutletLabel: string;
  maxEffectiveShotM: number;
  interceptionCorridorScale: number;
  pressTurnoverDecayScale: number;
  defaultFormationId: string;
  formations: FormatFormationDef[];
}

/**
 * Converts prompt portrait coordinates (px, py) where y=92 is GK and y=22 is Striker
 * into MeshMat's logical landscape coordinate frame (x=0 own goal -> 100 opp goal, y=0 left -> 100 right).
 */
function slot(
  id: string,
  label: string,
  role: string,
  portraitX: number,
  portraitY: number
): FormatSlotDef {
  return {
    id,
    label,
    role,
    x: 100 - portraitY,
    y: portraitX,
    portraitX,
    portraitY,
  };
}

export const FORMAT_REGISTRY: Record<MatchFormat, FormatConfig> = {
  "5v5": {
    id: "5v5",
    label: "5v5",
    subtitle: "5v5",
    playerCount: 5,
    outfieldCount: 4,
    pitchWidthM: 25,
    pitchLengthM: 40,
    tokenScale: 1.55,
    offsideRule: "none",
    offsideLabel: "No offside",
    gkOutletRule: "sweeper_pivot",
    gkBackPassOutlet: true,
    gkOutletLabel: "GK sweeper-pivot outlet enabled",
    maxEffectiveShotM: 16,
    interceptionCorridorScale: 1.45,
    pressTurnoverDecayScale: 1.85,
    defaultFormationId: "1-2-1",
    formations: [
      {
        id: "1-2-1",
        name: "1-2-1 Diamond",
        category: "5v5 Formations",
        description: "Balanced futsal diamond with Fixo anchor, wide Alas, and target Pivo.",
        slots: [
          slot("gk", "GK", "Sweeper Keeper", 50, 92),
          slot("fixo", "FIXO", "Anchor (Fixo)", 50, 74),
          slot("ala_l", "ALA_L", "Left Wing (Ala)", 20, 52),
          slot("ala_r", "ALA_R", "Right Wing (Ala)", 80, 52),
          slot("pivo", "PIVO", "Target Pivot (Pivo)", 50, 26),
        ],
      },
      {
        id: "2-2",
        name: "2-2 Box",
        category: "5v5 Formations",
        description: "Symmetric 2-2 box for rotation triangles and quick wall passes.",
        slots: [
          slot("gk", "GK", "Sweeper Keeper", 50, 92),
          slot("ld", "LD", "Left Defender", 30, 72),
          slot("rd", "RD", "Right Defender", 70, 72),
          slot("lf", "LF", "Left Forward", 30, 32),
          slot("rf", "RF", "Right Forward", 70, 32),
        ],
      },
      {
        id: "3-1",
        name: "3-1 Low Block",
        category: "5v5 Formations",
        description: "Compact back-three shield feeding a lone high Pivo outlet.",
        slots: [
          slot("gk", "GK", "Sweeper Keeper", 50, 92),
          slot("ld", "LD", "Left Defender", 22, 74),
          slot("cd", "CD", "Central Defender", 50, 76),
          slot("rd", "RD", "Right Defender", 78, 74),
          slot("pivo", "PIVO", "Target Pivot (Pivo)", 50, 28),
        ],
      },
    ],
  },
  "7v7": {
    id: "7v7",
    label: "7v7",
    subtitle: "7v7",
    playerCount: 7,
    outfieldCount: 6,
    pitchWidthM: 40,
    pitchLengthM: 60,
    tokenScale: 1.3,
    offsideRule: "retreat_line",
    offsideLabel: "No offside / retreat line active",
    gkOutletRule: "cb_distribution",
    gkBackPassOutlet: true,
    gkOutletLabel: "GK CB distribution",
    maxEffectiveShotM: 22,
    interceptionCorridorScale: 1.25,
    pressTurnoverDecayScale: 1.4,
    defaultFormationId: "2-3-1",
    formations: [
      {
        id: "2-3-1",
        name: "2-3-1 Standard",
        category: "7v7 Formations",
        description: "Twin CBs supporting a three-player midfield line and lone striker.",
        slots: [
          slot("gk", "GK", "Goalkeeper", 50, 92),
          slot("lcb", "LCB", "Left Centre Back", 32, 76),
          slot("rcb", "RCB", "Right Centre Back", 68, 76),
          slot("lm", "LM", "Left Midfielder", 18, 52),
          slot("cm", "CM", "Central Midfielder", 50, 54),
          slot("rm", "RM", "Right Midfielder", 82, 52),
          slot("st", "ST", "Striker", 50, 24),
        ],
      },
      {
        id: "3-2-1",
        name: "3-2-1 Compact",
        category: "7v7 Formations",
        description: "Three-defender base shielding twin central midfielders.",
        slots: [
          slot("gk", "GK", "Goalkeeper", 50, 92),
          slot("lcb", "LCB", "Left Centre Back", 22, 76),
          slot("cb", "CB", "Centre Back", 50, 78),
          slot("rcb", "RCB", "Right Centre Back", 78, 76),
          slot("lcm", "LCM", "Left Central Midfielder", 36, 50),
          slot("rcm", "RCM", "Right Central Midfielder", 64, 50),
          slot("st", "ST", "Striker", 50, 24),
        ],
      },
      {
        id: "2-1-2-1",
        name: "2-1-2-1 Diamond",
        category: "7v7 Formations",
        description: "Holding CDM feeding twin half-space AMs behind a central striker.",
        slots: [
          slot("gk", "GK", "Goalkeeper", 50, 92),
          slot("lcb", "LCB", "Left Centre Back", 32, 78),
          slot("rcb", "RCB", "Right Centre Back", 68, 78),
          slot("cdm", "CDM", "Defensive Midfielder", 50, 62),
          slot("lam", "LAM", "Left Attacking Midfielder", 26, 42),
          slot("ram", "RAM", "Right Attacking Midfielder", 74, 42),
          slot("st", "ST", "Striker", 50, 22),
        ],
      },
    ],
  },
  "9v9": {
    id: "9v9",
    label: "9v9",
    subtitle: "9v9",
    playerCount: 9,
    outfieldCount: 8,
    pitchWidthM: 55,
    pitchLengthM: 75,
    tokenScale: 1.15,
    offsideRule: "final_third",
    offsideLabel: "Offside active in final third",
    gkOutletRule: "standard",
    gkBackPassOutlet: false,
    gkOutletLabel: "Standard GK distribution",
    maxEffectiveShotM: 26,
    interceptionCorridorScale: 1.12,
    pressTurnoverDecayScale: 1.18,
    defaultFormationId: "3-2-3",
    formations: [
      {
        id: "3-2-3",
        name: "3-2-3 (4-3-3 Hybrid)",
        category: "9v9 Formations",
        description: "Back-three build-up with double pivot and front-three width.",
        slots: [
          slot("gk", "GK", "Goalkeeper", 50, 92),
          slot("lcb", "LCB", "Left Centre Back", 24, 78),
          slot("cb", "CB", "Centre Back", 50, 80),
          slot("rcb", "RCB", "Right Centre Back", 76, 78),
          slot("lcm", "LCM", "Left Central Midfielder", 36, 56),
          slot("rcm", "RCM", "Right Central Midfielder", 64, 56),
          slot("lw", "LW", "Left Winger", 18, 30),
          slot("st", "ST", "Striker", 50, 22),
          slot("rw", "RW", "Right Winger", 82, 30),
        ],
      },
      {
        id: "3-3-2",
        name: "3-3-2 Control",
        category: "9v9 Formations",
        description: "Three-man midfield control supporting a twin striker partnership.",
        slots: [
          slot("gk", "GK", "Goalkeeper", 50, 92),
          slot("lcb", "LCB", "Left Centre Back", 24, 78),
          slot("cb", "CB", "Centre Back", 50, 80),
          slot("rcb", "RCB", "Right Centre Back", 76, 78),
          slot("lm", "LM", "Left Midfielder", 20, 54),
          slot("cm", "CM", "Central Midfielder", 50, 56),
          slot("rm", "RM", "Right Midfielder", 80, 54),
          slot("ls", "LS", "Left Striker", 38, 25),
          slot("rs", "RS", "Right Striker", 62, 25),
        ],
      },
      {
        id: "2-4-2",
        name: "2-4-2 High Press",
        category: "9v9 Formations",
        description: "Aggressive midfield four pressing high behind dual strikers.",
        slots: [
          slot("gk", "GK", "Goalkeeper", 50, 92),
          slot("lcb", "LCB", "Left Centre Back", 34, 76),
          slot("rcb", "RCB", "Right Centre Back", 66, 76),
          slot("lm", "LM", "Left Midfielder", 16, 52),
          slot("lcm", "LCM", "Left Central Midfielder", 40, 56),
          slot("rcm", "RCM", "Right Central Midfielder", 60, 56),
          slot("rm", "RM", "Right Midfielder", 84, 52),
          slot("ls", "LS", "Left Striker", 38, 24),
          slot("rs", "RS", "Right Striker", 62, 24),
        ],
      },
    ],
  },
  "11v11": {
    id: "11v11",
    label: "11v11",
    subtitle: "11v11",
    playerCount: 11,
    outfieldCount: 10,
    pitchWidthM: 68,
    pitchLengthM: 105,
    tokenScale: 1.0,
    offsideRule: "full",
    offsideLabel: "Full offside",
    gkOutletRule: "standard",
    gkBackPassOutlet: false,
    gkOutletLabel: "Standard GK distribution",
    maxEffectiveShotM: 30,
    interceptionCorridorScale: 1.0,
    pressTurnoverDecayScale: 1.0,
    defaultFormationId: "4-3-3",
    formations: [
      {
        id: "4-3-3",
        name: "4-3-3 Flat",
        category: "4 at the back",
        description: "High-pressing wide attack with 3 flat central midfielders.",
        slots: [
          slot("gk", "GK", "Goalkeeper", 50, 88),
          slot("lb", "LB", "Left Back", 16, 72),
          slot("lcb", "CB", "Left Centre Back", 38, 72),
          slot("rcb", "CB", "Right Centre Back", 62, 72),
          slot("rb", "RB", "Right Back", 84, 72),
          slot("lcm", "CM", "Left Central Midfielder", 26, 48),
          slot("cm", "CM", "Central Midfielder", 50, 48),
          slot("rcm", "CM", "Right Central Midfielder", 74, 48),
          slot("lw", "LW", "Left Winger", 18, 22),
          slot("st", "ST", "Striker", 50, 16),
          slot("rw", "RW", "Right Winger", 82, 22),
        ],
      },
      {
        id: "4-2-3-1",
        name: "4-2-3-1 Balanced",
        category: "4 at the back",
        description: "Double pivot stability with an attacking trio behind a lone target man.",
        slots: [
          slot("gk", "GK", "Goalkeeper", 50, 88),
          slot("lb", "LB", "Left Back", 16, 72),
          slot("lcb", "CB", "Left Centre Back", 38, 72),
          slot("rcb", "CB", "Right Centre Back", 62, 72),
          slot("rb", "RB", "Right Back", 84, 72),
          slot("ldm", "DM", "Left Defensive Midfielder", 36, 56),
          slot("rdm", "DM", "Right Defensive Midfielder", 64, 56),
          slot("lam", "LAM", "Left Attacking Midfielder", 22, 36),
          slot("cam", "CAM", "Central Attacking Midfielder", 50, 34),
          slot("ram", "RAM", "Right Attacking Midfielder", 78, 36),
          slot("st", "ST", "Striker", 50, 16),
        ],
      },
      {
        id: "3-5-2",
        name: "3-5-2 Wing-Backs",
        category: "3 at the back",
        description: "Three center backs with dynamic wing-backs and twin strikers.",
        slots: [
          slot("gk", "GK", "Goalkeeper", 50, 88),
          slot("lcb", "CB", "Left Centre Back", 26, 72),
          slot("cb", "CB", "Sweeper CB", 50, 74),
          slot("rcb", "CB", "Right Centre Back", 74, 72),
          slot("lwb", "LWB", "Left Wing-Back", 12, 46),
          slot("lcm", "CM", "Left Central Midfielder", 34, 48),
          slot("dm", "DM", "Deep Anchor", 50, 56),
          slot("rcm", "CM", "Right Central Midfielder", 66, 48),
          slot("rwb", "RWB", "Right Wing-Back", 88, 46),
          slot("lst", "ST", "Left Striker", 38, 18),
          slot("rst", "ST", "Right Striker", 62, 18),
        ],
      },
    ],
  },
};

export function normalizeMatchFormat(raw?: string | null): MatchFormat {
  const val = (raw || "").trim().toLowerCase();
  if (val === "5v5") return "5v5";
  if (val === "7v7") return "7v7";
  if (val === "9v9") return "9v9";
  return "11v11";
}

export function getFormatConfig(format?: string | null): FormatConfig {
  return FORMAT_REGISTRY[normalizeMatchFormat(format)];
}

export function getFormatFormations(format?: string | null): FormatFormationDef[] {
  return getFormatConfig(format).formations;
}

export function getFormatFormationById(
  format?: string | null,
  formationId?: string | null
): FormatFormationDef {
  const cfg = getFormatConfig(format);
  if (formationId) {
    const found = cfg.formations.find(
      (f) => f.id === formationId || f.name.toLowerCase() === formationId.toLowerCase()
    );
    if (found) return found;
  }
  return cfg.formations[0];
}

export function inferFormatFromPlayerCount(count: number): MatchFormat {
  if (count <= 5) return "5v5";
  if (count <= 7) return "7v7";
  if (count <= 9) return "9v9";
  return "11v11";
}

export const FORMAT_OPPONENT_SHAPES: Record<MatchFormat, FormatOpponentShapeDef[]> = {
  "5v5": [
    {
      id: "5v5_1_2_1",
      name: "1-2-1 Diamond Press",
      desc: "Futsal diamond press trapping wide Ala outlets",
      backendShape: "4_3_3",
    },
    {
      id: "5v5_2_2",
      name: "2-2 High Press",
      desc: "Aggressive front pair closing the Fixo and GK pivot",
      backendShape: "4_4_2",
    },
    {
      id: "5v5_3_1",
      name: "3-1 Low Block",
      desc: "Compact 3-back shield protecting the shooting lane",
      backendShape: "5_4_1",
    },
  ],
  "7v7": [
    {
      id: "7v7_2_3_1",
      name: "2-3-1 Balanced",
      desc: "Two CBs shielding a three-man midfield wave",
      backendShape: "4_4_2",
    },
    {
      id: "7v7_3_2_1",
      name: "3-2-1 Mid Block",
      desc: "Three-back compactness compressing central pockets",
      backendShape: "5_4_1",
    },
    {
      id: "7v7_2_1_2_1",
      name: "2-1-2-1 Diamond",
      desc: "Holding screen with half-space pressers",
      backendShape: "4_3_3",
    },
  ],
  "9v9": [
    {
      id: "9v9_3_2_3",
      name: "3-2-3 High Press",
      desc: "Front three pressing high with double-pivot cover",
      backendShape: "4_3_3",
    },
    {
      id: "9v9_3_3_2",
      name: "3-3-2 Mid Block",
      desc: "Three-line midfield control blocking central lanes",
      backendShape: "4_4_2",
    },
    {
      id: "9v9_2_4_2",
      name: "2-4-2 Compact",
      desc: "Four-player midfield bank behind dual strikers",
      backendShape: "3_5_2",
    },
  ],
  "11v11": [
    {
      id: "5_4_1",
      name: "5-4-1 Low Block",
      desc: "Dense defensive 5-man line & deep box shield",
      backendShape: "5_4_1",
    },
    {
      id: "4_4_2",
      name: "4-4-2 Mid-Block",
      desc: "Two rigid 4-player banks with central congestion",
      backendShape: "4_4_2",
    },
    {
      id: "4_3_3",
      name: "4-3-3 High Press",
      desc: "Aggressive front-three cutoff & midfield squeeze",
      backendShape: "4_3_3",
    },
    {
      id: "3_5_2",
      name: "3-5-2 Compact",
      desc: "Wing-back overloads with congested midfield trio",
      backendShape: "3_5_2",
    },
  ],
};

export function getFormatOpponentShapes(format?: string | null): FormatOpponentShapeDef[] {
  return FORMAT_OPPONENT_SHAPES[normalizeMatchFormat(format)];
}

export function getDefaultOpponentShapeId(format?: string | null): string {
  const fmt = normalizeMatchFormat(format);
  if (fmt === "11v11") return "4_4_2";
  return FORMAT_OPPONENT_SHAPES[fmt][0].id;
}
