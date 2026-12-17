import { z } from "zod";
import type { MatchFormat } from "./formats";

export const V2_STORE_KEY = "meshmat:v2:store";
export const STORE_SCHEMA_VERSION = 2;

const OLD_NEUTRAL_IDS = new Set([
  "ply_dax", "ply_vel", "ply_tano", "ply_zed", "ply_kiro",
  "ply_oro", "ply_mika", "ply_lio", "ply_juno", "ply_bex", "ply_rin",
]);

const OLD_NEUTRAL_NAMES = new Set([
  "dax", "vel", "tano", "zed", "kiro", "oro", "mika", "lio", "juno", "bex", "rin",
]);

export function isOldNeutralPlayer(p: any): boolean {
  if (!p || typeof p !== "object") return false;
  const id = typeof p.id === "string" ? p.id.trim().toLowerCase() : "";
  const playerId = typeof p.playerId === "string" ? p.playerId.trim().toLowerCase() : "";
  const name = typeof p.name === "string" ? p.name.trim().toLowerCase() : "";
  return OLD_NEUTRAL_IDS.has(id) || OLD_NEUTRAL_IDS.has(playerId) || OLD_NEUTRAL_NAMES.has(name);
}

/**
 * Standard Normalized Player Type across MeshMat
 */
export interface Player {
  id: string;
  name: string;
  number: number;
  position: string;
  x: number;
  y: number;
  // Optional tactical attributes
  status?: "starter" | "bench" | "reserve";
  playing?: boolean;
  role?: string | null;
  reportCount?: number;
  leadershipRole?: "none" | "captain" | "vice_captain";
  significantFactor?: string;
  strengths?: string[];
  weaknesses?: string[];
  preferredFoot?: "Right" | "Left" | "Both";
  canAlsoPlay?: string[];
  explicitAttributes?: Record<string, number>;
  avatarUrl?: string;
  slotId?: string | null;
  slotLabel?: string | null;
}

function normalizeExplicitAttributes(raw: unknown): Record<string, number> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const cleaned: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "number" && Number.isFinite(v)) {
      cleaned[k] = Math.max(0, Math.min(100, Math.round(v)));
    }
  }
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

/**
 * Normalizes any player record from any source (forms, Seed XI, saved storage)
 * Ensures id, name, number, position, x, y are strictly guaranteed and valid.
 */
export function normalizePlayer(raw: any, fallbackIndex = 0): Player {
  if (!raw || typeof raw !== "object") {
    const num = fallbackIndex + 1;
    return {
      id: `ply_${Date.now()}_${fallbackIndex}`,
      name: `Player ${num}`,
      number: num,
      position: "CM",
      x: 50,
      y: 50,
      status: "starter",
      playing: true,
      reportCount: 0,
      leadershipRole: "none",
    };
  }

  const id = String(raw.id || raw.playerId || `ply_${Date.now()}_${fallbackIndex}`);
  const name = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : (raw.label || `Player ${raw.number || fallbackIndex + 1}`);
  const num = typeof raw.number === "number" && !isNaN(raw.number) ? raw.number : (parseInt(raw.number, 10) || fallbackIndex + 1);
  const pos = typeof raw.position === "string" && raw.position.trim() ? raw.position.trim().toUpperCase() : (raw.slotLabel || raw.role || "CM");
  
  // Coordinates can come from x/y, pitchX/pitchY, or default to center
  const x = typeof raw.x === "number" && !isNaN(raw.x) ? raw.x : (typeof raw.pitchX === "number" ? raw.pitchX : 50);
  const y = typeof raw.y === "number" && !isNaN(raw.y) ? raw.y : (typeof raw.pitchY === "number" ? raw.pitchY : 50);

  return {
    id,
    name,
    number: num,
    position: pos,
    x,
    y,
    status: raw.status || "starter",
    playing: raw.playing !== undefined ? Boolean(raw.playing) : true,
    role: raw.role || null,
    reportCount: typeof raw.reportCount === "number" ? raw.reportCount : 0,
    leadershipRole: raw.leadershipRole || "none",
    significantFactor: raw.significantFactor || undefined,
    strengths: Array.isArray(raw.strengths) ? raw.strengths : [],
    weaknesses: Array.isArray(raw.weaknesses) ? raw.weaknesses : [],
    preferredFoot: raw.preferredFoot || "Right",
    canAlsoPlay: Array.isArray(raw.canAlsoPlay) ? raw.canAlsoPlay : [],
    explicitAttributes: normalizeExplicitAttributes(raw.explicitAttributes),
    avatarUrl: raw.avatarUrl || undefined,
    slotId: raw.slotId || null,
    slotLabel: raw.slotLabel || pos,
  };
}

