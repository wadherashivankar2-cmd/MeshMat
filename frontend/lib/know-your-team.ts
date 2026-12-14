import type { AvailabilityStatus, PlayerRosterItem } from "@/lib/api";
import type { FormationSlot } from "@/lib/formations";
import {
  getFormatConfig,
  getFormatFormationById,
  normalizeMatchFormat,
  type MatchFormat,
} from "@/lib/formats";
import { getFormatSeedSquad } from "@/lib/simulate/format-engine";
import { deriveAttributes, overallRating, toEnginePlayer } from "@/lib/engine";

export interface CoreAttributeItem {
  key: "pace" | "shooting" | "passing" | "dribbling" | "defending" | "physicality";
  label: string;
  value: number;
}

export interface KnowYourTeamEntry {
  slot: FormationSlot;
  displaySlotLabel: string;
  player: PlayerRosterItem;
  overall: number;
  coreAttributes: CoreAttributeItem[];
  secondaryPositions: string[];
  readiness: "Playing" | "Sub" | "Out";
  roleSummary: string;
}

export type KnowYourTeamCardData = KnowYourTeamEntry;

export interface CascadingCardPose {
  /** 0 = front active hero card, 1..N = cards fanned behind in sequence */
  offset: number;
  translateX: number;
  translateY: number;
  rotateZ: number;
  scale: number;
  opacity: number;
  zIndex: number;
  isVisible: boolean;
}

export interface PositionalCardTheme {
  surface: string;
  ringBorder: string;
  badgeBg: string;
  divider: string;
  accentGlow: string;
}

const DEFAULT_SECONDARY_MAP: Record<string, string[]> = {
  GK: [],
  CB: ["RB", "DM"],
  LB: ["LWB", "LM"],
  RB: ["RWB", "RM"],
  LWB: ["LB", "LM"],
  RWB: ["RB", "RM"],
  DM: ["CM", "CB"],
  CDM: ["CM", "CB"],
  CM: ["DM", "AM"],
  AM: ["CM", "LW", "RW"],
  CAM: ["CM", "LW", "RW"],
  LM: ["LW", "LB"],
  RM: ["RW", "RB"],
  LW: ["LM", "RW", "ST"],
  RW: ["RM", "LW", "ST"],
  ST: ["LW", "RW", "AM"],
  CF: ["LW", "RW", "AM"],
};

export function getDisplaySlotLabel(slot: Pick<FormationSlot, "id" | "label">): string {
  const rawLabel = (slot.label || "").trim().toUpperCase();
  const idLower = (slot.id || "").trim().toLowerCase();

  if (rawLabel === "CB") {
    if (idLower === "rcb") return "RCB";
    if (idLower === "lcb") return "LCB";
  }
  if (rawLabel === "CM") {
    if (idLower === "rcm") return "RCM";
    if (idLower === "lcm") return "LCM";
  }
  if (rawLabel === "DM") {
    if (idLower === "rdm") return "RDM";
    if (idLower === "ldm") return "LDM";
  }
  if (rawLabel === "CAM" || rawLabel === "AM") {
    if (idLower === "ram") return "RAM";
    if (idLower === "lam") return "LAM";
  }
  if (rawLabel === "ST") {
    if (idLower === "rst") return "RST";
    if (idLower === "lst") return "LST";
  }
  if (rawLabel === "ALA_R") return "ALA R";
  if (rawLabel === "ALA_L") return "ALA L";

  return rawLabel || idLower.toUpperCase();
}

function isGoalkeeperSlot(slot: Pick<FormationSlot, "id" | "label" | "x">): boolean {
  const labelUpper = (slot.label || "").trim().toUpperCase();
  const idLower = (slot.id || "").trim().toLowerCase();
  return labelUpper === "GK" || idLower === "gk" || slot.x < 17;
}

/**
 * Orders pitch slots tactically back-to-front (own goal x=0 -> opponent goal x=100)
 * and right-to-left within each tactical line (right touchline y=100 -> left touchline y=0).
 */
