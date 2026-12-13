import snapshotJson from "./snapshot.json";
import type { GraphNodeType } from "./strings";
import type { MatchFormat } from "@/lib/formats";

export interface GraphHop {
  player_id: string;
  player_name: string;
  player_position: string;
  report_id: string;
  situation: string;
  report_created_at: string;
  symptom_id: string;
  symptom_name: string;
  symptom_category: string;
  pattern_id: string;
  pattern_name: string;
  pattern_description: string;
  adjustment_id: string;
  adjustment_title: string;
  adjustment_description: string;
  formation_before?: string;
  formation_after?: string;
  principle_id: string;
  principle_title: string;
  principle_description: string;
  drill_id: string;
  drill_title: string;
  drill_setup?: string;
  drill_duration?: number;
  drill_formats?: string[];
}

export interface EvidenceReport {
  id?: string;
  reportId?: string;
  playerName?: string;
  player_name?: string;
  playerPosition?: string;
  player_position?: string;
  situation?: string;
  rawText?: string;
  raw_text?: string;
  symptoms?: string[];
  createdAt?: string;
  created_at?: string;
}

export interface GraphSnapshot {
  generatedAt: string;
  source: string;
  patternId: string;
  patterns: {
    status?: string;
    patterns?: Array<{ id?: string; patternId?: string; pattern_id?: string; name?: string; pattern_name?: string; description?: string; pattern_description?: string }>;
    candidatePatterns?: Array<{ id?: string; patternId?: string; pattern_id?: string; name?: string; pattern_name?: string; description?: string; pattern_description?: string }>;
    totalDetected?: number;
    cypherQuery?: string | null;
  };
  evidence: {
    status?: string;
    patternId?: string;
    patternName?: string;
    distinctPlayers?: number;
    evidenceStrength?: string;
    symptoms?: Array<{ id?: string; name?: string } | string>;
    reports?: EvidenceReport[];
    cypherQuery?: string | null;
  };
  path: {
    status?: string;
    patternId?: string;
    hops?: GraphHop[];
    nodesCount?: number;
    edgesCount?: number;
    cypherQuery?: string | null;
  };
  drills: {
    drills?: Array<{ id?: string; title?: string; duration?: number; durationMinutes?: number; formats?: string[] }>;
    total?: number;
  };
  struggles: {
    reports?: EvidenceReport[];
    count?: number;
  };
}

export interface GraphLoadResult {
  mode: "live" | "snapshot";
  snapshot: GraphSnapshot;
}

export interface GraphNode {
  key: string;
  id: string;
  type: GraphNodeType;
  label: string;
  subtitle?: string;
  description?: string;
  formats?: string[];
  column: number;
}

export interface GraphEdge {
  key: string;
  fromKey: string;
  toKey: string;
  label: string;
}

export interface GraphViewModel {
  nodes: GraphNode[];
  edges: GraphEdge[];
  nodesByKey: Record<string, GraphNode>;
}

export interface LoadGraphOptions {
  fetchImpl?: typeof fetch;
  baseUrl?: string;
  timeoutMs?: number;
}

const DEFAULT_API_BASE = "http://127.0.0.1:8000";
const DEFAULT_TIMEOUT_MS = 3000;

export function getGraphApiBaseUrl(override?: string): string {
  const raw =
    override ??
    process.env.NEXT_PUBLIC_API_URLS?.split(",")[0] ??
    process.env.NEXT_PUBLIC_API_BASE_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    DEFAULT_API_BASE;
  const trimmed = raw.trim();
  return (trimmed || DEFAULT_API_BASE).replace(/\/+$/, "");
}

