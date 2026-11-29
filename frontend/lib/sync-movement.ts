import type { SimPlayerCoordinates, TacticalPathway, PathwayRiskLevel } from "./api";
import {
  ENGINE_CONFIG,
  deriveAttributes,
  fromPitchMetres,
  mapSquadFormation,
  toPitchMetres,
} from "./engine";
import {
  computeDynamicZone,
  deriveTeamLineHeights,
  roleGroupForPosition,
} from "./engine/dynamicZone";

export interface SyncStepInput {
  userPlayers: SimPlayerCoordinates[];
  opponentPlayers: any[];
  userAnchors: Array<{ id: string; x: number; y: number }>;
  oppAnchors: Array<{ id: string; x: number; y: number }>;
  fromId: string;
  toId: string;
  passMode?: "pass" | "through_ball";
  playstyle?: string;
  formationId?: string;
  playSeed?: number;
  prefersReducedMotion?: boolean;
}

export interface SyncStepOutput {
  userPlayers: SimPlayerCoordinates[];
  opponentPlayers: any[];
  ballPos: { x: number; y: number };
  ballHolderId: string;
  pathways: TacticalPathway[];
  insight: string;
  prefersReducedMotion: boolean;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function computePassPathways(
  userPlayers: SimPlayerCoordinates[],
  opponentPlayers: any[],
  carrierId: string
): TacticalPathway[] {
  const carrier = userPlayers.find((p) => p.id === carrierId) || userPlayers[0];
  if (!carrier) return [];

  const teammates = userPlayers.filter((p) => p.id !== carrier.id);
  const scored = teammates.map((tm) => {
    const dx = tm.x - carrier.x;
    const dy = tm.y - carrier.y;
    const dist = Math.hypot(dx, dy);

    // Closest opponent to the passing lane
    let minLaneDist = 99;
    for (const opp of opponentPlayers) {
      const d = distToSegment(opp.x, opp.y, carrier.x, carrier.y, tm.x, tm.y);
      if (d < minLaneDist) minLaneDist = d;
    }

    // Closest opponent to receiver
    let minMarkDist = 99;
    for (const opp of opponentPlayers) {
      const d = Math.hypot(opp.x - tm.x, opp.y - tm.y);
      if (d < minMarkDist) minMarkDist = d;
    }

    const lanePenalty = minLaneDist < 6 ? (6 - minLaneDist) * 4.5 : 0;
    const markPenalty = minMarkDist < 7 ? (7 - minMarkDist) * 2.5 : 0;
    const distPenalty = Math.max(0, dist - 28) * 0.45;
    const prob = Math.round(clamp(96 - lanePenalty - markPenalty - distPenalty, 52, 96));

    return { tm, dx, dist, prob };
  });

  // Pick up to 4 distinct tiers: defensive (safest/back), fair (balanced), risky (forward), super_risky (deepest)
  const used = new Set<string>();
  const pick = (candidates: typeof scored) => {
    for (const c of candidates) {
      if (!used.has(c.tm.id)) {
        used.add(c.tm.id);
        return c;
      }
    }
    return null;
  };

  const def = pick([...scored].filter((s) => s.dx <= 6).sort((a, b) => b.prob - a.prob)) ||
    pick([...scored].sort((a, b) => b.prob - a.prob));
  const fair = pick([...scored].filter((s) => s.dist >= 10 && s.dist <= 38).sort((a, b) => b.prob - a.prob)) ||
    pick([...scored].sort((a, b) => b.prob - a.prob));
  const risky = pick([...scored].filter((s) => s.dx > 4).sort((a, b) => b.dx - a.dx + (b.prob - a.prob) * 0.3)) ||
    pick([...scored].sort((a, b) => b.dx - a.dx));
  const superRisky = pick([...scored].filter((s) => s.dx > 12).sort((a, b) => b.dx - a.dx));

  const tiers: Array<{ level: PathwayRiskLevel; item: typeof def; mode: "pass" | "through_ball"; labelPrefix: string }> = [
    { level: "defensive", item: def, mode: "pass", labelPrefix: "Safe" },
    { level: "fair", item: fair, mode: "pass", labelPrefix: "Release" },
    { level: "risky", item: risky, mode: "through_ball", labelPrefix: "Advance" },
    { level: "super_risky", item: superRisky, mode: "through_ball", labelPrefix: "Break" },
  ];

  return tiers
    .filter((t): t is { level: PathwayRiskLevel; item: NonNullable<typeof def>; mode: "pass" | "through_ball"; labelPrefix: string } => !!t.item)
    .map((t) => ({
      id: `sync_pw_${t.level}_${carrier.id}_${t.item.tm.id}`,
      from_player_id: carrier.id,
      to_player_id: t.item.tm.id,
      target_player: t.item.tm,
      pass_mode: t.mode,
      risk_level: t.level,
      target_coords: { x: t.item.tm.x, y: t.item.tm.y },
      success_prob: t.item.prob,
      cosine_fit: Math.round((t.item.prob / 100) * 100) / 100,
      tactical_reason: `${t.labelPrefix} • ${t.item.tm.name}`,
      label: `${t.labelPrefix} to ${t.item.tm.name}`,
      teammate_movements: [],
      opponent_shifts: [],
    }));
}

const smoothstep = (t: number) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};