export interface TrainingSession {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  focus: string;
  status: "upcoming" | "today" | "completed";
  durationMinutes?: number;
  targetGroup?: string;
  notes?: string;
  stepCues?: string[];
  attendees?: string[]; // player IDs
  totalSquad?: number;
  completedAt?: string;
  completedDate?: string;
  completedTime?: string;
}

export interface RecordedMove {
  moveIndex: number;
  fromName: string;
  toName: string;
  fromId: string;
  toId: string;
  userPlayers: any[];
  opponentPlayers: any[];
  ballPos: { x: number; y: number };
  ballHolderId: string;
  insight?: string;
}

export const OpponentStrengthSchema = z
  .enum(["Weak", "Average", "Strong", "Elite"])
  .default("Strong");

export const PlaySeedSchema = z.number().int().positive().default(42);

export type OpponentStrengthPreset = z.infer<typeof OpponentStrengthSchema>;

export interface SimulateStoreData {
  playstyle?: string;
  passRisk?: string;
  tempo?: string;
  scenarioMode?: string;
  opponentShape?: string;
  opponentStrength?: OpponentStrengthPreset;
  playSeed?: number;
  selectedScenarioId?: string;
  throwInZone?: string;
  freeKickType?: string;
  cornerType?: string;
  passTypeMode?: string;
  selectedManager?: string;
  managerDirectives?: string;
  activeManagerPlay?: any;
  recordedMoves?: RecordedMove[];
  lastRun?: any;
  timestamp?: number;
}

export interface SquadStoreData {
  format?: MatchFormat;
  formationId: string;
  formationName: string;
  captainId?: string | null;
  viceCaptainId?: string | null;
  players: Player[]; // User's active starters (5/7/9/11)
  roster?: Player[]; // Full team roster including bench/reserves
  timestamp?: number;
}

export interface LocalTeamRecord {
  team: {
    id: string;
    name: string;
    code_hash?: string;
    is_demo: boolean;
    format?: MatchFormat;
    created_at: string;
  };
  team_code: string;
  recovery_key: string;
  owner_name: string;
  format: string;
  formation?: string;
  players?: Player[];
  roster?: Player[];
  captainId?: string | null;
  viceCaptainId?: string | null;
  updatedAt?: string;
}

export interface LocalSessionRecord {
  team: {
    id: string;
    name: string;
    code_hash?: string;
    is_demo: boolean;
    format?: MatchFormat;
    created_at: string;
  };
  member: {
    id: string;
    team_id: string;
    display_name: string;
    role: "owner" | "coach" | "captain" | "vice_captain" | "player";
    created_at: string;
  };
  token: string;
}

export interface MeshMatV2Store {
  version?: number;
  language?: string;
  region?: string;
  theme?: "dark" | "light" | "vibrant";
  tacticalSensitivity?: number;
  captainId?: string | null;
  viceCaptainId?: string | null;
  activeTeamId?: string;
  matchFormat?: MatchFormat;
  activeManagerPlay?: any;
  squad?: SquadStoreData;
  trainingSessions?: TrainingSession[];
  trainingLogs?: any[];
  simulate?: SimulateStoreData;
  simulatorSettings?: any;
  customEntries?: Record<string, any>;
  teams?: LocalTeamRecord[];
  activeSession?: LocalSessionRecord | null;
}

const DEFAULT_V2_STORE: MeshMatV2Store = {
  version: STORE_SCHEMA_VERSION,
  language: "English",
  region: "England",
  theme: "dark",
  tacticalSensitivity: 75,
  captainId: null,
  viceCaptainId: null,
  activeTeamId: "team_demo",
  squad: {
    formationId: "4-3-3",
    formationName: "4-3-3 Attack",
    players: [],
  },
  trainingSessions: [],
  simulate: {
    playstyle: "possession",
    opponentShape: "4_4_2",
    selectedManager: "Brian Clough",
    recordedMoves: [],
  },
};

