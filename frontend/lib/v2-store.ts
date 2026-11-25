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
  lastRun?: any;
  timestamp?: number;
}

export interface SquadStoreData {
  formationId: string;
  formationName: string;
  players: Player[]; // User's active 11 players
  timestamp?: number;
}

export interface MeshMatV2Store {
  version?: number;
  language?: string;
  region?: string;
  squad?: SquadStoreData;
  trainingSessions?: TrainingSession[];
  simulate?: SimulateStoreData;
}

/**
 * Reads from localStorage with schema version migration & check.
 */
export function readV2Store(): MeshMatV2Store {
  if (typeof window === "undefined") return { version: STORE_SCHEMA_VERSION };
  try {
    const raw = localStorage.getItem(V2_STORE_KEY);
    if (!raw) return { version: STORE_SCHEMA_VERSION };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return { version: STORE_SCHEMA_VERSION };
    }

    // Version check: if store version is older than STORE_SCHEMA_VERSION, migrate or normalize
    if (!parsed.version || parsed.version < STORE_SCHEMA_VERSION) {
      const migrated: MeshMatV2Store = {
        version: STORE_SCHEMA_VERSION,
        squad: parsed.squad && Array.isArray(parsed.squad.players)
          ? {
              formationId: parsed.squad.formationId || "4-3-3",
              formationName: parsed.squad.formationName || "4-3-3 Attack",
              players: parsed.squad.players.map((p: any, idx: number) => normalizePlayer(p, idx)),
            }
          : undefined,
        trainingSessions: Array.isArray(parsed.trainingSessions) ? parsed.trainingSessions : [],
        simulate: parsed.simulate || {},
      };
      localStorage.setItem(V2_STORE_KEY, JSON.stringify(migrated));
      return migrated;
    }

    // Ensure squad players (if any) are normalized
    if (parsed.squad && Array.isArray(parsed.squad.players)) {
      parsed.squad.players = parsed.squad.players.map((p: any, idx: number) => normalizePlayer(p, idx));
    }

    return parsed;
  } catch {
    return { version: STORE_SCHEMA_VERSION };
  }
}

export function writeV2Store(patch: Partial<MeshMatV2Store>): MeshMatV2Store {
  if (typeof window === "undefined") return { version: STORE_SCHEMA_VERSION };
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
    return next;
  } catch {
    return { version: STORE_SCHEMA_VERSION };
  }
}

export function getStoredSquad(): SquadStoreData | null {
  const store = readV2Store();
  if (!store.squad || !Array.isArray(store.squad.players) || store.squad.players.length === 0) {
    return null;
  }
  return store.squad;
}

export function setStoredSquad(squadData: SquadStoreData): void {
  const normalizedPlayers = squadData.players.map((p, idx) => normalizePlayer(p, idx));
  writeV2Store({
    squad: {
      ...squadData,
      players: normalizedPlayers,
      timestamp: Date.now(),
    },
  });
}

export function clearStoredSquad(): void {
  writeV2Store({
    squad: {
      formationId: "4-3-3",
      formationName: "4-3-3 Attack",
      players: [],
      timestamp: Date.now(),
    },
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

export function getStoredLanguage(): string {
  const store = readV2Store();
  return store.language || "English";
}

export function setStoredLanguage(language: string): void {
  writeV2Store({ language });
}