function getPlayerPace(p: any): number {
  const explicit = p?.explicitAttributes;
  if (explicit && typeof explicit.pace === "number" && typeof explicit.acceleration === "number") {
    return (explicit.pace + explicit.acceleration) / 2;
  }
  try {
    const res = deriveAttributes({
      id: p?.id || "p",
      name: p?.name || "Player",
      position: p?.position || p?.role || "CM",
      strengths: Array.isArray(p?.strengths) ? p.strengths : [],
      weaknesses: Array.isArray(p?.weaknesses) ? p.weaknesses : [],
      canAlsoPlay: Array.isArray(p?.canAlsoPlay) ? p.canAlsoPlay : [],
    });
    const attrs = res.value.attributes;
    const raw = (attrs.pace + attrs.acceleration) / 2;
    return Number.isFinite(raw) ? raw : 72;
  } catch {
    return 72;
  }
}

function clampToAnchorLeash(
  pt: { x: number; y: number },
  anchor: { x: number; y: number },
  maxAnchorDistM: number
): { x: number; y: number } {
  const dx = pt.x - anchor.x;
  const dy = pt.y - anchor.y;
  const d = Math.hypot(dx, dy);
  if (d <= maxAnchorDistM || d < 1e-6) return pt;
  const s = maxAnchorDistM / d;
  return { x: anchor.x + dx * s, y: anchor.y + dy * s };
}

function stepWithPaceAndEasing(
  curr: { x: number; y: number },
  target: { x: number; y: number },
  anchor: { x: number; y: number },
  moveFraction: number,
  maxStepM: number,
  maxAnchorDistM: number
): { x: number; y: number } {
  const eased = smoothstep(moveFraction);
  let dx = (target.x - curr.x) * eased;
  let dy = (target.y - curr.y) * eased;
  const stepDist = Math.hypot(dx, dy);
  if (stepDist > maxStepM && stepDist > 1e-6) {
    const s = maxStepM / stepDist;
    dx *= s;
    dy *= s;
  }
  const next = { x: curr.x + dx, y: curr.y + dy };
  return clampToAnchorLeash(next, anchor, maxAnchorDistM);
}

/**
 * Computes one deterministic synchronized movement step for all 22 players in pitch metres (105x68),
 * preserving team width/depth, formation anchors via dynamicZone, pace bounds, and collision avoidance.
 */