/**
 * Reads from localStorage with schema version migration & check.
 */
export function readV2Store(): MeshMatV2Store {
  if (typeof window === "undefined") return { ...DEFAULT_V2_STORE };
  try {
    const raw = localStorage.getItem(V2_STORE_KEY);
    if (!raw) {
      // Check legacy theme key migration
      const legacyTheme = localStorage.getItem("meshmat_theme") as "dark" | "light" | "vibrant" | null;
      if (legacyTheme && ["dark", "light", "vibrant"].includes(legacyTheme)) {
        return { ...DEFAULT_V2_STORE, theme: legacyTheme };
      }
      return { ...DEFAULT_V2_STORE };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return { ...DEFAULT_V2_STORE };
    }

    // Migrate legacy keys if present
    const legacyTheme = localStorage.getItem("meshmat_theme") as "dark" | "light" | "vibrant" | null;
    const effectiveTheme = parsed.theme || (legacyTheme && ["dark", "light", "vibrant"].includes(legacyTheme) ? legacyTheme : "dark");

    // One-time migration: remove any saved player from the old neutral list
    let neutralCleaned = false;
    if (parsed.squad) {
      if (Array.isArray(parsed.squad.players)) {
        const filtered = parsed.squad.players.filter((p: any) => !isOldNeutralPlayer(p));
        if (filtered.length !== parsed.squad.players.length) {
          parsed.squad.players = filtered;
          neutralCleaned = true;
        }
      }
      if (Array.isArray(parsed.squad.roster)) {
        const filtered = parsed.squad.roster.filter((p: any) => !isOldNeutralPlayer(p));
        if (filtered.length !== parsed.squad.roster.length) {
          parsed.squad.roster = filtered;
          neutralCleaned = true;
        }
      }
      if (typeof parsed.squad.captainId === "string" && OLD_NEUTRAL_IDS.has(parsed.squad.captainId.toLowerCase())) {
        parsed.squad.captainId = null;
        neutralCleaned = true;
      }
      if (typeof parsed.squad.viceCaptainId === "string" && OLD_NEUTRAL_IDS.has(parsed.squad.viceCaptainId.toLowerCase())) {
        parsed.squad.viceCaptainId = null;
        neutralCleaned = true;
      }
    }
    if (typeof parsed.captainId === "string" && OLD_NEUTRAL_IDS.has(parsed.captainId.toLowerCase())) {
      parsed.captainId = null;
      neutralCleaned = true;
    }
    if (typeof parsed.viceCaptainId === "string" && OLD_NEUTRAL_IDS.has(parsed.viceCaptainId.toLowerCase())) {
      parsed.viceCaptainId = null;
      neutralCleaned = true;
    }

    // Version check: if store version is older than STORE_SCHEMA_VERSION, migrate
    if (!parsed.version || parsed.version < STORE_SCHEMA_VERSION) {
      const migrated: MeshMatV2Store = {
        ...DEFAULT_V2_STORE,
        ...parsed,
        version: STORE_SCHEMA_VERSION,
        theme: effectiveTheme,
        squad: parsed.squad && Array.isArray(parsed.squad.players)
          ? {
              formationId: parsed.squad.formationId || "4-3-3",
              formationName: parsed.squad.formationName || "4-3-3 Attack",
              captainId: parsed.squad.captainId || parsed.captainId || null,
              viceCaptainId: parsed.squad.viceCaptainId || parsed.viceCaptainId || null,
              players: parsed.squad.players.map((p: any, idx: number) => normalizePlayer(p, idx)),
              roster: Array.isArray(parsed.squad.roster)
                ? parsed.squad.roster.map((p: any, idx: number) => normalizePlayer(p, idx))
                : undefined,
            }
          : undefined,
        trainingSessions: Array.isArray(parsed.trainingSessions)
          ? parsed.trainingSessions
          : Array.isArray(parsed.trainingLogs)
          ? parsed.trainingLogs
          : [],
        simulate: parsed.simulate || parsed.simulatorSettings || {},
      };
      localStorage.setItem(V2_STORE_KEY, JSON.stringify(migrated));
      return migrated;
    }

    // Ensure squad players (if any) are normalized
    if (parsed.squad && Array.isArray(parsed.squad.players)) {
      parsed.squad.players = parsed.squad.players.map((p: any, idx: number) => normalizePlayer(p, idx));
    }
    if (parsed.squad && Array.isArray(parsed.squad.roster)) {
      parsed.squad.roster = parsed.squad.roster.map((p: any, idx: number) => normalizePlayer(p, idx));
    }

    if (!parsed.theme) parsed.theme = effectiveTheme;

    if (neutralCleaned) {
      localStorage.setItem(V2_STORE_KEY, JSON.stringify(parsed));
    }

    return parsed;
  } catch {
    return { ...DEFAULT_V2_STORE };
  }
}

