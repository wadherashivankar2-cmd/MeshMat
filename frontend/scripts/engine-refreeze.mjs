import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(FRONTEND_DIR, "..");
const ENGINE_DIR = path.join(FRONTEND_DIR, "lib", "engine");
const GOLDEN_DIR = path.join(ENGINE_DIR, "__golden__");
const BASE_RATES_REL = "tools/calibration/output/base_rates.json";
const BASE_RATES_PATH = path.join(REPO_ROOT, BASE_RATES_REL);

const require = createRequire(import.meta.url);
const esbuild = require(path.join(FRONTEND_DIR, "node_modules", "esbuild"));

function sha256Lf(filePath) {
  const raw = fs.readFileSync(filePath, "utf8").replace(/\r\n/g, "\n");
  return crypto.createHash("sha256").update(raw, "utf8").digest("hex");
}

function collectEngineFiles() {
  const entries = fs.readdirSync(ENGINE_DIR, { withFileTypes: true });
  return entries
    .filter(
      (e) =>
        e.isFile() &&
        e.name.endsWith(".ts") &&
        !e.name.endsWith(".test.ts") &&
        !e.name.endsWith(".d.ts")
    )
    .map((e) => e.name)
    .sort();
}

function buildFreezeManifest() {
  const files = {};
  for (const name of collectEngineFiles()) {
    files[`frontend/lib/engine/${name}`] = sha256Lf(path.join(ENGINE_DIR, name));
  }
  files[BASE_RATES_REL] = sha256Lf(BASE_RATES_PATH);
  return { files };
}

