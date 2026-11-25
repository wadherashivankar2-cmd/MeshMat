import { PlayerRosterItem } from "./api";

export const SAMPLE_NEUTRAL_XI: PlayerRosterItem[] = [
  { id: "ply_dax", name: "Dax", number: 1, position: "GK", status: "starter", playing: true, reportCount: 0, strengths: ["Reflexes", "Distribution"], weaknesses: ["Crosses"], leadershipRole: "none", pitchX: 10, pitchY: 50, slotId: "gk", slotLabel: "GK" },
  { id: "ply_vel", name: "Vel", number: 3, position: "LB", status: "starter", playing: true, reportCount: 0, strengths: ["Pace", "Tackling"], weaknesses: ["Aerial"], leadershipRole: "none", pitchX: 32, pitchY: 78, slotId: "lb", slotLabel: "LB" },
  { id: "ply_tano", name: "Tano", number: 4, position: "CB", status: "starter", playing: true, reportCount: 0, strengths: ["Strength", "Marking"], weaknesses: ["Agility"], leadershipRole: "captain", pitchX: 24, pitchY: 42, slotId: "rcb", slotLabel: "RCB" },
  { id: "ply_zed", name: "Zed", number: 5, position: "CB", status: "starter", playing: true, reportCount: 0, strengths: ["Interceptions", "Heading"], weaknesses: ["Passing"], leadershipRole: "vice_captain", pitchX: 24, pitchY: 58, slotId: "lcb", slotLabel: "LCB" },
  { id: "ply_rin", name: "Rin", number: 2, position: "RB", status: "starter", playing: true, reportCount: 0, strengths: ["Work Rate", "Speed"], weaknesses: ["Positioning"], leadershipRole: "none", pitchX: 32, pitchY: 22, slotId: "rb", slotLabel: "RB" },
  { id: "ply_kiro", name: "Kiro", number: 6, position: "DM", status: "starter", playing: true, reportCount: 0, strengths: ["Press Resistance", "Vision"], weaknesses: ["Tackling"], leadershipRole: "none", pitchX: 38, pitchY: 50, slotId: "cdm", slotLabel: "CDM" },
  { id: "ply_mika", name: "Mika", number: 8, position: "CM", status: "starter", playing: true, reportCount: 0, strengths: ["Passing", "Stamina"], weaknesses: ["Shooting"], leadershipRole: "none", pitchX: 52, pitchY: 42, slotId: "rcm", slotLabel: "RCM" },
  { id: "ply_oro", name: "Oro", number: 10, position: "AM", status: "starter", playing: true, reportCount: 0, strengths: ["Creativity", "Dribbling"], weaknesses: ["Physical"], leadershipRole: "none", pitchX: 54, pitchY: 60, slotId: "lcm", slotLabel: "LCM" },
  { id: "ply_lio", name: "Lio", number: 11, position: "LW", status: "starter", playing: true, reportCount: 0, strengths: ["Skill", "Cut-in"], weaknesses: ["Strength"], leadershipRole: "none", pitchX: 68, pitchY: 78, slotId: "lw", slotLabel: "LW" },
  { id: "ply_juno", name: "Juno", number: 7, position: "RW", status: "starter", playing: true, reportCount: 0, strengths: ["Crossing", "Acceleration"], weaknesses: ["Defense"], leadershipRole: "none", pitchX: 68, pitchY: 22, slotId: "rw", slotLabel: "RW" },
  { id: "ply_bex", name: "Bex", number: 9, position: "ST", status: "starter", playing: true, reportCount: 0, strengths: ["Finishing", "Movement"], weaknesses: ["Hold-up"], leadershipRole: "none", pitchX: 78, pitchY: 50, slotId: "st", slotLabel: "ST" },
];

export function getPlayerInitials(name?: string): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const AVATAR_BG_COLORS = [
  "bg-emerald-600 text-white",
  "bg-blue-600 text-white",
  "bg-purple-600 text-white",
  "bg-amber-500 text-slate-950 font-black",
  "bg-rose-600 text-white",
  "bg-teal-600 text-white",
  "bg-indigo-600 text-white",
  "bg-cyan-600 text-slate-950 font-black",
];

export function getAvatarColorClass(nameOrId?: string): string {
  if (!nameOrId) return AVATAR_BG_COLORS[0];
  let hash = 0;
  for (let i = 0; i < nameOrId.length; i++) {
    hash = nameOrId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_BG_COLORS[Math.abs(hash) % AVATAR_BG_COLORS.length];
}
