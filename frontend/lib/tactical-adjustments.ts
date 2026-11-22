/**
 * Tactical Adjustments Data & Presets for MeshMat Interactive Pitch
 * Per BLUEPRINT.md Section 7, 8 & 10:
 * - 6 tactical adjustments with lanes, moves, what-changes chips, and player instructions.
 * - Lane styles: safe pass, through ball, switch of play.
 * - Player instructions strictly under 12 words each.
 */

export type LaneType = "safe" | "through" | "switch";

export interface TacticalLane {
  from: string; // player ID, e.g. "ply_03"
  to: string; // player ID, e.g. "ply_06"
  type: LaneType;
  order: number;
  label: string; // 3-word label, e.g. "CB to DM"
}

export interface TacticalMove {
  slot: string; // player ID, e.g. "ply_06"
  dx: number; // percentage offset in x (-50 to +50)
  dy: number; // percentage offset in y (-50 to +50)
  newRole?: string;
}

export interface WhatChangeChip {
  id: string;
  label: string;
  iconName: "move-down" | "arrow-up-right" | "users" | "shield" | "zap" | "maximize" | "layers";
}

export interface PlayerInstruction {
  role: string;
  instruction: string; // <= 12 words
  iconName: "shield" | "compass" | "zap" | "repeat" | "crosshair" | "arrow-down" | "arrow-up" | "maximize" | "users";
}

export interface TacticalAdjustmentData {
  id: string;
  title: string;
  description: string;
  formationBefore: string;
  formationAfter: string;
  lanes: TacticalLane[];
  moves: TacticalMove[];
  whatChanges: WhatChangeChip[];
  playerInstructions: Record<string, PlayerInstruction>;
}

