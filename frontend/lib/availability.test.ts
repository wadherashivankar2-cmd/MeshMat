import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "./api";

describe("Matchday squad availability API client", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://meshmat-api.onrender.com");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("calls GET /api/teams/{teamId}/availability and PUT /api/teams/{teamId}/availability/{playerId}", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: "ok",
            teamId: "team_5v5",
            availability: {
              ply_1: { playerId: "ply_1", status: "playing", updatedAt: "2026-12-14T00:00:00Z" },
            },
            records: [
              { playerId: "ply_1", status: "playing", updatedAt: "2026-12-14T00:00:00Z" },
            ],
            counts: { playing: 1, sub: 0, out: 0 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: "ok",
            teamId: "team_5v5",
            record: { playerId: "ply_1", status: "sub", updatedAt: "2026-12-14T00:01:00Z" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    vi.stubGlobal("fetch", fetchMock);

    const fetched = await api.getTeamAvailability("team_5v5");
    expect(fetched.availability.ply_1.status).toBe("playing");
    expect(fetchMock.mock.calls[0][0]).toContain("/api/teams/team_5v5/availability");

    const updated = await api.setPlayerAvailability("team_5v5", "ply_1", "sub");
    expect(updated.record.status).toBe("sub");
    expect(fetchMock.mock.calls[1][0]).toContain("/api/teams/team_5v5/availability/ply_1");
    expect(fetchMock.mock.calls[1][1]?.method).toBe("PUT");
  });
});
