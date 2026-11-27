import { describe, expect, it } from "vitest";
import { SAMPLE_NEUTRAL_XI } from "../neutral-squad";
import { getOpponent11 } from "../opponent-shapes";
import {
  OPPONENT_STRENGTHS,
  buildOpponentEnginePlayer,
  evaluateAllLanes,
  evaluatePass,
  evaluateSimulateLanes,
  evaluateSimulateShot,
  applyScenarioPositions,
  deriveAttributes,
  computeSquadOverview,
  getSlotFitFeedback,
  overallRating,
  ROLE_CATALOG_OPTIONS,
  STRENGTH_CATALOG_GROUPS,
  WEAKNESS_CATALOG_GROUPS,
  validatePlayerForm,
  ATTRIBUTE_CATALOG,
  fromPitchMetres,
  mapManagerToPlaystyle,
  mapOpponentShapeToFormation,
  mapOpponentStrength,
  mapPassDelivery,
  mapPassRisk,
  mapSquadFormation,
  mapTacticalStyleToPlaystyle,
  mapTempo,
  toEnginePlayer,
  toEngineTeam,
  toPitchMetres,
} from "./index";

describe("Engine Adapter & Option Mapping (D2a1)", () => {
  it("coordinate round-trip stays within 0.01 m", () => {
    const samples = [
      { x: 0, y: 0 },
      { x: 100, y: 100 },
      { x: 50, y: 50 },
      { x: 10, y: 18 },
      { x: 84.37, y: 61.92 },
      { x: 27.5, y: 73.1 },
    ];
    for (const s of samples) {
      const m1 = toPitchMetres(s.x, s.y);
      const pct = fromPitchMetres(m1.x, m1.y);
      const m2 = toPitchMetres(pct.x, pct.y);
      expect(Math.abs(m2.x - m1.x)).toBeLessThan(0.01);
      expect(Math.abs(m2.y - m1.y)).toBeLessThan(0.01);
    }
  });

  it("maps every UI dropdown option without warnings", () => {
    const managers = ["Brian Clough", "Pep Guardiola", "José Mourinho", "Ralf Rangnick"];
    for (const m of managers) {
      const res = mapManagerToPlaystyle(m);
      expect(res.warnings).toEqual([]);
    }

    const styles = ["tiki_taka", "gegenpressing", "possession", "counter_attack", "low_block"];
    for (const s of styles) {
      const res = mapTacticalStyleToPlaystyle(s);
      expect(res.warnings).toEqual([]);
    }

    for (const r of ["safe", "balanced", "high"]) {
      const res = mapPassRisk(r);
      expect(res.warnings).toEqual([]);
    }

    for (const t of ["controlled", "normal", "high"]) {
      const res = mapTempo(t);
      expect(res.warnings).toEqual([]);
    }

    for (const shape of ["5_4_1", "4_4_2", "4_3_3", "3_5_2"]) {
      const res = mapOpponentShapeToFormation(shape);
      expect(res.warnings).toEqual([]);
    }

    for (const form of ["4-3-3", "4-4-2", "4-2-3-1", "3-5-2", "5-4-1", "4-1-2-3"]) {
      const res = mapSquadFormation(form);
      expect(res.warnings).toEqual([]);
    }

    for (const del of ["auto", "feet", "through"]) {
      const res = mapPassDelivery(del);
      expect(res.warnings).toEqual([]);
    }

    for (const str of OPPONENT_STRENGTHS) {
      const res = mapOpponentStrength(str);
      expect(res.warnings).toEqual([]);
    }
  });

  it("toEnginePlayer and toEngineTeam never throw on malformed input and return warnings", () => {
    const badPlayer = toEnginePlayer(null);
    expect(badPlayer.value.position).toBe("CM");
    expect(badPlayer.warnings.length).toBeGreaterThan(0);

    const badTeam = toEngineTeam("not-an-array");
    expect(badTeam.value).toEqual([]);
    expect(badTeam.warnings.length).toBeGreaterThan(0);

    const oppGk = buildOpponentEnginePlayer({ id: "opp_gk", number: 1, position: "GK" }, "Average");
    expect(oppGk.value.explicitAttributes?.reflexes).toBeGreaterThan(
      oppGk.value.explicitAttributes?.finishing ?? 0
    );
  });

  it("opponent strength is monotonic: stronger opponents never raise our pass success", () => {
    const userPlayers = SAMPLE_NEUTRAL_XI.map((p) => ({
      ...p,
      x: p.pitchX ?? 50,
      y: p.pitchY ?? 50,
    }));
    const oppRaw = getOpponent11("4_4_2");

    const userTeam = toEngineTeam(userPlayers, { isOpponent: false }).value;
    const holder = userTeam.find((p) => p.player.id === "ply_06")!;
    const teammates = userTeam.filter((p) => p.player.id !== holder.player.id);

    const probsByStrength = OPPONENT_STRENGTHS.map((strength) => {
      const oppTeam = toEngineTeam(oppRaw, {
        isOpponent: true,
        opponentStrength: strength,
      }).value;
      const lanes = evaluateAllLanes(holder, teammates, oppTeam, {
        formation: "4-3-3",
        playstyle: "possession",
      }).value;
      return new Map(lanes.map((l) => [l.targetId, l.evaluation.successProbability]));
    });

    for (let i = 0; i < OPPONENT_STRENGTHS.length - 1; i++) {
      const weaker = probsByStrength[i];
      const stronger = probsByStrength[i + 1];
      for (const [id, pWeak] of Array.from(weaker.entries())) {
        const pStrong = stronger.get(id)!;
        expect(pStrong).toBeLessThanOrEqual(pWeak + 1e-9);
      }
    }
  });

  it("blends secondaryPlaystyle and applies riskAppetite/tempo overrides in PassContext", () => {
    const userPlayers = SAMPLE_NEUTRAL_XI.map((p) => ({
      ...p,
      x: p.pitchX ?? 50,
      y: p.pitchY ?? 50,
    }));
    const oppRaw = getOpponent11("4_4_2");
    const userTeam = toEngineTeam(userPlayers).value;
    const oppTeam = toEngineTeam(oppRaw, { isOpponent: true, opponentStrength: "Average" }).value;
    const holder = userTeam.find((p) => p.player.id === "ply_06")!;
    const target = userTeam.find((p) => p.player.id === "ply_08")!;

    const safeRes = evaluatePass(holder, target, oppTeam, {
      formation: "4-3-3",
      playstyle: "tiki_taka",
      secondaryPlaystyle: "possession",
      secondaryPlaystyleWeight: 0.3,
      riskAppetite: 0.25,
      tempo: 0.3,
    });
    const highRiskRes = evaluatePass(holder, target, oppTeam, {
      formation: "4-3-3",
      playstyle: "tiki_taka",
      secondaryPlaystyle: "counter_attack",
      secondaryPlaystyleWeight: 0.3,
      riskAppetite: 0.8,
      tempo: 0.85,
    });

    expect(safeRes.value.successProbability).toBeGreaterThan(
      highRiskRes.value.successProbability
    );

    const simLanes = evaluateSimulateLanes({
      userPlayers,
      opponentPlayers: oppRaw,
      ballHolderId: "ply_06",
      squadFormation: "4-3-3",
      opponentStrength: "Average",
      selectedManager: "Brian Clough",
      playstyle: "possession",
      passRisk: "balanced",
      tempo: "normal",
      passDelivery: "auto",
    });
    expect(simLanes.value.length).toBeLessThanOrEqual(4);
    expect(simLanes.value.every((l) => l.evaluation.unlocked)).toBe(true);
    const receiverIds = simLanes.value.map((l) => l.targetId);
    expect(new Set(receiverIds).size).toBe(receiverIds.length);
  });

  it("sanity (D2c.1): seeded XI step 1 has >=3 distinct risk tiers among best 4, short 80-95%, through 35-75%, long >35m 35-70%", () => {
    const userPlayers = SAMPLE_NEUTRAL_XI.map((p) => ({
      ...p,
      x: p.pitchX ?? 50,
      y: p.pitchY ?? 50,
    }));
    const oppRaw = getOpponent11("4_4_2");
    const userTeam = toEngineTeam(userPlayers).value;
    const oppTeam = toEngineTeam(oppRaw, { isOpponent: true, opponentStrength: "Average" }).value;
    const holder = userTeam.find((p) => p.player.id === "ply_06")!;
    const teammates = userTeam.filter((p) => p.player.id !== holder.player.id);

    const best4 = evaluateSimulateLanes({
      userPlayers,
      opponentPlayers: oppRaw,
      ballHolderId: "ply_06",
      squadFormation: "4-3-3",
      opponentStrength: "Average",
      selectedManager: "Brian Clough",
      playstyle: "possession",
      passRisk: "balanced",
      tempo: "normal",
      passDelivery: "auto",
    }).value;

    const distinctTiers = new Set(best4.map((l) => l.evaluation.riskTier));
    console.log(
      "[D2c.1 SANITY best4]",
      best4.map((l) => `${l.targetId}:${Math.round(l.evaluation.successProbability * 100)}%(${l.evaluation.riskTier},${l.passType})`).join(", ")
    );

    const shortProbs: number[] = [];
    const throughProbs: number[] = [];
    const longOver35Probs: number[] = [];

    const tierCounts: Record<string, number> = {};
    for (const mate of teammates) {
      const pRes = evaluatePass(holder, mate, oppTeam, {
        passType: "pass",
        formation: "4-3-3",
        playstyle: "possession",
      }).value;
      if (pRes.unlocked) tierCounts[pRes.riskTier] = (tierCounts[pRes.riskTier] || 0) + 1;
      if (pRes.distanceM <= 25) {
        shortProbs.push(pRes.successProbability * 100);
      }
      if (pRes.distanceM > 35) {
        longOver35Probs.push(pRes.successProbability * 100);
      }
      const tbRes = evaluatePass(holder, mate, oppTeam, {
        passType: "throughBall",
        formation: "4-3-3",
        playstyle: "possession",
      }).value;
      if (tbRes.unlocked) {
        tierCounts[tbRes.riskTier] = (tierCounts[tbRes.riskTier] || 0) + 1;
        throughProbs.push(tbRes.successProbability * 100);
      }
    }

    const avg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
    console.log(
      `[D2c.1 RANGES] shortAvg=${avg(shortProbs).toFixed(1)}% throughAvg=${avg(throughProbs).toFixed(1)}% long>35mAvg=${avg(longOver35Probs).toFixed(1)}% displayedTiers=${distinctTiers.size} candidateTierCounts=${JSON.stringify(tierCounts)}`
    );

    expect(avg(shortProbs)).toBeGreaterThanOrEqual(80);
    expect(avg(shortProbs)).toBeLessThanOrEqual(95);
    expect(avg(throughProbs)).toBeGreaterThanOrEqual(35);
    expect(avg(throughProbs)).toBeLessThanOrEqual(75);
    expect(avg(longOver35Probs)).toBeGreaterThanOrEqual(35);
    expect(avg(longOver35Probs)).toBeLessThanOrEqual(70);
    expect(distinctTiers.size).toBeGreaterThanOrEqual(3);
  });

  it("Pass Risk (safe vs high), Tempo (controlled vs high), and Manager (Pep vs Mourinho) change displayed lanes or percentages in expected direction", () => {
    const userPlayers = SAMPLE_NEUTRAL_XI.map((p) => ({
      ...p,
      x: p.pitchX ?? 50,
      y: p.pitchY ?? 50,
    }));
    const oppRaw = getOpponent11("4_4_2");

    const base = {
      userPlayers,
      opponentPlayers: oppRaw,
      ballHolderId: "ply_06",
      squadFormation: "4-3-3",
      opponentStrength: "Average" as const,
      selectedManager: "Brian Clough",
      playstyle: "possession",
      passRisk: "balanced",
      tempo: "normal",
      passDelivery: "auto",
    };

    const safeLanes = evaluateSimulateLanes({ ...base, passRisk: "safe" }).value;
    const highLanes = evaluateSimulateLanes({ ...base, passRisk: "high" }).value;
    const safeAvgEvProb =
      safeLanes.reduce((s, l) => s + l.evaluation.successProbability, 0) / safeLanes.length;
    const highAvgEvProb =
      highLanes.reduce((s, l) => s + l.evaluation.successProbability, 0) / highLanes.length;
    expect(safeLanes.map((l) => l.targetId)).not.toEqual(highLanes.map((l) => l.targetId));
    expect(safeAvgEvProb).toBeGreaterThanOrEqual(highAvgEvProb);

    // D2e.2: Safe mode shows at most 1 Risky lane (and 0 if >=4 Defensive/Fair exist);
    // High mode shows >=1 Risky or Super Risky lane when one is unlocked.
    const safeRiskyCount = safeLanes.filter((l) => l.evaluation.riskTier === "Risky").length;
    const safeSuperRiskyCount = safeLanes.filter((l) => l.evaluation.riskTier === "Super Risky").length;
    expect(safeRiskyCount).toBeLessThanOrEqual(1);
    expect(safeSuperRiskyCount).toBe(0);
    if (safeLanes.filter((l) => l.evaluation.riskTier === "Defensive" || l.evaluation.riskTier === "Fair").length >= 4) {
      expect(safeRiskyCount).toBe(0);
    }
    expect(
      highLanes.some((l) => l.evaluation.riskTier === "Risky" || l.evaluation.riskTier === "Super Risky")
    ).toBe(true);

    const ctrlLanes = evaluateSimulateLanes({ ...base, tempo: "controlled", passDelivery: "through" }).value;
    const fastLanes = evaluateSimulateLanes({ ...base, tempo: "high", passDelivery: "through" }).value;
    const ctrlAvg =
      ctrlLanes.reduce((s, l) => s + l.evaluation.successProbability, 0) / ctrlLanes.length;
    const fastAvg =
      fastLanes.reduce((s, l) => s + l.evaluation.successProbability, 0) / fastLanes.length;
    expect(fastAvg).toBeGreaterThan(ctrlAvg);

    const pepLanes = evaluateSimulateLanes({ ...base, selectedManager: "Pep Guardiola", playstyle: "tiki_taka" }).value;
    const mouLanes = evaluateSimulateLanes({ ...base, selectedManager: "José Mourinho", playstyle: "low_block" }).value;
    const pepSig = pepLanes.map((l) => `${l.targetId}:${Math.round(l.evaluation.successProbability * 100)}`);
    const mouSig = mouLanes.map((l) => `${l.targetId}:${Math.round(l.evaluation.successProbability * 100)}`);
    expect(pepSig).not.toEqual(mouSig);
  });

  it("setPieces attribute is in catalog, derived from role/strengths/position, and throw_in/free_kick scenarios work", () => {
    expect(ATTRIBUTE_CATALOG.setPieces).toBeDefined();
    const am = deriveAttributes({
      id: "sp1",
      name: "Specialist",
      position: "AM",
      canAlsoPlay: [],
      role: "Two-Footed Maestro",
      strengths: ["Crossing"],
      weaknesses: [],
      preferredFoot: "Both",
    }).value.attributes;
    const cb = deriveAttributes({
      id: "sp2",
      name: "Stopper",
      position: "CB",
      canAlsoPlay: [],
      role: "None",
      strengths: [],
      weaknesses: [],
      preferredFoot: "Right",
    }).value.attributes;
    expect(am.setPieces).toBeGreaterThan(cb.setPieces);

    const userPlayers = SAMPLE_NEUTRAL_XI.map((p) => ({
      ...p,
      x: p.pitchX ?? 50,
      y: p.pitchY ?? 50,
    }));
    const oppRaw = getOpponent11("4_4_2");

    // Throw-in: holder on touchline, no through balls or >30m long balls
    const throwPos = applyScenarioPositions(userPlayers, oppRaw, "ply_06", "throw_in");
    const throwHolder = throwPos.userPlayers.find((p) => p.id === "ply_06")!;
    expect(throwHolder.y).toBe(4);
    const throwLanes = evaluateSimulateLanes({
      userPlayers: throwPos.userPlayers,
      opponentPlayers: throwPos.opponentPlayers,
      ballHolderId: "ply_06",
      squadFormation: "4-3-3",
      opponentStrength: "Average",
      selectedManager: "Brian Clough",
      playstyle: "possession",
      passRisk: "balanced",
      tempo: "normal",
      passDelivery: "auto",
      scenarioMode: "throw_in",
    }).value;
    expect(throwLanes.length).toBeGreaterThan(0);
    expect(throwLanes.every((l) => l.passType === "pass" && l.evaluation.distanceM <= 30)).toBe(true);

    // Free-kick: 4-man wall + cross lanes + direct free-kick shot
    const fkPos = applyScenarioPositions(userPlayers, oppRaw, "ply_10", "free_kick");
    const fkLanes = evaluateSimulateLanes({
      userPlayers: fkPos.userPlayers,
      opponentPlayers: fkPos.opponentPlayers,
      ballHolderId: "ply_10",
      squadFormation: "4-3-3",
      opponentStrength: "Average",
      selectedManager: "Brian Clough",
      playstyle: "possession",
      passRisk: "balanced",
      tempo: "normal",
      passDelivery: "auto",
      scenarioMode: "free_kick",
    }).value;
    expect(fkLanes.every((l) => l.passType === "cross")).toBe(true);
    const fkShot = evaluateSimulateShot({
      userPlayers: fkPos.userPlayers,
      opponentPlayers: fkPos.opponentPlayers,
      ballHolderId: "ply_10",
      squadFormation: "4-3-3",
      opponentStrength: "Average",
      selectedManager: "Brian Clough",
      isFreeKick: true,
    }).value;
    expect(fkShot.evaluation.unlocked).toBe(true);
    expect(fkShot.expectedValue).toBeGreaterThan(0);
    expect(fkShot.blockers.length).toBeGreaterThanOrEqual(1);
    expect(
      fkShot.evaluation.reasons
        .slice(0, 3)
        .some((r) => r.key === "engine.reason.wallBlock" && Number(r.params.pct) > 0)
    ).toBe(true);
    console.log(
      `[D2e.3 FREE KICK] chance=${fkShot.chancePct}% ev=${fkShot.expectedValue} blockers=${fkShot.blockers.length} reasons=${JSON.stringify(fkShot.evaluation.reasons.slice(0, 3))}`
    );
  });

  it("D2b form validation, 19 roles, position-fit feedback, and squad overview work", () => {
    expect(ROLE_CATALOG_OPTIONS.length).toBe(19);
    expect(STRENGTH_CATALOG_GROUPS.reduce((s, g) => s + g.items.length, 0)).toBeGreaterThanOrEqual(41);
    expect(WEAKNESS_CATALOG_GROUPS.reduce((s, g) => s + g.items.length, 0)).toBeGreaterThanOrEqual(19);

    expect(validatePlayerForm({}).success).toBe(false);
    expect(validatePlayerForm({ name: "   " }).success).toBe(false);
    const valid = validatePlayerForm({
      name: "Test Player",
      number: 17,
      position: "CM",
      significantFactor: "Playmaker",
      strengths: ["Vision", "Clean Passing"],
      weaknesses: ["Aerial Duels"],
      canAlsoPlay: ["DM"],
      explicitAttributes: { passing: 90 },
    });
    expect(valid.success).toBe(true);
    expect(valid.data?.explicitAttributes?.passing).toBe(90);

    const p = {
      id: "t1",
      name: "Test Player",
      position: "CM",
      canAlsoPlay: ["DM"],
      significantFactor: "Playmaker",
      strengths: ["Vision"],
      weaknesses: [],
    };
    expect(getSlotFitFeedback(p, "CM").status).toBe("natural");
    expect(getSlotFitFeedback(p, "DM").status).toBe("also_plays");
    expect(getSlotFitFeedback(p, "DM").penalty).toBe(0);
    const outFit = getSlotFitFeedback(p, "GK");
    expect(outFit.status).toBe("out_of_position");
    expect(outFit.penalty).toBeGreaterThan(0);

    const ov = computeSquadOverview(
      [
        { id: "s1", label: "CM" },
        { id: "s2", label: "GK" },
      ],
      { s1: p, s2: { ...p, id: "t2" } }
    );
    expect(ov.teamOverall).toBeGreaterThan(0);
    expect(ov.mid).toBe(overallRating(toEnginePlayer(p).value, "CM").value);
    expect(ov.formationFitPct).toBeLessThan(100);
  });

  it("D2d.2: prints top-4 for Clough, Pep, Mourinho, Rangnick and >=2 lanes (receiver or delivery) differ between Pep and Mourinho", () => {
    const userPlayers = SAMPLE_NEUTRAL_XI.map((p) => ({
      ...p,
      x: p.pitchX ?? 50,
      y: p.pitchY ?? 50,
    }));
    const oppRaw = getOpponent11("4_4_2");

    const managers = [
      { name: "Brian Clough", style: "counter_attack" },
      { name: "Pep Guardiola", style: "tiki_taka" },
      { name: "José Mourinho", style: "low_block" },
      { name: "Ralf Rangnick", style: "gegenpressing" },
    ];

    const byMgr: Record<string, string[]> = {};
    for (const m of managers) {
      const lanes = evaluateSimulateLanes({
        userPlayers,
        opponentPlayers: oppRaw,
        ballHolderId: "ply_06",
        squadFormation: "4-3-3",
        opponentStrength: "Average",
        selectedManager: m.name,
        playstyle: m.style,
        passRisk: "balanced",
        tempo: "normal",
        passDelivery: "auto",
      }).value;
      byMgr[m.name] = lanes.map(
        (l) => `${l.targetId}:${l.passType}:${Math.round(l.evaluation.successProbability * 100)}%(${l.evaluation.riskTier})`
      );
    }
    console.log("[D2d.2 MANAGERS]", JSON.stringify(byMgr, null, 2));

    const pepSet = new Set(byMgr["Pep Guardiola"].map((s) => s.split(":").slice(0, 2).join(":")));
    const mouSet = new Set(byMgr["José Mourinho"].map((s) => s.split(":").slice(0, 2).join(":")));
    const diffCount =
      Array.from(pepSet).filter((x) => !mouSet.has(x)).length +
      Array.from(mouSet).filter((x) => !pepSet.has(x)).length;
    // At least 2 displayed lanes (receiver or delivery) differ between Pep and Mourinho
    const symmetricDiffPairs = Math.max(
      Array.from(pepSet).filter((x) => !mouSet.has(x)).length,
      Array.from(mouSet).filter((x) => !pepSet.has(x)).length
    );
    expect(symmetricDiffPairs).toBeGreaterThanOrEqual(2);
    expect(diffCount).toBeGreaterThanOrEqual(2);

    // Every pair among the 4 managers differs in >= 1 displayed lane (receiver or delivery)
    // and differs in >= 2 lane percentages across the displayed top-4.
    for (let i = 0; i < managers.length; i++) {
      for (let j = i + 1; j < managers.length; j++) {
        const a = byMgr[managers[i].name];
        const b = byMgr[managers[j].name];
        const aLanes = new Set(a.map((s) => s.split(":").slice(0, 2).join(":")));
        const bLanes = new Set(b.map((s) => s.split(":").slice(0, 2).join(":")));
        const laneDiffs =
          Array.from(aLanes).filter((x) => !bLanes.has(x)).length +
          Array.from(bLanes).filter((x) => !aLanes.has(x)).length;
        expect(laneDiffs).toBeGreaterThanOrEqual(1);

        const aMap = new Map(a.map((s) => [s.split(":").slice(0, 2).join(":"), s]));
        const bMap = new Map(b.map((s) => [s.split(":").slice(0, 2).join(":"), s]));
        let pctDiffs = 0;
        for (const [k, v] of Array.from(aMap.entries())) {
          if (bMap.get(k) !== v) pctDiffs += 1;
        }
        expect(pctDiffs).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("D3c.1: seeded XI sanity (>=3 tiers), Pass Risk safe/high, and all-pairs managers pass at Professional (Strong) default", () => {
    const userPlayers = SAMPLE_NEUTRAL_XI.map((p) => ({
      ...p,
      x: p.pitchX ?? 50,
      y: p.pitchY ?? 50,
    }));
    const oppRaw = getOpponent11("4_4_2");

    // 1. Seeded XI step 1 at Strong (Professional 74)
    const lanes = evaluateSimulateLanes({
      userPlayers,
      opponentPlayers: oppRaw,
      ballHolderId: "ply_06",
      squadFormation: "4-3-3",
      opponentStrength: "Strong",
      selectedManager: "Brian Clough",
      playstyle: "possession",
      passRisk: "balanced",
      tempo: "normal",
      passDelivery: "auto",
    }).value;
    const tiers = new Set(lanes.map((l) => l.evaluation.riskTier));
    expect(tiers.size).toBeGreaterThanOrEqual(3);

    // 2. Pass Risk safe vs high at Strong
    const safeLanes = evaluateSimulateLanes({
      userPlayers,
      opponentPlayers: oppRaw,
      ballHolderId: "ply_06",
      squadFormation: "4-3-3",
      opponentStrength: "Strong",
      selectedManager: "Ralf Rangnick",
      playstyle: "gegenpressing",
      passRisk: "safe",
      tempo: "normal",
      passDelivery: "auto",
    }).value;
    const highLanes = evaluateSimulateLanes({
      userPlayers,
      opponentPlayers: oppRaw,
      ballHolderId: "ply_06",
      squadFormation: "4-3-3",
      opponentStrength: "Strong",
      selectedManager: "Ralf Rangnick",
      playstyle: "gegenpressing",
      passRisk: "high",
      tempo: "normal",
      passDelivery: "auto",
    }).value;
    expect(safeLanes.filter((l) => l.evaluation.riskTier === "Risky").length).toBeLessThanOrEqual(1);
    expect(safeLanes.filter((l) => l.evaluation.riskTier === "Super Risky").length).toBe(0);
    expect(
      highLanes.some((l) => l.evaluation.riskTier === "Risky" || l.evaluation.riskTier === "Super Risky")
    ).toBe(true);

    // 3. All-pairs manager distinctness at Strong
    const managers = [
      { name: "Brian Clough", style: "counter_attack" },
      { name: "Pep Guardiola", style: "tiki_taka" },
      { name: "José Mourinho", style: "low_block" },
      { name: "Ralf Rangnick", style: "gegenpressing" },
    ];
    const byMgr: Record<string, string[]> = {};
    for (const m of managers) {
      const mLanes = evaluateSimulateLanes({
        userPlayers,
        opponentPlayers: oppRaw,
        ballHolderId: "ply_06",
        squadFormation: "4-3-3",
        opponentStrength: "Strong",
        selectedManager: m.name,
        playstyle: m.style,
        passRisk: "balanced",
        tempo: "normal",
        passDelivery: "auto",
      }).value;
      byMgr[m.name] = mLanes.map(
        (l) => `${l.targetId}:${l.passType}:${Math.round(l.evaluation.successProbability * 100)}%(${l.evaluation.riskTier})`
      );
    }
    console.log("[D3c.1 STRONG MANAGERS]", JSON.stringify(byMgr, null, 2));
    for (let i = 0; i < managers.length; i++) {
      for (let j = i + 1; j < managers.length; j++) {
        const a = byMgr[managers[i].name];
        const b = byMgr[managers[j].name];
        const aLanes = new Set(a.map((s) => s.split(":").slice(0, 2).join(":")));
        const bLanes = new Set(b.map((s) => s.split(":").slice(0, 2).join(":")));
        const laneDiffs =
          Array.from(aLanes).filter((x) => !bLanes.has(x)).length +
          Array.from(bLanes).filter((x) => !aLanes.has(x)).length;
        expect(laneDiffs).toBeGreaterThanOrEqual(1);
        const aMap = new Map(a.map((s) => [s.split(":").slice(0, 2).join(":"), s]));
        const bMap = new Map(b.map((s) => [s.split(":").slice(0, 2).join(":"), s]));
        let pctDiffs = 0;
        for (const [k, v] of Array.from(aMap.entries())) {
          if (bMap.get(k) !== v) pctDiffs += 1;
        }
        expect(pctDiffs).toBeGreaterThanOrEqual(2);
      }
    }
  });
});
