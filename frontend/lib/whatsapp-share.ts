import type { TeamInfo } from "./api";
import { normalizeMatchFormat, type MatchFormat } from "./formats";
import { getStoredSquad, getStoredTeams, type LocalTeamRecord } from "./v2-store";

export interface WhatsAppLineupStarter {
  slotLabel: string;
  name: string;
  number?: number;
  position?: string;
}

export interface WhatsAppLineupParams {
  teamName: string;
  matchFormat?: string | MatchFormat;
  formationName?: string;
  starters?: WhatsAppLineupStarter[];
  teamCode?: string;
}

const APP_BASE_URL = "https://mesh-mat.vercel.app";

export function resolveShareJoinCode(options: {
  explicitCode?: string | null;
  team?: TeamInfo | null;
  teamsList?: LocalTeamRecord[];
}): string {
  const direct = options.explicitCode?.trim().toUpperCase();
  if (direct && direct.length <= 16) return direct;

  const team = options.team;
  if (team) {
    const list = options.teamsList ?? getStoredTeams();
    const matched = list.find((rec) => rec.team.id === team.id);
    const storedCode = matched?.team_code?.trim().toUpperCase();
    if (storedCode && storedCode.length <= 16) return storedCode;

    if (team.is_demo) return "DEMO2026";

    const rawHash = team.code_hash?.trim().toUpperCase();
    if (rawHash && rawHash.length <= 16) return rawHash;
  }

  return "";
}

export function extractStartersFromStoredSquad(): {
  format?: MatchFormat;
  formationName?: string;
  starters: WhatsAppLineupStarter[];
} {
  const stored = getStoredSquad();
  if (!stored) return { starters: [] };
  const starters: WhatsAppLineupStarter[] = (stored.players || [])
    .filter((p) => Boolean(p?.name?.trim()))
    .map((p) => ({
      slotLabel: (p.slotLabel || p.position || "POS").toUpperCase(),
      name: p.name.trim(),
      number: p.number,
      position: p.position,
    }));
  return {
    format: stored.format ? normalizeMatchFormat(stored.format) : undefined,
    formationName: stored.formationName || stored.formationId,
    starters,
  };
}

export function buildWhatsAppLineupMessage(params: WhatsAppLineupParams): string {
  const teamName = params.teamName.trim() || "MeshMat Squad";
  const format = normalizeMatchFormat(params.matchFormat);
  const formation = (params.formationName || "4-3-3").trim();
  const starters = (params.starters || []).filter((s) => Boolean(s.name?.trim()));

  const gkList = starters.filter(
    (s) => s.slotLabel.toUpperCase() === "GK" || s.position?.toUpperCase() === "GK"
  );
  const outfieldList = starters.filter(
    (s) => s.slotLabel.toUpperCase() !== "GK" && s.position?.toUpperCase() !== "GK"
  );

  const fmtPlayer = (p: WhatsAppLineupStarter, includePos: boolean) => {
    const numPrefix = typeof p.number === "number" && p.number > 0 ? `#${p.number} ` : "";
    return includePos ? `${numPrefix}${p.name} (${p.slotLabel})` : `${numPrefix}${p.name}`;
  };

  const lines: string[] = [`⚽ *${teamName}* (${format} • ${formation})`];

  if (starters.length > 0) {
    const gkText = gkList.length > 0 ? gkList.map((g) => fmtPlayer(g, false)).join(", ") : "Unassigned";
    const outfieldText =
      outfieldList.length > 0 ? outfieldList.map((o) => fmtPlayer(o, true)).join(", ") : "None yet";
    lines.push(`GK: ${gkText}`);
    lines.push(`Outfield (${outfieldList.length}): ${outfieldText}`);
  } else {
    lines.push("Lineup: Ready to set on pitch");
  }

  const normalizedCode = params.teamCode?.trim().toUpperCase();
  const joinUrl = normalizedCode
    ? `${APP_BASE_URL}/?join=${encodeURIComponent(normalizedCode)}`
    : APP_BASE_URL;
  lines.push(`Join squad: ${joinUrl}`);

  return lines.join("\n");
}

export function buildWhatsAppLineupShareUrl(params: WhatsAppLineupParams): string {
  const text = buildWhatsAppLineupMessage(params);
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