export function sortSlotsTactically<T extends Pick<FormationSlot, "id" | "label" | "x" | "y">>(
  slots: readonly T[]
): T[] {
  if (slots.length <= 1) return [...slots];

  const gkSlots: T[] = [];
  const outfieldSlots: T[] = [];

  for (const s of slots) {
    if (isGoalkeeperSlot(s)) {
      gkSlots.push(s);
    } else {
      outfieldSlots.push(s);
    }
  }

  gkSlots.sort((a, b) => a.x - b.x || b.y - a.y || a.id.localeCompare(b.id));
  outfieldSlots.sort((a, b) => a.x - b.x || b.y - a.y || a.id.localeCompare(b.id));

  const bands: T[][] = [];
  let bandStartX = 0;

  for (const slot of outfieldSlots) {
    if (bands.length === 0) {
      bands.push([slot]);
      bandStartX = slot.x;
      continue;
    }

    const diff = slot.x - bandStartX;
    const sameForwardBand = bandStartX >= 70 && diff <= 8;
    if (diff <= 7 || sameForwardBand) {
      bands[bands.length - 1].push(slot);
    } else {
      bands.push([slot]);
      bandStartX = slot.x;
    }
  }

  for (const band of bands) {
    band.sort((a, b) => b.y - a.y || a.x - b.x || a.id.localeCompare(b.id));
  }

  return [...gkSlots, ...bands.flat()];
}

function getSlotGroup(label: string): "gk" | "def" | "mid" | "fwd" {
  const p = label.toUpperCase();
  if (p.includes("GK")) return "gk";
  if (
    ["CB", "LCB", "RCB", "LB", "RB", "WB", "LWB", "RWB", "FIXO", "LD", "RD", "CD"].some((k) =>
      p.includes(k)
    )
  ) {
    return "def";
  }
  if (
    ["DM", "LDM", "RDM", "CDM", "CM", "LCM", "RCM", "AM", "CAM", "LAM", "RAM", "LM", "RM", "ALA"].some(
      (k) => p.includes(k)
    )
  ) {
    return "mid";
  }
  return "fwd";
}

function clampStat(val: number): number {
  return Math.max(40, Math.min(99, Math.round(val)));
}

export function computeCoreAttributes(player: PlayerRosterItem): CoreAttributeItem[] {
  const eng = toEnginePlayer(player).value;
  const attrs = deriveAttributes(eng).value.attributes;
  const isGk = eng.position === "GK";

  const pace = clampStat((attrs.pace + attrs.acceleration) / 2);
  const shooting = clampStat(
    isGk ? attrs.distribution * 0.65 + attrs.longShots * 0.35 : (attrs.finishing + attrs.longShots) / 2
  );
  const passing = clampStat(
    isGk
      ? (attrs.distribution + attrs.passing + attrs.longPassing) / 3
      : (attrs.passing + attrs.longPassing + attrs.vision + attrs.crossing) / 4
  );
  const dribbling = clampStat(
    isGk
      ? (attrs.reflexes + attrs.handling + attrs.agility) / 3
      : (attrs.dribbling + attrs.firstTouch + attrs.agility + attrs.composure) / 4
  );
  const defending = clampStat(
    isGk
      ? (attrs.reflexes + attrs.handling + attrs.positioning) / 3
      : (attrs.tackling + attrs.interceptions + attrs.marking + attrs.positioning) / 4
  );
  const physicality = clampStat(
    (attrs.stamina + attrs.strength + attrs.aerial + attrs.workRate) / 4
  );

  return [
    { key: "pace", label: "Pace", value: pace },
    { key: "shooting", label: "Shooting", value: shooting },
    { key: "passing", label: "Passing", value: passing },
    { key: "dribbling", label: "Dribbling", value: dribbling },
    { key: "defending", label: "Defending", value: defending },
    { key: "physicality", label: "Physicality", value: physicality },
  ];
}

function resolveReadiness(
  player: PlayerRosterItem,
  availabilityMap?: Record<string, AvailabilityStatus>
): "Playing" | "Sub" | "Out" {
  const explicit = availabilityMap?.[player.id];
  if (explicit === "playing") return "Playing";
  if (explicit === "sub") return "Sub";
  if (explicit === "out") return "Out";
  if (player.status === "reserve" || player.playing === false) return "Out";
  if (player.status === "bench") return "Sub";
  return "Playing";
}