export function writeV2Store(patch: Partial<MeshMatV2Store>): MeshMatV2Store {
  if (typeof window === "undefined") return { ...DEFAULT_V2_STORE };
  try {
    const current = readV2Store();
    const next: MeshMatV2Store = {
      ...current,
      ...patch,
      version: STORE_SCHEMA_VERSION,
      ...(patch.simulate
        ? {
            simulate: {
              ...(current.simulate || {}),
              ...patch.simulate,
            },
          }
        : {}),
      ...(patch.squad
        ? {
            squad: {
              ...(current.squad || { formationId: "4-3-3", formationName: "4-3-3 Attack", players: [] }),
              ...patch.squad,
            },
          }
        : {}),
    };

    localStorage.setItem(V2_STORE_KEY, JSON.stringify(next));

    // Keep legacy theme key mirrored for zero-flash HTML head script
    if (patch.theme) {
      try {
        localStorage.setItem("meshmat_theme", patch.theme);
      } catch {}
    }

    return next;
  } catch {
    return { ...DEFAULT_V2_STORE };
  }
}

export function getStoredSquad(): SquadStoreData | null {
  const store = readV2Store();
  if (!store.squad || !Array.isArray(store.squad.players) || store.squad.players.length === 0) {
    return null;
  }
  return store.squad;
}

export function setStoredSquad(squadData: Partial<SquadStoreData>): void {
  const store = readV2Store();
  const current = store.squad || { formationId: "4-3-3", formationName: "4-3-3 Attack", players: [] };
  const normalizedPlayers = squadData.players
    ? squadData.players.map((p, idx) => normalizePlayer(p, idx))
    : current.players;
  const normalizedRoster = squadData.roster
    ? squadData.roster.map((p, idx) => normalizePlayer(p, idx))
    : current.roster;

  const nextSquad: SquadStoreData = {
    ...current,
    ...squadData,
    players: normalizedPlayers,
    roster: normalizedRoster,
    timestamp: Date.now(),
  };

  const activeTeamId = store.activeTeamId || store.activeSession?.team?.id;
  const nextTeams =
    activeTeamId && Array.isArray(store.teams)
      ? store.teams.map((t) =>
          t.team.id === activeTeamId
            ? {
                ...t,
                formation: nextSquad.formationId,
                players: nextSquad.players,
                roster: nextSquad.roster,
                captainId: squadData.captainId !== undefined ? squadData.captainId : t.captainId ?? store.captainId ?? null,
                viceCaptainId: squadData.viceCaptainId !== undefined ? squadData.viceCaptainId : t.viceCaptainId ?? store.viceCaptainId ?? null,
                updatedAt: new Date().toISOString(),
              }
            : t
        )
      : store.teams;

  writeV2Store({
    squad: nextSquad,
    ...(nextTeams ? { teams: nextTeams } : {}),
    ...(squadData.captainId !== undefined ? { captainId: squadData.captainId } : {}),
    ...(squadData.viceCaptainId !== undefined ? { viceCaptainId: squadData.viceCaptainId } : {}),
  });
}

export function clearStoredSquad(): void {
  writeV2Store({
    squad: {
      formationId: "4-3-3",
      formationName: "4-3-3 Attack",
      players: [],
      roster: [],
      captainId: null,
      viceCaptainId: null,
      timestamp: Date.now(),
    },
    captainId: null,
    viceCaptainId: null,
  });
}

export function getStoredArmbands(): { captainId: string | null; viceCaptainId: string | null } {
  const store = readV2Store();
  return {
    captainId: store.captainId ?? store.squad?.captainId ?? null,
    viceCaptainId: store.viceCaptainId ?? store.squad?.viceCaptainId ?? null,
  };
}

