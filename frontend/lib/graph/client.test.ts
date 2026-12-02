import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  buildGraphModel,
  getGraphApiBaseUrl,
  getOfflineSnapshot,
  loadGraphSnapshot,
} from "./client";

function makeJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("graph client", () => {
  const originalEnv = process.env.NEXT_PUBLIC_API_URL;

  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_API_URL;
  });

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.NEXT_PUBLIC_API_URL;
    } else {
      process.env.NEXT_PUBLIC_API_URL = originalEnv;
    }
    vi.restoreAllMocks();
  });

  it("defaults base URL to http://127.0.0.1:8000 when NEXT_PUBLIC_API_URL is unset", () => {
    expect(getGraphApiBaseUrl()).toBe("http://127.0.0.1:8000");
  });

  it("loads live graph via POST /api/auth/demo + graph GETs and never logs the token", async () => {
    const secretToken = "demo_secret_token_never_log_12345";
    const offline = getOfflineSnapshot();

    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/api/auth/demo")) {
        expect(init?.method).toBe("POST");
        return makeJsonResponse({ status: "ok", token: secretToken, is_demo: true });
      }
      const authHeader = (init?.headers as Record<string, string> | undefined)?.Authorization;
      expect(authHeader).toBe(`Bearer ${secretToken}`);

      if (url.endsWith("/api/intelligence/patterns")) {
        return makeJsonResponse(offline.patterns);
      }
      if (url.includes("/evidence")) {
        return makeJsonResponse(offline.evidence);
      }
      if (url.includes("/path")) {
        return makeJsonResponse(offline.path);
      }
      if (url.endsWith("/api/training/drills")) {
        return makeJsonResponse(offline.drills);
      }
      if (url.endsWith("/api/struggles")) {
        return makeJsonResponse(offline.struggles);
      }
      return makeJsonResponse({}, 404);
    });

    const result = await loadGraphSnapshot({ fetchImpl: fetchMock as unknown as typeof fetch });
    expect(result.mode).toBe("live");
    expect(result.snapshot.patternId).toBe("pat_buildup");
    expect(result.snapshot.path.hops?.length).toBeGreaterThan(0);

    const allLogs = [
      ...logSpy.mock.calls.flat(),
      ...warnSpy.mock.calls.flat(),
      ...errSpy.mock.calls.flat(),
    ].join(" ");
    expect(allLogs).not.toContain(secretToken);
  });

  it("falls back silently to snapshot.json on timeout", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchMock = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        })
    );

    const result = await loadGraphSnapshot({
      fetchImpl: fetchMock as unknown as typeof fetch,
      timeoutMs: 25,
    });
    expect(result.mode).toBe("snapshot");
    expect(result.snapshot.patternId).toBe("pat_buildup");
    expect(errSpy).not.toHaveBeenCalled();
  });

  it("falls back silently to snapshot.json on 401 unauthorized", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/auth/demo")) {
        return makeJsonResponse({ token: "tok_401" }, 200);
      }
      return makeJsonResponse({ detail: "Unauthorized" }, 401);
    });

    const result = await loadGraphSnapshot({ fetchImpl: fetchMock as unknown as typeof fetch });
    expect(result.mode).toBe("snapshot");
    expect(result.snapshot.source).toContain("relate_local");
    expect(errSpy).not.toHaveBeenCalled();
  });

  it("falls back silently to snapshot.json on malformed JSON", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchMock = vi.fn(async () => {
      return new Response("{not valid json", {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    const result = await loadGraphSnapshot({ fetchImpl: fetchMock as unknown as typeof fetch });
    expect(result.mode).toBe("snapshot");
    expect(result.snapshot.path.hops?.length).toBeGreaterThan(0);
    expect(errSpy).not.toHaveBeenCalled();
  });

  it("builds typed nodes and labelled edges from snapshot hops", () => {
    const model = buildGraphModel(getOfflineSnapshot());
    expect(model.nodes.length).toBeGreaterThan(10);
    expect(model.edges.length).toBeGreaterThan(10);
    expect(model.nodes.some((n) => n.type === "pattern")).toBe(true);
    expect(model.edges.some((e) => e.label === "CONTRIBUTES_TO")).toBe(true);
  });
});