function resolveSecondaryPositions(player: PlayerRosterItem): string[] {
  if (Array.isArray(player.canAlsoPlay) && player.canAlsoPlay.length > 0) {
    return player.canAlsoPlay.filter(Boolean).map((p) => p.toUpperCase());
  }
  const posUpper = (player.position || "").toUpperCase();
  return DEFAULT_SECONDARY_MAP[posUpper] ?? [];
}

export function buildKnowYourTeamLineup(params: {
  placedSlots: FormationSlot[];
  pitchAssignments: Record<string, PlayerRosterItem>;
  matchFormat: MatchFormat | string;
  availabilityMap?: Record<string, AvailabilityStatus>;
}): KnowYourTeamEntry[] {
  const fmt = normalizeMatchFormat(params.matchFormat);
  const cfg = getFormatConfig(fmt);
  const defaultForm = getFormatFormationById(fmt, cfg.defaultFormationId);

  const activeSlots: FormationSlot[] =
    params.placedSlots.length > 0
      ? params.placedSlots
      : defaultForm.slots.map((s) => ({
          id: s.id,
          label: s.label,
          role: s.role,
          x: s.x,
          y: s.y,
        }));

  const orderedSlots = sortSlotsTactically(activeSlots).slice(0, cfg.playerCount);
  const seedPack = getFormatSeedSquad(fmt);
  const seedPool = [...seedPack.starters, ...seedPack.bench];

  const usedIds = new Set<string>();
  for (const s of orderedSlots) {
    const assigned = params.pitchAssignments[s.id];
    if (assigned?.id) usedIds.add(assigned.id);
  }

  const pickSeedFallback = (slot: FormationSlot, fallbackIdx: number): PlayerRosterItem => {
    const displayLabel = getDisplaySlotLabel(slot);
    const slotUpper = slot.label.toUpperCase();
    const slotGroup = getSlotGroup(displayLabel);

    const exact = seedPool.find(
      (p) =>
        !usedIds.has(p.id) &&
        (p.slotId === slot.id ||
          p.position.toUpperCase() === slotUpper ||
          p.position.toUpperCase() === displayLabel)
    );
    if (exact) {
      usedIds.add(exact.id);
      return exact;
    }

    const groupMatch = seedPool.find(
      (p) => !usedIds.has(p.id) && getSlotGroup(p.position) === slotGroup
    );
    if (groupMatch) {
      usedIds.add(groupMatch.id);
      return groupMatch;
    }

    const anyUnused = seedPool.find((p) => !usedIds.has(p.id));
    if (anyUnused) {
      usedIds.add(anyUnused.id);
      return anyUnused;
    }

    return {
      id: `seed_fallback_${slot.id}`,
      name: `${displayLabel} Starter`,
      number: fallbackIdx + 1,
      position: slotUpper,
      status: "starter",
      playing: true,
      reportCount: 0,
      preferredFoot: "Right",
      canAlsoPlay: [],
      slotId: slot.id,
      slotLabel: slot.label,
    };
  };

  return orderedSlots.map((slot, idx) => {
    const assigned = params.pitchAssignments[slot.id];
    const player = assigned ?? pickSeedFallback(slot, idx);
    const displaySlotLabel = getDisplaySlotLabel(slot);
    const engPlayer = toEnginePlayer(player).value;
    const ovr = overallRating(engPlayer, slot.label || player.position).value;
    const roleSummary = player.significantFactor
      ? `${player.significantFactor} (${slot.role || displaySlotLabel})`
      : slot.role || displaySlotLabel;

    return {
      slot,
      displaySlotLabel,
      player,
      overall: ovr,
      coreAttributes: computeCoreAttributes(player),
      secondaryPositions: resolveSecondaryPositions(player),
      readiness: resolveReadiness(player, params.availabilityMap),
      roleSummary,
    };
  });
}

/**
 * High-contrast (>= 4.5:1 with #FFFFFF text) positional card palettes
 * for the cascading stacked player deck.
 */