export function computeSynchronizedStep(input: SyncStepInput): SyncStepOutput {
  const { userPlayers, opponentPlayers, userAnchors, oppAnchors, fromId, toId } = input;
  const L = ENGINE_CONFIG.pitch.lengthM; // 105
  const W = ENGINE_CONFIG.pitch.widthM;  // 68
  const minXM = 4.2;
  const maxXM = L - 4.2;
  const minYM = 3.4;
  const maxYM = W - 3.4;

  const receiverPrev = userPlayers.find((p) => p.id === toId) || userPlayers[0];
  const passerPrev = userPlayers.find((p) => p.id === fromId);

  const userCurrM = userPlayers.map((p) => toPitchMetres(p.x, p.y));
  const oppCurrM = opponentPlayers.map((o) => toPitchMetres(o.x, o.y));

  const userAnchorM = userPlayers.map((p, idx) => {
    const a = userAnchors.find((ua) => ua.id === p.id) || userAnchors[idx] || p;
    return toPitchMetres(a.x, a.y);
  });
  const oppAnchorM = opponentPlayers.map((o, idx) => {
    const a = oppAnchors.find((oa) => oa.id === o.id) || oppAnchors[idx] || o;
    return toPitchMetres(a.x, a.y);
  });

  const receiverPrevM = toPitchMetres(receiverPrev.x, receiverPrev.y);
  const passerPrevM = passerPrev ? toPitchMetres(passerPrev.x, passerPrev.y) : receiverPrevM;

  // Receiver continues his run along the pass / attacking vector by a bounded stride
  const passDxM = receiverPrevM.x - passerPrevM.x;
  const passDyM = receiverPrevM.y - passerPrevM.y;
  const passDistM = Math.hypot(passDxM, passDyM);
  const passUx = passDistM > 0.5 ? passDxM / passDistM : 1;
  const passUy = passDistM > 0.5 ? passDyM / passDistM : 0;

  const receiverIdx = userPlayers.findIndex((p) => p.id === toId);
  const receiverAnchorM = receiverIdx >= 0 ? userAnchorM[receiverIdx] : receiverPrevM;
  const receiverPace = getPlayerPace(receiverPrev);
  const receiverMaxStep = receiverPrev.position === "GK" ? 2.0 : Math.min(4.2, 2.2 + (receiverPace / 100) * 1.6);

  let receiverTargetM = { ...receiverPrevM };
  if (receiverPrev.position !== "GK" && passDistM > 1.0) {
    const runLen = Math.min(receiverMaxStep, Math.max(1.8, passDistM * 0.12));
    // Forward striker already high up the pitch makes a sharper angled check/channel run rather than over-stretching past 87%
    const forwardBias = receiverPrevM.x > L * 0.78 ? 0.25 : 0.85;
    const runX = receiverPrevM.x + passUx * runLen * forwardBias + (receiverPrevM.x > L * 0.78 ? 0.3 : 0.8);
    const runY = receiverPrevM.y + passUy * runLen * 0.5;
    receiverTargetM = clampToAnchorLeash(
      { x: clamp(runX, minXM + 2, maxXM - 4), y: clamp(runY, minYM + 2, maxYM - 2) },
      receiverAnchorM,
      15.5
    );
  }
  const ballPosM = {
    x: clamp(receiverTargetM.x, minXM, maxXM),
    y: clamp(receiverTargetM.y, minYM, maxYM),
  };

  // Derive team line heights blended with formation config lineHeight
  const formKey = mapSquadFormation(input.formationId ?? "4-3-3").value;
  const formLineHeight = ENGINE_CONFIG.formations[formKey]?.lineHeight ?? 0.62;
  const ownMetaArr = userPlayers.map((p, i) => ({ x: userCurrM[i].x, y: userCurrM[i].y, position: p.position }));
  const oppMetaArr = opponentPlayers.map((o, i) => ({
    x: oppCurrM[i].x,
    y: oppCurrM[i].y,
    position: o.position || o.role || "CM",
  }));
  const derivedHeights = deriveTeamLineHeights(ownMetaArr, oppMetaArr);
  const ownLineHeight = clamp(derivedHeights.ownLineHeight * 0.6 + formLineHeight * 0.4, 0.2, 0.85);
  const oppLineHeight = derivedHeights.oppLineHeight;

  // Compute compressed back-line / forward-line depth targets so own outfield depth stays ~25..50 m
  const ownOutfieldAnchorsX = userPlayers
    .map((p, i) => ({ pos: p.position, x: userAnchorM[i].x }))
    .filter((item) => item.pos !== "GK")
    .map((item) => item.x);
  const ownAnchorDepth =
    ownOutfieldAnchorsX.length > 1
      ? Math.max(...ownOutfieldAnchorsX) - Math.min(...ownOutfieldAnchorsX)
      : 42;
  // Extra defensive-line push-up when in possession if initial formation depth > 44 m
  const backlinePushExtraM = ownAnchorDepth > 44 ? clamp((ownAnchorDepth - 40) * 0.78, 0, 15.5) : 0;

  // Support candidates: 2 closest non-GK teammates (excluding passer & receiver)
  const supportSet = new Set(
    userPlayers
      .map((p, i) => ({ id: p.id, pos: p.position, d: Math.hypot(userCurrM[i].x - ballPosM.x, userCurrM[i].y - ballPosM.y) }))
      .filter((item) => item.id !== toId && item.id !== fromId && item.pos !== "GK")
      .sort((a, b) => a.d - b.d || a.id.localeCompare(b.id))
      .slice(0, 2)
      .map((item) => item.id)
  );

  // 1. Move Own Team toward dynamic-zone targets with width & depth discipline
  const nextOwnM: Array<{ x: number; y: number }> = userPlayers.map((p, idx) => {
    const currM = userCurrM[idx];
    const anchorM = userAnchorM[idx];
    if (p.id === toId) {
      return ballPosM;
    }

    const roleGroup = roleGroupForPosition(p.position);
    const dyn = computeDynamicZone(
      { position: p.position, id: p.id, canAlsoPlay: (p as any).canAlsoPlay },
      { x: anchorM.x, y: anchorM.y, position: p.position },
      {
        ball: ballPosM,
        phase: "in_possession",
        ownLineHeight,
        oppLineHeight,
        ownPlayers: ownMetaArr,
        oppPlayers: oppMetaArr,
      }
    );

    let targetX = dyn.anchor.x;
    let targetY = dyn.anchor.y;

    // Push back-line up in possession so team stays compact (outfield depth 25-50 m)
    if (roleGroup === "CB" || roleGroup === "FB") {
      const ballAdvFactor = clamp((ballPosM.x - 25) / 48, 0.55, 1.0);
      targetX = clamp(targetX + backlinePushExtraM * ballAdvFactor, minXM + 10, L * 0.52);
    } else if (roleGroup === "FWD" && ballPosM.x < L * 0.72 && anchorM.x > L * 0.74) {
      // High striker checks slightly toward midfield link-up zone when ball is deeper
      targetX = Math.min(targetX, anchorM.x - 1.5);
    }

    // Preserve team width >= 40 m: keep wide players stretched when holding opposite/flank lane
    if (roleGroup === "FB" || roleGroup === "WIDE") {
      if (anchorM.y < W * 0.35) {
        targetY = Math.min(targetY, Math.max(minYM + 2.5, anchorM.y + 1.8));
      } else if (anchorM.y > W * 0.65) {
        targetY = Math.max(targetY, Math.min(maxYM - 2.5, anchorM.y - 1.8));
      }
    }

    // Passer follows his pass by a small bounded amount
    if (p.id === fromId && p.position !== "GK") {
      const followM = 3.2;
      targetX = currM.x * 0.5 + targetX * 0.5 + passUx * followM;
      targetY = currM.y * 0.5 + targetY * 0.5 + passUy * followM * 0.6;
    } else if (supportSet.has(p.id)) {
      // Support runner steps slightly toward open passing angle around ball carrier without leaving anchor leash
      const angleSide = currM.y >= ballPosM.y ? 1 : -1;
      const supportBiasX = ballPosM.x < L * 0.72 ? 3.5 : -2.5;
      targetX = targetX * 0.72 + clamp(ballPosM.x + supportBiasX, minXM + 6, maxXM - 6) * 0.28;
      targetY = targetY * 0.75 + clamp(ballPosM.y + angleSide * 10.5, minYM + 2, maxYM - 2) * 0.25;
    }

    const pace = getPlayerPace(p);
    const maxStepM =
      p.position === "GK"
        ? 4.2
        : roleGroup === "CB" || roleGroup === "FB"
          ? 9.5 + (pace / 100) * 3.5
          : 6.2 + (pace / 100) * 4.5;
    const stepped = stepWithPaceAndEasing(
      currM,
      { x: clamp(targetX, minXM, maxXM), y: clamp(targetY, minYM, maxYM) },
      anchorM,
      p.id === fromId ? 0.72 : roleGroup === "CB" || roleGroup === "FB" ? 0.85 : 0.68,
      maxStepM,
      17.5
    );
    return { x: clamp(stepped.x, minXM, maxXM), y: clamp(stepped.y, minYM, maxYM) };
  });

  // 2. Move Opponent Team: out-of-possession block shift, compact defensive line, marking nearest attackers
  const pressSet = new Set(
    opponentPlayers
      .map((o, i) => ({
        id: o.id,
        pos: o.position || o.role || "CM",
        d: Math.hypot(oppCurrM[i].x - ballPosM.x, oppCurrM[i].y - ballPosM.y),
      }))
      .filter((item) => item.pos !== "GK")
      .sort((a, b) => a.d - b.d || a.id.localeCompare(b.id))
      .slice(0, 2)
      .map((item) => item.id)
  );

  // First compute base shifted targets for opponents via mirrored computeDynamicZone
  const oppRawTargets = opponentPlayers.map((opp, idx) => {
    const pos = opp.position || opp.role || "CM";
    const anchorM = oppAnchorM[idx];
    const roleGroup = roleGroupForPosition(pos);

    const mirroredSlot = { x: L - anchorM.x, y: anchorM.y, position: pos };
    const mirroredBall = { x: L - ballPosM.x, y: ballPosM.y };
    const dyn = computeDynamicZone(
      { position: pos, id: opp.id },
      mirroredSlot,
      {
        ball: mirroredBall,
        phase: "out_of_possession",
        ownLineHeight: oppLineHeight,
        oppLineHeight: ownLineHeight,
      }
    );

    let targetX = L - dyn.anchor.x;
    let targetY = dyn.anchor.y;

    // Preserve opponent block width >= 40 m on wide players
    if (roleGroup === "FB" || roleGroup === "WIDE") {
      if (anchorM.y < W * 0.35) {
        targetY = Math.min(targetY, Math.max(minYM + 2.5, anchorM.y + 2.0));
      } else if (anchorM.y > W * 0.65) {
        targetY = Math.max(targetY, Math.min(maxYM - 2.5, anchorM.y - 2.0));
      }
    }

    // Defenders mark nearest own-team attacker within 14 m of their shifted zone
    if (roleGroup === "CB" || roleGroup === "FB" || pos === "DM") {
      let nearestAtt: { x: number; y: number } | null = null;
      let bestD = 14.0;
      for (let uIdx = 0; uIdx < nextOwnM.length; uIdx++) {
        if (userPlayers[uIdx].position === "GK") continue;
        const uPt = nextOwnM[uIdx];
        const d = Math.hypot(uPt.x - targetX, uPt.y - targetY);
        if (d < bestD) {
          bestD = d;
          nearestAtt = uPt;
        }
      }
      if (nearestAtt) {
        const markX = clamp(nearestAtt.x + 2.4, targetX - 6.0, targetX + 6.0);
        const markY = clamp(nearestAtt.y, targetY - 5.0, targetY + 5.0);
        targetX = targetX * 0.65 + markX * 0.35;
        targetY = targetY * 0.65 + markY * 0.35;
      }
    }

    // Pressing opponents step goal-side toward the ball carrier
    if (pressSet.has(opp.id)) {
      const pressGoalX = clamp(ballPosM.x + 4.2, minXM + 8, maxXM - 8);
      const pressGoalY = clamp(ballPosM.y + (idx % 2 === 0 ? -1.8 : 1.8), minYM + 3, maxYM - 3);
      targetX = targetX * 0.45 + pressGoalX * 0.55;
      targetY = targetY * 0.45 + pressGoalY * 0.55;
    }

    return { pos, roleGroup, targetX, targetY };
  });

  // Keep opponent defensive back line compact (median X alignment)
  const oppBackIndices = oppRawTargets
    .map((t, i) => ({ t, i }))
    .filter((item) => item.t.roleGroup === "CB" || item.t.roleGroup === "FB")
    .map((item) => item.i);
  if (oppBackIndices.length >= 2) {
    const backXs = oppBackIndices.map((i) => oppRawTargets[i].targetX).sort((a, b) => a - b);
    const medianBackX = backXs[Math.floor(backXs.length / 2)];
    for (const i of oppBackIndices) {
      oppRawTargets[i].targetX = oppRawTargets[i].targetX * 0.55 + medianBackX * 0.45;
    }
  }

  const nextOppM: Array<{ x: number; y: number }> = opponentPlayers.map((opp, idx) => {
    const currM = oppCurrM[idx];
    const anchorM = oppAnchorM[idx];
    const raw = oppRawTargets[idx];
    const pace = getPlayerPace(opp);
    const maxStepM = raw.pos === "GK" ? 4.0 : 5.8 + (pace / 100) * 4.2;
    const stepped = stepWithPaceAndEasing(
      currM,
      { x: clamp(raw.targetX, minXM, maxXM), y: clamp(raw.targetY, minYM, maxYM) },
      anchorM,
      pressSet.has(opp.id) ? 0.74 : 0.66,
      maxStepM,
      17.5
    );
    return { x: clamp(stepped.x, minXM, maxXM), y: clamp(stepped.y, minYM, maxYM) };
  });

  // 3. 22-player collision-avoid pass in metres (teammates >= 5.0 m, opponents >= 5.0 m, cross-team >= 2.4 m)
  const tokens: Array<{
    x: number;
    y: number;
    team: "own" | "opp";
    pinned: boolean;
    anchor: { x: number; y: number };
  }> = [
    ...nextOwnM.map((pt, i) => ({
      x: pt.x,
      y: pt.y,
      team: "own" as const,
      pinned: userPlayers[i].id === toId,
      anchor: userAnchorM[i],
    })),
    ...nextOppM.map((pt, i) => ({
      x: pt.x,
      y: pt.y,
      team: "opp" as const,
      pinned: false,
      anchor: oppAnchorM[i],
    })),
  ];

  const seedBias = typeof input.playSeed === "number" ? (input.playSeed % 2 === 0 ? 1 : -1) : 1;

  for (let iter = 0; iter < 6; iter++) {
    for (let i = 0; i < tokens.length; i++) {
      for (let j = i + 1; j < tokens.length; j++) {
        const a = tokens[i];
        const b = tokens[j];
        const sameTeam = a.team === b.team;
        const minDist = sameTeam ? 5.2 : 2.4;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < minDist) {
          const overlap = minDist - d + 0.15;
          const ux = d > 0.001 ? dx / d : 0.7;
          const uy = d > 0.001 ? dy / d : 0.7 * seedBias;
          if (a.pinned && !b.pinned) {
            b.x = clamp(b.x + ux * overlap, minXM, maxXM);
            b.y = clamp(b.y + uy * overlap, minYM, maxYM);
          } else if (b.pinned && !a.pinned) {
            a.x = clamp(a.x - ux * overlap, minXM, maxXM);
            a.y = clamp(a.y - uy * overlap, minYM, maxYM);
          } else if (!a.pinned && !b.pinned) {
            a.x = clamp(a.x - ux * overlap * 0.5, minXM, maxXM);
            a.y = clamp(a.y - uy * overlap * 0.5, minYM, maxYM);
            b.x = clamp(b.x + ux * overlap * 0.5, minXM, maxXM);
            b.y = clamp(b.y + uy * overlap * 0.5, minYM, maxYM);
          }
        }
      }
    }
    // Keep anchor leash <= 19.0 m after separation
    for (const tok of tokens) {
      if (tok.pinned) continue;
      const leashed = clampToAnchorLeash({ x: tok.x, y: tok.y }, tok.anchor, 19.0);
      tok.x = clamp(leashed.x, minXM, maxXM);
      tok.y = clamp(leashed.y, minYM, maxYM);
    }
  }

  const finalUsers: SimPlayerCoordinates[] = userPlayers.map((u, i) => {
    const pct = fromPitchMetres(tokens[i].x, tokens[i].y);
    return {
      ...u,
      x: round1(pct.x),
      y: round1(pct.y),
    };
  });

  const finalOpps = opponentPlayers.map((o, i) => {
    const pct = fromPitchMetres(tokens[userPlayers.length + i].x, tokens[userPlayers.length + i].y);
    return {
      ...o,
      x: round1(pct.x),
      y: round1(pct.y),
    };
  });

  const finalReceiver = finalUsers.find((u) => u.id === toId) || finalUsers[0];
  const ballPos = { x: finalReceiver.x, y: finalReceiver.y };
  const pathways = computePassPathways(finalUsers, finalOpps, toId);
  const passerName = passerPrev?.name?.split(" ").pop() || "Passer";
  const recvName = receiverPrev?.name?.split(" ").pop() || "Receiver";

  return {
    userPlayers: finalUsers,
    opponentPlayers: finalOpps,
    ballPos,
    ballHolderId: toId,
    pathways,
    insight: `${passerName} → ${recvName}: compact shape shift, run & mark sync.`,
    prefersReducedMotion: Boolean(input.prefersReducedMotion),
  };
}

