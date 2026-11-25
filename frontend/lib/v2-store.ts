export const V2_STORE_KEY = "meshmat:v2:store";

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

export interface MeshMatV2Store {
  trainingSessions?: TrainingSession[];
  simulate?: SimulateStoreData;
}

export function readV2Store(): MeshMatV2Store {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(V2_STORE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}

export function writeV2Store(patch: Partial<MeshMatV2Store>): MeshMatV2Store {
  if (typeof window === "undefined") return {};
  try {
    const current = readV2Store();
    const next: MeshMatV2Store = {
      ...current,
      ...patch,
      ...(patch.simulate
        ? {
            simulate: {
              ...(current.simulate || {}),
              ...patch.simulate,
            },
          }
        : {}),
    };
    localStorage.setItem(V2_STORE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return {};
  }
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