export function getPositionalCardTheme(position: string): PositionalCardTheme {
  const pos = position.toUpperCase();
  if (pos === "GK") {
    return {
      surface: "linear-gradient(160deg, #b45309 0%, #92400e 100%)",
      ringBorder: "rgba(254, 243, 199, 0.85)",
      badgeBg: "rgba(69, 26, 3, 0.55)",
      divider: "rgba(254, 243, 199, 0.35)",
      accentGlow: "rgba(245, 158, 11, 0.34)",
    };
  }
  if (["RB", "RWB", "RCB", "CB", "LCB", "LB", "LWB", "FIXO", "RD", "LD", "CD"].includes(pos)) {
    return {
      surface: "linear-gradient(160deg, #0369a1 0%, #075985 100%)",
      ringBorder: "rgba(224, 242, 254, 0.85)",
      badgeBg: "rgba(8, 47, 73, 0.55)",
      divider: "rgba(224, 242, 254, 0.35)",
      accentGlow: "rgba(14, 165, 233, 0.34)",
    };
  }
  if (["RW", "RF", "CF", "ST", "LF", "LW", "RST", "LST", "RS", "LS", "PIVO"].includes(pos)) {
    return {
      surface: "linear-gradient(160deg, #be123c 0%, #9f1239 100%)",
      ringBorder: "rgba(255, 228, 230, 0.85)",
      badgeBg: "rgba(76, 5, 25, 0.55)",
      divider: "rgba(255, 228, 230, 0.35)",
      accentGlow: "rgba(244, 63, 94, 0.34)",
    };
  }
  // Midfielders (CDM, CM, CAM, RM, LM, etc.)
  return {
    surface: "linear-gradient(160deg, #047857 0%, #065f46 100%)",
    ringBorder: "rgba(209, 250, 229, 0.85)",
    badgeBg: "rgba(2, 44, 34, 0.55)",
    divider: "rgba(209, 250, 229, 0.35)",
    accentGlow: "rgba(16, 185, 129, 0.34)",
  };
}

/**
 * Symmetrical diamond-arc cascading stack pose: active card sits front-and-center
 * while upcoming cards fan upward behind it so each trailing portrait peeks cleanly.
 */
export function computeDiamondCardPose(
  index: number,
  activeIndex: number,
  total: number
): CascadingCardPose {
  if (total <= 0) {
    return {
      offset: 0,
      translateX: 0,
      translateY: 0,
      rotateZ: 0,
      scale: 1,
      opacity: 1,
      zIndex: 40,
      isVisible: true,
    };
  }

  const forwardOffset = (index - activeIndex + total) % total;
  const maxVisible = Math.min(total - 1, 6);

  if (forwardOffset === 0) {
    return {
      offset: 0,
      translateX: 0,
      translateY: 26,
      rotateZ: 0,
      scale: 1,
      opacity: 1,
      zIndex: 40,
      isVisible: true,
    };
  }

  if (forwardOffset > maxVisible) {
    return {
      offset: forwardOffset,
      translateX: -56,
      translateY: -135,
      rotateZ: -12,
      scale: 0.72,
      opacity: 0,
      zIndex: 1,
      isVisible: false,
    };
  }

  const step = forwardOffset;
  const arcX = -Math.sin((step / (maxVisible + 1)) * Math.PI) * 34;
  const translateY = 26 - step * 24;
  const rotateZ = -step * 2.4;
  const scale = Math.max(0.76, 1 - step * 0.042);
  const opacity = Math.max(0.45, 1 - step * 0.09);

  return {
    offset: forwardOffset,
    translateX: Math.round(arcX * 10) / 10,
    translateY,
    rotateZ: Math.round(rotateZ * 10) / 10,
    scale: Math.round(scale * 1000) / 1000,
    opacity: Math.round(opacity * 100) / 100,
    zIndex: 40 - step,
    isVisible: true,
  };
}

export interface TacticalLineUnit {
  id: string;
  title: string;
  shortLabel: string;
  entries: KnowYourTeamEntry[];
}