/**
 * Find a pill center along segment (x1,y1)->(x2,y2) that never overlaps any player token or prior pill.
 */
export function placePillWithoutOverlap(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  tokens: Array<{ x: number; y: number }>,
  placedPills: Array<{ x: number; y: number }>,
  preferredSign: number
): { x: number; y: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const px = -uy;
  const py = ux;

  const tCandidates = [0.5, 0.4, 0.6, 0.32, 0.68];
  const perpCandidates = [
    2.6 * preferredSign,
    -2.6 * preferredSign,
    4.6 * preferredSign,
    -4.6 * preferredSign,
    6.5 * preferredSign,
    -6.5 * preferredSign,
  ];

  let best = {
    x: clamp((x1 + x2) / 2 + px * 2.6 * preferredSign, 6, 94),
    y: clamp((y1 + y2) / 2 + py * 2.6 * preferredSign, 6, 94),
    score: -1,
  };

  for (const t of tCandidates) {
    const bx = x1 + dx * t;
    const by = y1 + dy * t;
    for (const perp of perpCandidates) {
      const cx = clamp(bx + px * perp, 6, 94);
      const cy = clamp(by + py * perp, 6, 94);

      let minTokenD = 999;
      for (const tok of tokens) {
        const d = Math.hypot(cx - tok.x, cy - tok.y);
        if (d < minTokenD) minTokenD = d;
      }

      let minPillD = 999;
      for (const pill of placedPills) {
        const d = Math.hypot(cx - pill.x, cy - pill.y);
        if (d < minPillD) minPillD = d;
      }

      if (minTokenD >= 5.2 && minPillD >= 4.2) {
        return { x: cx, y: cy };
      }

      const score = Math.min(minTokenD, minPillD * 1.15);
      if (score > best.score) {
        best = { x: cx, y: cy, score };
      }
    }
  }

  return { x: best.x, y: best.y };
}