async function fetchJsonWithTimeout<T>(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      ...init,
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export function getOfflineSnapshot(): GraphSnapshot {
  return snapshotJson as unknown as GraphSnapshot;
}

/**
 * Loads the Relate graph from the live backend (POST /api/auth/demo + graph GETs)
 * with a 3-second timeout. Token is kept strictly in local memory and never logged
 * or persisted. On any failure, silently falls back to snapshot.json.
 */
export async function loadGraphSnapshot(
  options: LoadGraphOptions = {}
): Promise<GraphLoadResult> {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  if (typeof fetchImpl !== "function") {
    return { mode: "snapshot", snapshot: getOfflineSnapshot() };
  }

  const baseUrl = getGraphApiBaseUrl(options.baseUrl);
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  try {
    const authRes = await fetchJsonWithTimeout<{ token?: string }>(
      fetchImpl,
      `${baseUrl}/api/auth/demo`,
      { method: "POST" },
      timeoutMs
    );

    // Token lives only in this local variable (in-memory, never persisted or logged).
    const inMemoryToken = typeof authRes?.token === "string" ? authRes.token : "";
    if (!inMemoryToken) {
      return { mode: "snapshot", snapshot: getOfflineSnapshot() };
    }

    const authHeaders = { Authorization: `Bearer ${inMemoryToken}` };

    const patterns = await fetchJsonWithTimeout<GraphSnapshot["patterns"]>(
      fetchImpl,
      `${baseUrl}/api/intelligence/patterns`,
      { method: "GET", headers: authHeaders },
      timeoutMs
    );

    const list = patterns?.patterns?.length
      ? patterns.patterns
      : patterns?.candidatePatterns ?? [];
    const first = list[0];
    const patternId = first?.id || first?.patternId || first?.pattern_id || "";
    if (!patternId) {
      return { mode: "snapshot", snapshot: getOfflineSnapshot() };
    }

    const [evidence, path, drills, struggles] = await Promise.all([
      fetchJsonWithTimeout<GraphSnapshot["evidence"]>(
        fetchImpl,
        `${baseUrl}/api/intelligence/patterns/${encodeURIComponent(patternId)}/evidence`,
        { method: "GET", headers: authHeaders },
        timeoutMs
      ),
      fetchJsonWithTimeout<GraphSnapshot["path"]>(
        fetchImpl,
        `${baseUrl}/api/intelligence/patterns/${encodeURIComponent(patternId)}/path`,
        { method: "GET", headers: authHeaders },
        timeoutMs
      ),
      fetchJsonWithTimeout<GraphSnapshot["drills"]>(
        fetchImpl,
        `${baseUrl}/api/training/drills`,
        { method: "GET", headers: authHeaders },
        timeoutMs
      ),
      fetchJsonWithTimeout<GraphSnapshot["struggles"]>(
        fetchImpl,
        `${baseUrl}/api/struggles`,
        { method: "GET", headers: authHeaders },
        timeoutMs
      ),
    ]);

    if (!path || !Array.isArray(path.hops) || path.hops.length === 0) {
      return { mode: "snapshot", snapshot: getOfflineSnapshot() };
    }

    return {
      mode: "live",
      snapshot: {
        generatedAt: new Date().toISOString(),
        source: "relate_local",
        patternId,
        patterns,
        evidence,
        path,
        drills,
        struggles,
      },
    };
  } catch {
    return { mode: "snapshot", snapshot: getOfflineSnapshot() };
  }
}

export function filterGraphSnapshotByFormat(
  snapshot: GraphSnapshot,
  format: MatchFormat | "all"
): GraphSnapshot {
  if (format === "all") return snapshot;
  const hops = (snapshot.path?.hops ?? []).filter((h) => {
    const fmts = Array.isArray(h.drill_formats) && h.drill_formats.length > 0 ? h.drill_formats : ["11v11"];
    return fmts.includes(format);
  });
  const drillsList = (snapshot.drills?.drills ?? []).filter((d) => {
    const fmts = Array.isArray(d.formats) && d.formats.length > 0 ? d.formats : ["11v11"];
    return fmts.includes(format);
  });
  return {
    ...snapshot,
    path: {
      ...snapshot.path,
      hops,
    },
    drills: {
      ...snapshot.drills,
      drills: drillsList,
      total: drillsList.length,
    },
  };
}

export function buildGraphModel(snapshot: GraphSnapshot): GraphViewModel {
  const nodesByKey: Record<string, GraphNode> = {};
  const edgesByKey: Record<string, GraphEdge> = {};

  const addNode = (node: GraphNode) => {
    if (!nodesByKey[node.key]) {
      nodesByKey[node.key] = node;
    }
  };

  const addEdge = (fromKey: string, label: string, toKey: string) => {
    const key = `${fromKey}--${label}-->${toKey}`;
    if (!edgesByKey[key]) {
      edgesByKey[key] = { key, fromKey, toKey, label };
    }
  };

  const hops = snapshot.path?.hops ?? [];
  for (const h of hops) {
    const pKey = `player:${h.player_id}`;
    const rKey = `report:${h.report_id}`;
    const sKey = `symptom:${h.symptom_id}`;
    const patKey = `pattern:${h.pattern_id}`;
    const aKey = `adjustment:${h.adjustment_id}`;
    const priKey = `principle:${h.principle_id}`;
    const dKey = `drill:${h.drill_id}`;

    addNode({
      key: pKey,
      id: h.player_id,
      type: "player",
      label: h.player_name,
      subtitle: h.player_position,
      column: 0,
    });
    addNode({
      key: rKey,
      id: h.report_id,
      type: "report",
      label: h.situation,
      subtitle: h.report_id,
      column: 1,
    });
    addNode({
      key: sKey,
      id: h.symptom_id,
      type: "symptom",
      label: h.symptom_name,
      subtitle: h.symptom_category,
      column: 2,
    });
    addNode({
      key: patKey,
      id: h.pattern_id,
      type: "pattern",
      label: h.pattern_name,
      description: h.pattern_description,
      column: 3,
    });
    addNode({
      key: aKey,
      id: h.adjustment_id,
      type: "adjustment",
      label: h.adjustment_title,
      description: h.adjustment_description,
      subtitle:
        h.formation_before && h.formation_after
          ? `${h.formation_before} → ${h.formation_after}`
          : undefined,
      column: 4,
    });
    addNode({
      key: priKey,
      id: h.principle_id,
      type: "principle",
      label: h.principle_title,
      description: h.principle_description,
      column: 5,
    });
    addNode({
      key: dKey,
      id: h.drill_id,
      type: "drill",
      label: h.drill_title,
      description: h.drill_setup,
      subtitle: h.drill_duration ? `${h.drill_duration} min` : undefined,
      formats: h.drill_formats ?? ["11v11"],
      column: 6,
    });

    addEdge(pKey, "REPORTED", rKey);
    addEdge(rKey, "EXHIBITS", sKey);
    addEdge(sKey, "CONTRIBUTES_TO", patKey);
    addEdge(patKey, "ADDRESSED_BY", aKey);
    addEdge(aKey, "GUIDED_BY", priKey);
    addEdge(priKey, "TRAINED_BY", dKey);
  }

  return {
    nodes: Object.values(nodesByKey),
    edges: Object.values(edgesByKey),
    nodesByKey,
  };
}