/**
 * Groups a back-to-front ordered lineup (GK -> Defenders -> Midfielders -> Attackers)
 * by clustering outfielders along slot.x (depth 0..100):
 * - 4 units for 4-3-3, 4-4-2, 5-2-3, 3-5-2, etc. (GK, Defenders, Midfielders, Attackers)
 * - 5 units for 4-2-3-1, 4-2-2-2, 4-3-1-2, 3-4-2-1, etc. (GK, Defenders, Defensive Midfield, Attacking Midfield, Attackers)
 */
export function groupLineupIntoTacticalLines(
  entries: KnowYourTeamEntry[]
): TacticalLineUnit[] {
  if (entries.length === 0) return [];

  const gkEntries = entries.filter(
    (e) => e.displaySlotLabel.toUpperCase() === "GK"
  );
  const outfieldEntries = entries.filter(
    (e) => e.displaySlotLabel.toUpperCase() !== "GK"
  );

  const depthTolerance = 8.5;
  const rawBands: KnowYourTeamEntry[][] = [];

  for (const entry of outfieldEntries) {
    const depth = entry.slot.x;
    const currentBand = rawBands[rawBands.length - 1];
    if (!currentBand) {
      rawBands.push([entry]);
      continue;
    }
    const anchorDepth = currentBand[0].slot.x;
    if (Math.abs(depth - anchorDepth) <= depthTolerance) {
      currentBand.push(entry);
    } else {
      rawBands.push([entry]);
    }
  }

  const units: TacticalLineUnit[] = [];
  if (gkEntries.length > 0) {
    units.push({
      id: "line-gk",
      title: "Goalkeeper",
      shortLabel: `GK (${gkEntries.length})`,
      entries: gkEntries,
    });
  }

  const bandCount = rawBands.length;
  rawBands.forEach((band, idx) => {
    let title = "Midfielders";
    let shortPrefix = "MID";

    if (bandCount === 1) {
      title = "Outfield Unit";
      shortPrefix = "XI";
    } else if (idx === 0) {
      title = "Defenders";
      shortPrefix = "DEF";
    } else if (idx === bandCount - 1) {
      title = band.length === 1 ? "Striker" : "Attackers";
      shortPrefix = "ATT";
    } else if (bandCount === 4) {
      if (idx === 1) {
        title = "Defensive Midfield";
        shortPrefix = "DM";
      } else {
        title = "Attacking Midfield";
        shortPrefix = "AM";
      }
    } else if (bandCount >= 5) {
      title =
        idx === 1
          ? "Defensive Midfield"
          : idx === bandCount - 2
            ? "Attacking Midfield"
            : "Central Midfield";
      shortPrefix = idx === 1 ? "DM" : idx === bandCount - 2 ? "AM" : "CM";
    }

    units.push({
      id: `line-${idx}-${shortPrefix.toLowerCase()}`,
      title,
      shortLabel: `${shortPrefix} (${band.length})`,
      entries: band,
    });
  });

  return units;
}

export interface CardProximityGlow {
  /** Local X inside the card bounding box (px) */
  localX: number;
  /** Local Y inside the card bounding box (px) */
  localY: number;
  /** Proximity intensity in [0, 1] */
  intensity: number;
}

/**
 * Computes local cursor coordinates and proximity glow intensity (0..1)
 * relative to a player card's bounding rectangle.
 */
export function computeCardProximityGlow(
  pointerX: number,
  pointerY: number,
  rect: { left: number; top: number; width: number; height: number },
  thresholdPx = 240
): CardProximityGlow {
  const right = rect.left + rect.width;
  const bottom = rect.top + rect.height;
  const clampedX = Math.max(rect.left, Math.min(pointerX, right));
  const clampedY = Math.max(rect.top, Math.min(pointerY, bottom));
  const edgeDistance = Math.hypot(pointerX - clampedX, pointerY - clampedY);
  const intensity =
    edgeDistance >= thresholdPx
      ? 0
      : Math.round((1 - edgeDistance / thresholdPx) * 1000) / 1000;

  return {
    localX: Math.round((pointerX - rect.left) * 10) / 10,
    localY: Math.round((pointerY - rect.top) * 10) / 10,
    intensity,
  };
}
