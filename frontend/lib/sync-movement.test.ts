import { describe, expect, it } from "vitest";
import { SAMPLE_NEUTRAL_XI } from "./neutral-squad";
import { getOpponent11 } from "./opponent-shapes";
import { computeSynchronizedStep } from "./sync-movement";
import { ENGINE_CONFIG, toPitchMetres } from "./engine";

const L = ENGINE_CONFIG.pitch.lengthM; // 105
const W = ENGINE_CONFIG.pitch.widthM;  // 68

function buildDemoTeams() {
  const users = SAMPLE_NEUTRAL_XI.map((p, idx) => ({
    id: p.id,
    name: p.name,
    number: p.number,
    position: p.position,
    x: p.pitchX ?? 50,
    y: p.pitchY ?? 50,
    isBallHolder: idx === 5 || p.id === "ply_06",
    strengths: p.strengths,
    weaknesses: p.weaknesses,
    canAlsoPlay: p.canAlsoPlay,
  }));
  const opps = getOpponent11("4_4_2");
  const userAnchors = users.map((p) => ({ id: p.id, x: p.x, y: p.y }));
  const oppAnchors = opps.map((o) => ({ id: o.id, x: o.x, y: o.y }));
  return { users, opps, userAnchors, oppAnchors };
}

function measureTeamMetrics(
  players: Array<{ id: string; x: number; y: number; position?: string; role?: string }>,
  anchors: Array<{ id: string; x: number; y: number }>
) {
  const pts = players.map((p) => toPitchMetres(p.x, p.y));
  let minPairM = Infinity;
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
      if (d < minPairM) minPairM = d;
    }
  }
  const ys = pts.map((p) => p.y);
  const widthM = Math.max(...ys) - Math.min(...ys);
  const outXs = players
    .filter((p) => (p.position || p.role) !== "GK")
    .map((p) => toPitchMetres(p.x, p.y).x);
  const outfieldDepthM = Math.max(...outXs) - Math.min(...outXs);

  let maxAnchorDistM = 0;
  for (let i = 0; i < players.length; i++) {
    const pM = pts[i];
    const aRaw = anchors.find((a) => a.id === players[i].id) || anchors[i];
    const aM = toPitchMetres(aRaw.x, aRaw.y);
    const d = Math.hypot(pM.x - aM.x, pM.y - aM.y);
    if (d > maxAnchorDistM) maxAnchorDistM = d;
  }

  return { minPairM, widthM, outfieldDepthM, maxAnchorDistM };
}

describe("D13b Realistic Synchronized Movement", () => {
  const sequence: Array<[string, string, "pass" | "through_ball"]> = [
    ["ply_06", "ply_10", "pass"],
    ["ply_10", "ply_05", "pass"],
    ["ply_05", "ply_11", "pass"],
    ["ply_11", "ply_08", "pass"],
    ["ply_08", "ply_09", "through_ball"],
  ];

  it("maintains >= 4 m teammate spacing, >= 40 m width, 25..50 m outfield depth, pitch bounds, and <= 20 m anchor leash after 1, 3 and 5 passes", () => {
    const { users: initUsers, opps: initOpps, userAnchors, oppAnchors } = buildDemoTeams();
    let users: any[] = initUsers;
    let opps: any[] = initOpps;

    for (let i = 0; i < sequence.length; i++) {
      const prevUsers = users;
      const prevOpps = opps;
      const [fromId, toId, passMode] = sequence[i];
      const out = computeSynchronizedStep({
        userPlayers: users,
        opponentPlayers: opps,
        userAnchors,
        oppAnchors,
        fromId,
        toId,
        passMode,
        playstyle: "tiki_taka",
        formationId: "4-3-3",
        playSeed: 16,
      });
      users = out.userPlayers;
      opps = out.opponentPlayers;

      // No player leaves the pitch & nobody teleports (> 16 m per step)
      for (let k = 0; k < users.length; k++) {
        expect(users[k].x).toBeGreaterThan(0);
        expect(users[k].x).toBeLessThan(100);
        expect(users[k].y).toBeGreaterThan(0);
        expect(users[k].y).toBeLessThan(100);
        const stepM = Math.hypot(
          ((users[k].x - prevUsers[k].x) / 100) * L,
          ((users[k].y - prevUsers[k].y) / 100) * W
        );
        expect(stepM).toBeLessThanOrEqual(16);
      }
      for (let k = 0; k < opps.length; k++) {
        expect(opps[k].x).toBeGreaterThan(0);
        expect(opps[k].x).toBeLessThan(100);
        expect(opps[k].y).toBeGreaterThan(0);
        expect(opps[k].y).toBeLessThan(100);
        const stepM = Math.hypot(
          ((opps[k].x - prevOpps[k].x) / 100) * L,
          ((opps[k].y - prevOpps[k].y) / 100) * W
        );
        expect(stepM).toBeLessThanOrEqual(16);
      }

      const stepNum = i + 1;
      if (stepNum === 1 || stepNum === 3 || stepNum === 5) {
        const own = measureTeamMetrics(users, userAnchors);
        const opp = measureTeamMetrics(opps, oppAnchors);

        expect(own.minPairM).toBeGreaterThanOrEqual(4);
        expect(opp.minPairM).toBeGreaterThanOrEqual(4);

        expect(own.widthM).toBeGreaterThanOrEqual(40);
        expect(opp.widthM).toBeGreaterThanOrEqual(40);

        expect(own.outfieldDepthM).toBeGreaterThanOrEqual(25);
        expect(own.outfieldDepthM).toBeLessThanOrEqual(50);
        expect(opp.outfieldDepthM).toBeGreaterThanOrEqual(25);
        expect(opp.outfieldDepthM).toBeLessThanOrEqual(50);

        expect(own.maxAnchorDistM).toBeLessThanOrEqual(20);
        expect(opp.maxAnchorDistM).toBeLessThanOrEqual(20);
      }
    }
  });

  it("is strictly deterministic for a given seed and sequence", () => {
    const runSequence = () => {
      const { users: initUsers, opps: initOpps, userAnchors, oppAnchors } = buildDemoTeams();
      let users: any[] = initUsers;
      let opps: any[] = initOpps;
      const outputs = [];
      for (const [fromId, toId, passMode] of sequence) {
        const out = computeSynchronizedStep({
          userPlayers: users,
          opponentPlayers: opps,
          userAnchors,
          oppAnchors,
          fromId,
          toId,
          passMode,
          playstyle: "tiki_taka",
          formationId: "4-3-3",
          playSeed: 42,
        });
        users = out.userPlayers;
        opps = out.opponentPlayers;
        outputs.push(out);
      }
      return outputs;
    };

    expect(runSequence()).toEqual(runSequence());
  });

  it("propagates prefersReducedMotion flag for instant transitions", () => {
    const { users, opps, userAnchors, oppAnchors } = buildDemoTeams();
    const out = computeSynchronizedStep({
      userPlayers: users,
      opponentPlayers: opps,
      userAnchors,
      oppAnchors,
      fromId: "ply_06",
      toId: "ply_10",
      passMode: "pass",
      playstyle: "tiki_taka",
      formationId: "4-3-3",
      playSeed: 16,
      prefersReducedMotion: true,
    });
    expect(out.prefersReducedMotion).toBe(true);
    expect(out.ballHolderId).toBe("ply_10");
  });
});