export function setStoredArmbands(captainId: string | null, viceCaptainId: string | null): void {
  writeV2Store({
    captainId,
    viceCaptainId,
    ...(readV2Store().squad
      ? {
          squad: {
            ...readV2Store().squad!,
            captainId,
            viceCaptainId,
          },
        }
      : {}),
  });
}

export function getStoredTrainingSessions(): TrainingSession[] {
  const store = readV2Store();
  return store.trainingSessions || [];
}

export function setStoredTrainingSessions(sessions: TrainingSession[]): void {
  writeV2Store({ trainingSessions: sessions });
}

export function getStoredSimulateData(): SimulateStoreData {
  const store = readV2Store();
  const sim = store.simulate || {};
  const parsedStrength = OpponentStrengthSchema.safeParse(sim.opponentStrength);
  const parsedSeed = PlaySeedSchema.safeParse(sim.playSeed);
  return {
    ...sim,
    opponentStrength: parsedStrength.success ? parsedStrength.data : "Strong",
    playSeed: parsedSeed.success ? parsedSeed.data : 42,
  };
}

export function setStoredSimulateData(sim: Partial<SimulateStoreData>): void {
  writeV2Store({ simulate: sim as SimulateStoreData });
}

export function getStoredRecordedMoves(): RecordedMove[] {
  const store = readV2Store();
  return store.simulate?.recordedMoves || [];
}

export function setStoredRecordedMoves(moves: RecordedMove[]): void {
  const current = getStoredSimulateData();
  setStoredSimulateData({ ...current, recordedMoves: moves });
}

export function getStoredLanguage(): string {
  const store = readV2Store();
  return store.language || "English";
}

export function setStoredLanguage(language: string): void {
  writeV2Store({ language });
}

export function getStoredRegion(): string {
  const store = readV2Store();
  return store.region || "England";
}

export function setStoredRegion(region: string): void {
  writeV2Store({ region });
}

export function getStoredTheme(): "dark" | "light" | "vibrant" {
  const store = readV2Store();
  return store.theme || "dark";
}

export function setStoredTheme(theme: "dark" | "light" | "vibrant"): void {
  writeV2Store({ theme });
}

export function getStoredTacticalSensitivity(): number {
  const store = readV2Store();
  return typeof store.tacticalSensitivity === "number" ? store.tacticalSensitivity : 75;
}

export function setStoredTacticalSensitivity(val: number): void {
  const clamped = Math.max(25, Math.min(100, Math.round(val)));
  writeV2Store({ tacticalSensitivity: clamped });
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Excludes 0, O, 1, I

export function generateTeamCode(): string {
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

export function generateRecoveryKey(): string {
  let key = "";
  for (let i = 0; i < 16; i++) {
    key += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return key;
}

export function getStoredTeams(): LocalTeamRecord[] {
  const store = readV2Store();
  return Array.isArray(store.teams) ? store.teams : [];
}

export function saveStoredTeam(record: LocalTeamRecord): void {
  const all = getStoredTeams();
  const existing = all.find(
    (t) =>
      t.team.id === record.team.id ||
      (record.team_code && t.team_code.toUpperCase() === record.team_code.toUpperCase())
  );
  const merged: LocalTeamRecord = {
    ...(existing || {}),
    ...record,
    updatedAt: record.updatedAt || new Date().toISOString(),
  };
  const current = all.filter(
    (t) =>
      t.team.id !== merged.team.id &&
      (!merged.team_code || t.team_code.toUpperCase() !== merged.team_code.toUpperCase())
  );
  writeV2Store({ teams: [...current, merged] });
}

export function findStoredTeamByCode(code: string): LocalTeamRecord | null {
  const target = code.trim().toUpperCase();
  if (!target) return null;
  const teams = getStoredTeams();
  return teams.find((t) => t.team_code.toUpperCase() === target) || null;
}

export function getStoredSession(): LocalSessionRecord | null {
  const store = readV2Store();
  return store.activeSession || null;
}

export function setStoredSession(session: LocalSessionRecord | null): void {
  writeV2Store({
    activeSession: session,
    ...(session?.team?.id ? { activeTeamId: session.team.id } : {}),
  });
}

export function clearStoredSession(): void {
  writeV2Store({ activeSession: null });
}

export function deleteStoredTeam(teamId: string): void {
  if (typeof window === "undefined" || !teamId) return;
  const store = readV2Store();
  const nextTeams = (store.teams || []).filter((t) => t.team.id !== teamId);
  const clearActive = store.activeSession?.team?.id === teamId || store.activeTeamId === teamId;
  writeV2Store({
    teams: nextTeams,
    ...(clearActive
      ? {
          activeSession: null,
          activeTeamId: nextTeams[0]?.team.id || "team_demo",
          squad: {
            formationId: "4-3-3",
            formationName: "4-3-3 Attack",
            players: [],
            roster: [],
            captainId: null,
            viceCaptainId: null,
            timestamp: Date.now(),
          },
          captainId: null,
          viceCaptainId: null,
        }
      : {}),
  });
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (
        k.startsWith(`meshmat:squad-roster:${teamId}`) ||
        k.startsWith(`meshmat:squad-layout:${teamId}`) ||
        k.startsWith(`meshmat:team-chat:${teamId}`) ||
        k.startsWith(`meshmat:weekly-log:${teamId}`) ||
        k.startsWith(`meshmat:logged-weaknesses:${teamId}`)
      ) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      localStorage.removeItem(k);
    }
  } catch { }
}

export function resetAllAppData(): void {
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (k.startsWith("meshmat") || k.startsWith("mm_index_")) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      localStorage.removeItem(k);
    }
  } catch { }
  try {
    sessionStorage.clear();
  } catch { }
}