function main() {
  fs.mkdirSync(GOLDEN_DIR, { recursive: true });
  const manifest = buildFreezeManifest();
  fs.writeFileSync(
    path.join(GOLDEN_DIR, "freeze-manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    "utf8"
  );

  const tmpEntry = path.join(os.tmpdir(), `meshmat-refreeze-${process.pid}.ts`);
  const tmpBundle = path.join(os.tmpdir(), `meshmat-refreeze-${process.pid}.cjs`);
  // Reuse buildGoldenData logic by writing bundle and capturing stdout
  const runnerSrc = `
import {
  CONFIG_VERSION,
  ENGINE_CONFIG,
  buildOpponentEnginePlayer,
  evaluateAllLanes,
  evaluatePass,
  evaluateShot,
  evaluateSimulateShot,
  mapManagerToPlaystyle,
  mulberry32,
  resolveEvent,
  resolvePassAttempt,
  resolveShotAttempt,
  toEngineTeam,
  type EnginePlayer,
  type PitchPlayer,
} from ${JSON.stringify(path.join(ENGINE_DIR, "index.ts").replace(/\\/g, "/"))};
import { SAMPLE_NEUTRAL_XI } from ${JSON.stringify(path.join(FRONTEND_DIR, "lib", "neutral-squad.ts").replace(/\\/g, "/"))};
import { getOpponent11 } from ${JSON.stringify(path.join(FRONTEND_DIR, "lib", "opponent-shapes.ts").replace(/\\/g, "/"))};

const FORMATIONS = ["4-3-3", "4-4-2", "4-2-3-1", "3-5-2", "5-4-1", "4-1-2-3"] as const;
const PLAYSTYLES = ["tiki_taka", "gegenpressing", "counter_attack", "low_block"] as const;
const MANAGERS = ["Pep Guardiola", "Brian Clough", "José Mourinho", "Ralf Rangnick"] as const;
const PASS_TYPES = ["pass", "throughBall", "longBall", "cross"] as const;

const userPlayersPct = SAMPLE_NEUTRAL_XI.map((p) => ({ ...p, x: p.pitchX ?? 50, y: p.pitchY ?? 50 }));
const oppPlayersPct = getOpponent11("4_4_2");
const userTeam = toEngineTeam(userPlayersPct, { isOpponent: false }).value;
const oppTeam = toEngineTeam(oppPlayersPct, { isOpponent: true, opponentStrength: "Strong" }).value;

const lanes: Record<string, Record<string, Array<{
  targetId: string;
  probability: number;
  tier: string;
  unlocked: boolean;
  reasons: string[];
}>>> = {};

for (const holder of userTeam) {
  const mates = userTeam.filter((p) => p.player.id !== holder.player.id);
  for (const formation of FORMATIONS) {
    for (const playstyle of PLAYSTYLES) {
      for (const manager of MANAGERS) {
        const key = \`\${holder.player.id}|\${formation}|\${playstyle}|\${manager}\`;
        lanes[key] = {};
        const mgrStyle = mapManagerToPlaystyle(manager).value;
        for (const passType of PASS_TYPES) {
          const res = evaluateAllLanes(holder, mates, oppTeam, {
            passType,
            formation,
            playstyle: mgrStyle,
            secondaryPlaystyle: playstyle,
            secondaryPlaystyleWeight: ENGINE_CONFIG.adapter.secondaryPlaystyleWeight,
          }).value;
          lanes[key][passType] = res.map((item) => ({
            targetId: item.targetId,
            probability: item.evaluation.successProbability,
            tier: item.evaluation.riskTier,
            unlocked: item.evaluation.unlocked,
            reasons: item.evaluation.reasons.slice(0, 3).map((r) => r.key),
          }));
        }
      }
    }
  }
}

const shots: Record<string, {
  probability: number;
  saveProbability: number;
  tier: string;
  unlocked: boolean;
  reasons: string[];
}> = {};

for (const shooterId of ["ply_09", "ply_11"] as const) {
  for (const formation of FORMATIONS) {
    for (const playstyle of PLAYSTYLES) {
      for (const manager of MANAGERS) {
        const key = \`\${shooterId}|\${formation}|\${playstyle}|\${manager}\`;
        const res = evaluateSimulateShot({
          userPlayers: userPlayersPct,
          opponentPlayers: oppPlayersPct,
          ballHolderId: shooterId,
          squadFormation: formation,
          playstyle,
          selectedManager: manager,
          opponentStrength: "Strong",
        }).value;
        shots[key] = {
          probability: res.evaluation.successProbability,
          saveProbability: res.evaluation.saveProbability,
          tier: res.evaluation.riskTier,
          unlocked: res.evaluation.unlocked,
          reasons: res.evaluation.reasons.slice(0, 3).map((r) => r.key),
        };
      }
    }
  }
}

const demoSeeds: Array<{
  seed: number;
  passSuccess: boolean;
  passInterceptorId: string | null;
  shotOutcome: string;
}> = [];

for (let seed = 1; seed <= 50; seed++) {
  const passRes = resolvePassAttempt({
    userPlayers: userPlayersPct,
    opponentPlayers: oppPlayersPct,
    fromId: "ply_06",
    toId: "ply_09",
    passType: "pass",
    squadFormation: "4-3-3",
    selectedManager: "Pep Guardiola",
    playstyle: "tiki_taka",
    passRisk: "balanced",
    tempo: "normal",
    opponentStrength: "Strong",
    playSeed: seed,
    stepIndex: 0,
  }).value;
  const shotRes = resolveShotAttempt({
    userPlayers: userPlayersPct,
    opponentPlayers: oppPlayersPct,
    ballHolderId: "ply_09",
    squadFormation: "4-3-3",
    selectedManager: "Pep Guardiola",
    playstyle: "tiki_taka",
    opponentStrength: "Strong",
    playSeed: seed,
    stepIndex: 1,
  }).value;
  demoSeeds.push({
    seed,
    passSuccess: passRes.success,
    passInterceptorId: passRes.interceptor?.id ?? null,
    shotOutcome: shotRes.outcome,
  });
}

function avgPlayer(id: string, position: string): EnginePlayer {
  return { id, name: \`Avg \${position}\`, position, canAlsoPlay: [], role: "None", strengths: [], weaknesses: [], preferredFoot: "Right" };
}
function strongOpp(id: string, position: string): EnginePlayer {
  return buildOpponentEnginePlayer({ id, number: 5, position }, "Strong").value;
}
function runMC(seed: number, probFn: (rng: () => number) => number): number {
  const rng = mulberry32(seed);
  let ok = 0;
  for (let i = 0; i < 20000; i++) {
    if (resolveEvent(probFn(rng), rng).value.success) ok += 1;
  }
  return (ok / 20000) * 100;
}

const cm: PitchPlayer = { player: avgPlayer("cm", "CM"), x: 45, y: 34 };
const gk: PitchPlayer = { player: strongOpp("gk", "GK"), x: 103, y: 34 };
const calibration = {
  shortPct: runMC(101, (rng) => {
    const dist = 8 + rng() * 6;
    const angle = (rng() - 0.5) * 1.2;
    const recv: PitchPlayer = { player: avgPlayer("r_s", "CM"), x: cm.x + dist * Math.cos(angle), y: cm.y + dist * Math.sin(angle) };
    const def: PitchPlayer = { player: strongOpp("d_s", "DM"), x: cm.x + (rng() * 6 + 3.5), y: cm.y + (rng() - 0.5) * 8 };
    return evaluatePass(cm, recv, [def], { passType: "pass" }).value.successProbability;
  }),
  mediumPct: runMC(202, (rng) => {
    const dist = 16 + rng() * 12;
    const angle = (rng() - 0.5) * 1.0;
    const recv: PitchPlayer = { player: avgPlayer("r_m", "AM"), x: cm.x + dist * Math.cos(angle), y: cm.y + dist * Math.sin(angle) };
    const inLane = rng() < 0.3;
    const def: PitchPlayer = { player: strongOpp("d_m", "CM"), x: (cm.x + recv.x) / 2, y: inLane ? (cm.y + recv.y) / 2 + (rng() - 0.5) * 2 : cm.y + 12 };
    return evaluatePass(cm, recv, [def], { passType: "pass" }).value.successProbability;
  }),
  longPct: runMC(303, (rng) => {
    const dist = 32 + rng() * 16;
    const recv: PitchPlayer = { player: avgPlayer("r_l", "RW"), x: Math.min(95, cm.x + dist * 0.7), y: Math.min(64, cm.y + dist * 0.6) };
    const inLane = rng() < 0.55;
    const def: PitchPlayer = { player: strongOpp("d_l", "CB"), x: (cm.x + recv.x) / 2, y: inLane ? (cm.y + recv.y) / 2 + (rng() - 0.5) * 3 : 12 };
    return evaluatePass(cm, recv, [def], { passType: "longBall" }).value.successProbability;
  }),
  throughPct: runMC(404, (rng) => {
    const passer: PitchPlayer = { player: avgPlayer("am", "AM"), x: 60, y: 34 };
    const recv: PitchPlayer = { player: avgPlayer("st", "ST"), x: 78 + rng() * 8, y: 26 + rng() * 16 };
    const cb1: PitchPlayer = { player: strongOpp("cb1", "CB"), x: recv.x + 2, y: recv.y + (rng() - 0.5) * 5 };
    const dm: PitchPlayer = { player: strongOpp("dm1", "DM"), x: 70, y: 34 + (rng() - 0.5) * 6 };
    return evaluatePass(passer, recv, [cb1, dm], { passType: "throughBall" }).value.successProbability;
  }),
  shotPct: runMC(505, (rng) => {
    const shooter: PitchPlayer = { player: avgPlayer("st_s", "ST"), x: 80 + rng() * 15, y: 24 + rng() * 20 };
    const inCone = rng() < 0.45;
    const cb: PitchPlayer = { player: strongOpp("cb_s", "CB"), x: (shooter.x + 105) / 2, y: inCone ? (shooter.y + 34) / 2 + (rng() - 0.5) * 2 : 10 };
    return evaluateShot(shooter, gk, [cb]).value.successProbability;
  }),
  penaltyPct: runMC(606, () => {
    const shooter: PitchPlayer = { player: avgPlayer("st_p", "ST"), x: 94, y: 34 };
    return evaluateShot(shooter, gk, [], { isPenalty: true }).value.successProbability;
  }),
};

console.log(JSON.stringify({ configVersion: CONFIG_VERSION, calibration, demoSeeds, shots, lanes }));
`;

  fs.writeFileSync(tmpEntry, runnerSrc, "utf8");
  try {
    esbuild.buildSync({
      entryPoints: [tmpEntry],
      bundle: true,
      platform: "node",
      format: "cjs",
      outfile: tmpBundle,
    });
    const stdout = execFileSync(process.execPath, [tmpBundle], {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    });
    const parsed = JSON.parse(stdout);
    fs.writeFileSync(
      path.join(GOLDEN_DIR, "golden.json"),
      JSON.stringify(parsed) + "\n",
      "utf8"
    );
    console.log(
      `Refrozen ${Object.keys(manifest.files).length} manifest files and ${Object.keys(parsed.lanes).length} lane groups (CONFIG_VERSION=${parsed.configVersion}).`
    );
  } finally {
    fs.rmSync(tmpEntry, { force: true });
    fs.rmSync(tmpBundle, { force: true });
  }
}

main();
