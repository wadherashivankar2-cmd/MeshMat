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

export interface DiamondCardPose {
  translateX: number;
  translateY: number;
  translateZ: number;
  rotateY: number;
  scale: number;
  opacity: number;
  zIndex: number;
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
 * Computes symmetrical 3D diamond ring coordinates for a card at signed cyclic offset `delta`.
 * Left (-delta) and right (+delta) flanks strictly mirror translateX, translateZ, rotateY, scale, and opacity.
 */
export function computeDiamondCardPose(
  delta: number,
  total: number,
  stageWidth: number
): DiamondCardPose {
  if (total <= 1 || Math.abs(delta) < 0.0001) {
    return {
      translateX: 0,
      translateY: 0,
      translateZ: 0,
      rotateY: 0,
      scale: 1,
      opacity: 1,
      zIndex: 200,
    };
  }

  const theta = (delta / total) * Math.PI * 2;
  const absTheta = Math.abs(theta);
  const sign = delta >= 0 ? 1 : -1;
  const u = Math.min(2, absTheta / (Math.PI / 2));

  // Responsive horizontal & depth diamond radii
  const radiusX = stageWidth >= 1024 ? 590 : stageWidth >= 640 ? 420 : 230;
  const radiusZ = stageWidth >= 1024 ? 320 : stageWidth >= 640 ? 240 : 150;

  let xNorm: number;
  let zNorm: number;

  if (u <= 1) {
    const uShaped = Math.pow(u, 0.7);
    xNorm = sign * uShaped;
    zNorm = 1 - uShaped;
  } else {
    const v = u - 1;
    const vShaped = Math.pow(v, 1.25);
    xNorm = sign * (1 - vShaped);
    zNorm = -vShaped;
  }

  const depthT = (1 - zNorm) / 2; // 0 at front apex, 0.5 at flanks, 1 at rear apex
  const scale = Math.max(0.5, 1 - 0.48 * Math.pow(depthT, 0.72));
  const opacity = Math.max(0.24, 1 - 0.76 * Math.pow(depthT, 0.85));
  const translateX = Math.round(xNorm * radiusX * 10) / 10;
  const translateZ = Math.round((zNorm - 1) * radiusZ * 10) / 10;
  const translateY = Math.round(-depthT * 26 * 10) / 10;
  const rotateY = Math.round(-sign * Math.sin(absTheta * 0.5) * 24 * 10) / 10;
  const zIndex = Math.round((zNorm + 1) * 95);

  return {
    translateX,
    translateY,
    translateZ,
    rotateY,
    scale,
    opacity,
    zIndex,
  };
}