export const TACTICAL_ADJUSTMENTS: Record<string, TacticalAdjustmentData> = {
  adj_drop_dm: {
    id: "adj_drop_dm",
    title: "Drop DM between CBs (Back-3 Build-up)",
    description: "DM drops between or beside CBs to form 3v2 build-up overload with fullbacks advancing.",
    formationBefore: "4-4-2",
    formationAfter: "3-2-4-1",
    lanes: [
      { from: "ply_03", to: "ply_06", type: "safe", order: 1, label: "CB to DM" },
      { from: "ply_06", to: "ply_02", type: "safe", order: 2, label: "DM to Inverted RB" },
      { from: "ply_02", to: "ply_07", type: "through", order: 3, label: "Release RW" },
      { from: "ply_06", to: "ply_11", type: "switch", order: 4, label: "Switch to LW" },
    ],
    moves: [
      { slot: "ply_06", dx: 0, dy: 18, newRole: "Central Sweeper" },
      { slot: "ply_02", dx: -10, dy: -12, newRole: "Inverted Half-Space" },
      { slot: "ply_05", dx: 10, dy: -14, newRole: "Advanced Wingback" },
    ],
    whatChanges: [
      { id: "c1", label: "DM drops between CBs", iconName: "move-down" },
      { id: "c2", label: "Fullbacks invert higher", iconName: "arrow-up-right" },
      { id: "c3", label: "3v2 first-phase overload", iconName: "users" },
    ],
    playerInstructions: {
      ply_01: { role: "Goalkeeper", instruction: "Offer deep reset angle for continuous circulation.", iconName: "shield" },
      ply_02: { role: "Inverted RB", instruction: "Step into midfield channel to receive second-line passes.", iconName: "arrow-up" },
      ply_03: { role: "Right CB", instruction: "Split wide to create back-three progression angles.", iconName: "maximize" },
      ply_04: { role: "Left CB", instruction: "Step wide left to stretch opposition front press.", iconName: "maximize" },
      ply_05: { role: "Left Wingback", instruction: "Push high into touchline channel to isolate winger.", iconName: "arrow-up" },
      ply_06: { role: "Deep Pivot", instruction: "Drop between CBs to form 3v2 build-up triangle.", iconName: "arrow-down" },
      ply_07: { role: "Right Winger", instruction: "Attack blind-side half-space when fullback steps inside.", iconName: "zap" },
      ply_08: { role: "Central Mid", instruction: "Occupy pocket between opposition lines to link play.", iconName: "compass" },
      ply_09: { role: "Centre Forward", instruction: "Pin centre-backs to stretch defense vertically.", iconName: "crosshair" },
      ply_10: { role: "Attacking Mid", instruction: "Make third-man runs behind aggressive pressing line.", iconName: "zap" },
      ply_11: { role: "Left Winger", instruction: "Stay wide ready for rapid diagonal switch.", iconName: "repeat" },
    },
  },

  adj_invert_fb: {
    id: "adj_invert_fb",
    title: "Invert Fullbacks to form 3-2 Rest Defense",
    description: "Fullback inverts into midfield channel creating numerical box midfield 4v3.",
    formationBefore: "4-4-2",
    formationAfter: "3-2-4-1",
    lanes: [
      { from: "ply_04", to: "ply_05", type: "safe", order: 1, label: "CB to Inverted LB" },
      { from: "ply_05", to: "ply_10", type: "through", order: 2, label: "Feed AM" },
      { from: "ply_10", to: "ply_09", type: "through", order: 3, label: "Through to ST" },
    ],
    moves: [
      { slot: "ply_05", dx: 14, dy: -14, newRole: "Inverted Pivot" },
      { slot: "ply_02", dx: -8, dy: -6, newRole: "Midfield Protector" },
    ],
    whatChanges: [
      { id: "c1", label: "LB tucks into pivot", iconName: "layers" },
      { id: "c2", label: "Box midfield 4v3", iconName: "users" },
      { id: "c3", label: "Rest defense secure", iconName: "shield" },
    ],
    playerInstructions: {
      ply_01: { role: "Goalkeeper", instruction: "Distribute into inverted channels rather than long balls.", iconName: "shield" },
      ply_02: { role: "Right Back", instruction: "Tuck inside to form central rest-defense block.", iconName: "shield" },
      ply_03: { role: "Right CB", instruction: "Cover wide right zone against counter transitions.", iconName: "compass" },
      ply_04: { role: "Left CB", instruction: "Drive forward into vacated channel to break lines.", iconName: "zap" },
      ply_05: { role: "Inverted LB", instruction: "Move inside next to DM creating box midfield.", iconName: "arrow-up" },
      ply_06: { role: "Holding DM", instruction: "Screen central passing lane and balance inverted fullbacks.", iconName: "shield" },
      ply_07: { role: "Right Winger", instruction: "Hold touchline width to stretch opposing defensive block.", iconName: "maximize" },
      ply_08: { role: "Central Mid", instruction: "Advance into right pocket to exploit 4v3 overload.", iconName: "zap" },
      ply_09: { role: "Centre Forward", instruction: "Attack front-post space when ball arrives centrally.", iconName: "crosshair" },
      ply_10: { role: "Attacking Mid", instruction: "Turn on half-turn to feed strikers immediately.", iconName: "repeat" },
      ply_11: { role: "Left Winger", instruction: "Pin opponent fullback 1v1 on touchline.", iconName: "zap" },
    },
  },

  adj_striker_drop: {
    id: "adj_striker_drop",
    title: "Striker False-9 drop to link play",
    description: "Striker drops between defensive lines creating third-man runs for wingers.",
    formationBefore: "4-4-2",
    formationAfter: "4-3-3",
    lanes: [
      { from: "ply_08", to: "ply_09", type: "safe", order: 1, label: "CM to Dropping ST" },
      { from: "ply_09", to: "ply_07", type: "through", order: 2, label: "Layoff to RW Run" },
      { from: "ply_09", to: "ply_11", type: "through", order: 3, label: "Layoff to LW Run" },
    ],
    moves: [
      { slot: "ply_09", dx: 0, dy: 16, newRole: "False 9 Playmaker" },
      { slot: "ply_07", dx: -10, dy: -12, newRole: "Inverted Inside Forward" },
      { slot: "ply_11", dx: 10, dy: -12, newRole: "Diagonal Runner" },
    ],
    whatChanges: [
      { id: "c1", label: "ST drops false 9", iconName: "move-down" },
      { id: "c2", label: "Wingers attack channel", iconName: "zap" },
      { id: "c3", label: "Central 3-man overload", iconName: "users" },
    ],
    playerInstructions: {
      ply_01: { role: "Goalkeeper", instruction: "Quick low release to midfielders on transition.", iconName: "shield" },
      ply_02: { role: "Right Back", instruction: "Support wide right to draw opposition winger.", iconName: "compass" },
      ply_03: { role: "Right CB", instruction: "Firm vertical pass into dropping striker feet.", iconName: "zap" },
      ply_04: { role: "Left CB", instruction: "Circulate ball rapidly to provoke pressing errors.", iconName: "repeat" },
      ply_05: { role: "Left Back", instruction: "Advance down flank when winger cuts inside.", iconName: "arrow-up" },
      ply_06: { role: "Holding DM", instruction: "Protect central space against sudden counter-attacks.", iconName: "shield" },
      ply_07: { role: "Inside Forward", instruction: "Sprint diagonally through vacated central pocket.", iconName: "zap" },
      ply_08: { role: "Central Mid", instruction: "Feed dropping striker and surge forward.", iconName: "arrow-up" },
      ply_09: { role: "False 9", instruction: "Drop 15 yards deep to receive and lay off.", iconName: "arrow-down" },
      ply_10: { role: "Attacking Mid", instruction: "Rotate into striker position to pull center back.", iconName: "repeat" },
      ply_11: { role: "Inside Forward", instruction: "Attack blind-side space behind opposing right-back.", iconName: "crosshair" },
    },
  },

  adj_compact_block: {
    id: "adj_compact_block",
    title: "Compact Mid-Block with Guided Pressing",
    description: "Show opposition wide into touchline traps rather than allowing central penetration.",
    formationBefore: "4-4-2",
    formationAfter: "4-4-2",
    lanes: [
      { from: "ply_07", to: "ply_02", type: "safe", order: 1, label: "RW to RB Trap" },
      { from: "ply_02", to: "ply_06", type: "safe", order: 2, label: "Intercept to DM" },
    ],
    moves: [
      { slot: "ply_07", dx: -6, dy: 10, newRole: "Pressing Winger" },
      { slot: "ply_11", dx: 6, dy: 10, newRole: "Pressing Winger" },
      { slot: "ply_10", dx: 0, dy: -8, newRole: "Second Striker" },
    ],
    whatChanges: [
      { id: "c1", label: "Force wide touchline", iconName: "maximize" },
      { id: "c2", label: "Midfield lines compress", iconName: "layers" },
      { id: "c3", label: "Trap on sideline", iconName: "shield" },
    ],
    playerInstructions: {
      ply_01: { role: "Goalkeeper", instruction: "Command penalty box and communicate line height.", iconName: "shield" },
      ply_02: { role: "Right Back", instruction: "Close down receiving winger instantly on sideline.", iconName: "zap" },
      ply_03: { role: "Right CB", instruction: "Cover back shoulder when right-back presses forward.", iconName: "compass" },
      ply_04: { role: "Left CB", instruction: "Maintain compact 12-yard gap to center-back partner.", iconName: "shield" },
      ply_05: { role: "Left Back", instruction: "Tuck in narrow unless ball moves to your flank.", iconName: "shield" },
      ply_06: { role: "Holding DM", instruction: "Snap into sideways passing lanes for interception.", iconName: "zap" },
      ply_07: { role: "Right Mid", instruction: "Angle pressing run to force pass toward sideline.", iconName: "crosshair" },
      ply_08: { role: "Central Mid", instruction: "Shift horizontally with ball to deny central pockets.", iconName: "compass" },
      ply_09: { role: "Striker", instruction: "Cut off return pass to opposing center-back.", iconName: "repeat" },
      ply_10: { role: "Second Striker", instruction: "Shadow opponent defensive midfielder tightly.", iconName: "shield" },
      ply_11: { role: "Left Mid", instruction: "Track opposing fullback run on turnover.", iconName: "shield" },
    },
  },

  adj_wide_overload: {
    id: "adj_wide_overload",
    title: "Overload to Isolate Far-Side Winger",
    description: "Overload ball-side half-space then switch rapidly to isolate 1v1 winger on weak side.",
    formationBefore: "4-4-2",
    formationAfter: "3-4-3",
    lanes: [
      { from: "ply_08", to: "ply_10", type: "safe", order: 1, label: "CM to AM Combo" },
      { from: "ply_10", to: "ply_11", type: "switch", order: 2, label: "Diagonal Switch to LW" },
    ],
    moves: [
      { slot: "ply_08", dx: 10, dy: -8, newRole: "Overload Creator" },
      { slot: "ply_10", dx: 14, dy: -8, newRole: "Pocket Link" },
      { slot: "ply_11", dx: -12, dy: -12, newRole: "Isolated Winger" },
    ],
    whatChanges: [
      { id: "c1", label: "Overload right half-space", iconName: "users" },
      { id: "c2", label: "Isolate left winger 1v1", iconName: "zap" },
      { id: "c3", label: "Quick diagonal switch", iconName: "arrow-up-right" },
    ],
    playerInstructions: {
      ply_01: { role: "Goalkeeper", instruction: "Stay alert for backpass options under pressure.", iconName: "shield" },
      ply_02: { role: "Right Back", instruction: "Join right flank triangle to attract defenders.", iconName: "arrow-up" },
      ply_03: { role: "Right CB", instruction: "Provide diagonal support angle behind right-back.", iconName: "compass" },
      ply_04: { role: "Left CB", instruction: "Shift central to cover rest-defense balance.", iconName: "shield" },
      ply_05: { role: "Left Back", instruction: "Hold half-line depth to prevent counter-attack.", iconName: "shield" },
      ply_06: { role: "Holding DM", instruction: "Switch ball with two touches maximum.", iconName: "repeat" },
      ply_07: { role: "Right Winger", instruction: "Combine short with right-back and attacking mid.", iconName: "users" },
      ply_08: { role: "Central Mid", instruction: "Draw central midfielder before playing switch pass.", iconName: "zap" },
      ply_09: { role: "Striker", instruction: "Drag center-back near post to clear far box.", iconName: "crosshair" },
      ply_10: { role: "Attacking Mid", instruction: "Execute fast one-touch diagonal release pass.", iconName: "zap" },
      ply_11: { role: "Left Winger", instruction: "Stay hugging chalk line to isolate 1v1.", iconName: "maximize" },
    },
  },

  adj_staggered_pivot: {
    id: "adj_staggered_pivot",
    title: "Staggered Double Pivot Progression",
    description: "One midfielder drops deep while the other pushes behind the opposition pressing line.",
    formationBefore: "4-4-2",
    formationAfter: "4-2-3-1",
    lanes: [
      { from: "ply_03", to: "ply_06", type: "safe", order: 1, label: "CB to Deep Pivot" },
      { from: "ply_06", to: "ply_08", type: "through", order: 2, label: "Break Line to High Pivot" },
    ],
    moves: [
      { slot: "ply_06", dx: 0, dy: 10, newRole: "Deep Build-up 6" },
      { slot: "ply_08", dx: 0, dy: -10, newRole: "Advanced Pocket 8" },
    ],
    whatChanges: [
      { id: "c1", label: "One 6 drops deep", iconName: "move-down" },
      { id: "c2", label: "High pivot breaks line", iconName: "arrow-up-right" },
      { id: "c3", label: "Vertical passing channel", iconName: "zap" },
    ],
    playerInstructions: {
      ply_01: { role: "Goalkeeper", instruction: "Clip pass into deep pivot on cue.", iconName: "shield" },
      ply_02: { role: "Right Back", instruction: "Provide lateral passing outlet along touchline.", iconName: "compass" },
      ply_03: { role: "Right CB", instruction: "Disguise body shape before playing central ball.", iconName: "zap" },
      ply_04: { role: "Left CB", instruction: "Stay connected to deep pivot passing triangle.", iconName: "repeat" },
      ply_05: { role: "Left Back", instruction: "Advance when high pivot turns forward.", iconName: "arrow-up" },
      ply_06: { role: "Deep Pivot", instruction: "Receive on half-turn and immediately look forward.", iconName: "arrow-down" },
      ply_07: { role: "Right Winger", instruction: "Run behind fullback when high pivot turns.", iconName: "zap" },
      ply_08: { role: "High Pivot", instruction: "Position in blind spot behind opposition midfield.", iconName: "arrow-up" },
      ply_09: { role: "Striker", instruction: "Pin center-back and prepare for layoff.", iconName: "crosshair" },
      ply_10: { role: "Attacking Mid", instruction: "Move opposite high pivot to balance spacing.", iconName: "compass" },
      ply_11: { role: "Left Winger", instruction: "Ready to burst into space on line-breaking pass.", iconName: "zap" },
    },
  },
};

/**
 * Fallback / default adjustment helper
 */
export function getAdjustmentData(id?: string | null): TacticalAdjustmentData {
  if (id && TACTICAL_ADJUSTMENTS[id]) {
    return TACTICAL_ADJUSTMENTS[id];
  }
  return TACTICAL_ADJUSTMENTS["adj_drop_dm"];
}
