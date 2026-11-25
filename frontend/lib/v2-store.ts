export const V2_STORE_KEY = "meshmat:v2:store";
export const STORE_SCHEMA_VERSION = 2;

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
  avatarUrl?: string;
  slotId?: string | null;
  slotLabel?: string | null;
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

export interface SimulateStoreData {
  playstyle?: string;
  passRisk?: string;
  tempo?: string;
  scenarioMode?: string;
  opponentShape?: string;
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
  formationId: string;
  formationName: string;
  captainId?: string | null;
  viceCaptainId?: string | null;
  players: Player[]; // User's active 11 players
  roster?: Player[]; // Full team roster including bench/reserves
  timestamp?: number;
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
  activeManagerPlay?: any;
  squad?: SquadStoreData;
  trainingSessions?: TrainingSession[];
  trainingLogs?: any[];
  simulate?: SimulateStoreData;
  simulatorSettings?: any;
  customEntries?: Record<string, any>;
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
  const current = readV2Store().squad || { formationId: "4-3-3", formationName: "4-3-3 Attack", players: [] };
  const normalizedPlayers = squadData.players
    ? squadData.players.map((p, idx) => normalizePlayer(p, idx))
    : current.players;
  const normalizedRoster = squadData.roster
    ? squadData.roster.map((p, idx) => normalizePlayer(p, idx))
    : current.roster;

  writeV2Store({
    squad: {
      ...current,
      ...squadData,
      players: normalizedPlayers,
      roster: normalizedRoster,
      timestamp: Date.now(),
    },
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
  return store.simulate || {};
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
