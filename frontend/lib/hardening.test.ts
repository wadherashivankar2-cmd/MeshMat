import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  apiFetch,
  getSlowRequestSince,
  resetSlowRequestTracker,
  subscribeSlowRequest,
} from "./api";
import {
  buildWhatsAppLineupMessage,
  buildWhatsAppLineupShareUrl,
  resolveShareJoinCode,
} from "./whatsapp-share";

describe("Cold-start 3s slow-request tracker", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetSlowRequestTracker();
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://meshmat-api.onrender.com");
  });

  afterEach(() => {
    resetSlowRequestTracker();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("triggers after 3000ms for in-flight requests and dismisses immediately on response", async () => {
    let resolveFetch!: (val: Response) => void;
    const pendingFetch = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
    vi.stubGlobal("fetch", vi.fn(() => pendingFetch));

    const events: Array<number | null> = [];
    const unsub = subscribeSlowRequest((since) => events.push(since));

    const reqPromise = apiFetch<{ status: string }>("/api/auth/me", {}, 15000);

    await vi.advanceTimersByTimeAsync(2900);
    expect(getSlowRequestSince()).toBeNull();

    await vi.advanceTimersByTimeAsync(200);
    expect(getSlowRequestSince()).not.toBeNull();

    resolveFetch(
      new Response(JSON.stringify({ status: "ok" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );
    const data = await reqPromise;
    expect(data.status).toBe("ok");
    expect(getSlowRequestSince()).toBeNull();
    expect(events.length).toBeGreaterThanOrEqual(2);
    expect(events[events.length - 1]).toBeNull();
    unsub();
  });

  it("does not trigger when request finishes before 3000ms", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ status: "ok" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
    );

    const res = await apiFetch<{ status: string }>("/api/health");
    expect(res.status).toBe("ok");
    await vi.advanceTimersByTimeAsync(4000);
    expect(getSlowRequestSince()).toBeNull();
  });
});

describe("WhatsApp lineup share builder", () => {
  it("formats team name, match format, formation, GK + outfielders, and auto-join URL", () => {
    const msg = buildWhatsAppLineupMessage({
      teamName: "Eastside 5s",
      matchFormat: "5v5",
      formationName: "1-2-1 Diamond",
      teamCode: "AB34-CD56",
      starters: [
        { slotLabel: "GK", name: "Maya", number: 1, position: "GK" },
        { slotLabel: "FIXO", name: "Kiro", number: 4, position: "CB" },
        { slotLabel: "PIVO", name: "Sammy", number: 9, position: "ST" },
      ],
    });

    expect(msg).toContain("Eastside 5s");
    expect(msg).toContain("5v5");
    expect(msg).toContain("1-2-1 Diamond");
    expect(msg).toContain("GK: #1 Maya");
    expect(msg).toContain("Outfield (2): #4 Kiro (FIXO), #9 Sammy (PIVO)");
    expect(msg).toContain("https://mesh-mat.vercel.app/?join=AB34-CD56");

    const url = buildWhatsAppLineupShareUrl({
      teamName: "Eastside 5s",
      matchFormat: "5v5",
      formationName: "1-2-1 Diamond",
      teamCode: "AB34-CD56",
      starters: [],
    });
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(url.replace("https://wa.me/?text=", ""))).toContain(
      "https://mesh-mat.vercel.app/?join=AB34-CD56"
    );
  });

  it("prefers stored team_code or DEMO2026 and ignores 64-char SHA-256 code_hash", () => {
    const sha256 = "a".repeat(64);
    const resolved = resolveShareJoinCode({
      team: {
        id: "t1",
        name: "North FC",
        code_hash: sha256,
        is_demo: false,
        created_at: "2026-12-01T00:00:00Z",
      },
      teamsList: [
        {
          team: {
            id: "t1",
            name: "North FC",
            code_hash: sha256,
            is_demo: false,
            created_at: "2026-12-01T00:00:00Z",
          },
          team_code: "XY78-MN23",
          recovery_key: "",
          owner_name: "Coach",
          format: "7v7",
          updatedAt: "2026-12-01T00:00:00Z",
        },
      ],
    });
    expect(resolved).toBe("XY78-MN23");

    const demoCode = resolveShareJoinCode({
      team: {
        id: "team_demo",
        name: "MeshMat World XI",
        code_hash: sha256,
        is_demo: true,
        created_at: "2026-12-01T00:00:00Z",
      },
      teamsList: [],
    });
    expect(demoCode).toBe("DEMO2026");
  });
});