export interface StoredWeaknessSummary {
  id: string;
  playerName: string;
  weaknessText: string;
  matchedDrillId: string;
  matchedDrillTitle: string;
  status: "open" | "resolved";
}

export function getUnaddressedWeaknesses(
  teamId: string,
  overrideWeaknesses?: StoredWeaknessSummary[],
  overrideSessions?: TrainingSession[]
): StoredWeaknessSummary[] {
  if (typeof window === "undefined") return [];
  try {
    let weaknesses: StoredWeaknessSummary[] = overrideWeaknesses || [];
    if (!overrideWeaknesses) {
      const rawWk = localStorage.getItem(`meshmat:logged-weaknesses:${teamId}`);
      const parsedWk = rawWk ? JSON.parse(rawWk) : [];
      weaknesses = Array.isArray(parsedWk) ? parsedWk : [];
    }
    const openWeaknesses = weaknesses.filter((w) => w && w.status === "open");
    if (openWeaknesses.length === 0) return [];

    const sessions = overrideSessions || getStoredTrainingSessions();
    const rawPlanned = localStorage.getItem("meshmat_planned_drills");
    const parsedPlanned = rawPlanned ? JSON.parse(rawPlanned) : [];
    const plannedList: Array<{ title?: string; theme?: string; struggleLink?: string }> =
      Array.isArray(parsedPlanned) ? parsedPlanned : [];

    return openWeaknesses.filter((w) => {
      const drillTitle = (w.matchedDrillTitle || "").trim().toLowerCase();
      const player = (w.playerName || "").trim().toLowerCase();
      const wkText = (w.weaknessText || "").trim().toLowerCase();

      const hasPlannedMatch = plannedList.some((d) => {
        const title = (d.title || "").toLowerCase();
        const theme = (d.theme || "").toLowerCase();
        const link = (d.struggleLink || "").toLowerCase();
        return (
          (drillTitle && (title.includes(drillTitle) || link.includes(drillTitle) || theme.includes(drillTitle))) ||
          (player && title.includes(player))
        );
      });
      if (hasPlannedMatch) return false;

      const hasSessionMatch = sessions.some((s) => {
        const title = (s.title || "").toLowerCase();
        const focus = (s.focus || "").toLowerCase();
        const notes = (s.notes || "").toLowerCase();
        const target = (s.targetGroup || "").toLowerCase();
        return (
          (drillTitle && (title.includes(drillTitle) || focus.includes(drillTitle) || notes.includes(drillTitle))) ||
          (wkText && (focus.includes(wkText) || title.includes(wkText))) ||
          (player && target.includes(player))
        );
      });
      return !hasSessionMatch;
    });
  } catch {
    return [];
  }
}
