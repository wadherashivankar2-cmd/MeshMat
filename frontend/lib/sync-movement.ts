import type { SimPlayerCoordinates, TacticalPathway, PathwayRiskLevel } from "./api";

export interface SyncStepInput {
  userPlayers: SimPlayerCoordinates[];
  opponentPlayers: any[];
  userAnchors: Array<{ id: string; x: number; y: number }>;
  oppAnchors: Array<{ id: string; x: number; y: number }>;
  fromId: string;
  toId: string;
  passMode?: "pass" | "through_ball";
  playstyle?: string;
}

export interface SyncStepOutput {
  userPlayers: SimPlayerCoordinates[];
  opponentPlayers: any[];
  ballPos: { x: number; y: number };
  ballHolderId: string;
  pathways: TacticalPathway[];
  insight: string;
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

export function computeSynchronizedStep(input: SyncStepInput): SyncStepOutput {
  const { userPlayers, opponentPlayers, userAnchors, oppAnchors, fromId, toId } = input;
  const receiverPrev = userPlayers.find((p) => p.id === toId) || userPlayers[0];
  const passerPrev = userPlayers.find((p) => p.id === fromId);

  const ballPos = {
    x: round1(receiverPrev.x),
    y: round1(receiverPrev.y),
  };

  // 1. Block shift: ~35% of ball's offset from pitch center (50, 50)
  const offsetX = ballPos.x - 50;
  const offsetY = ballPos.y - 50;
  const shiftX = offsetX * 0.35;
  const shiftY = offsetY * 0.35;

  // Identify nearest 2 non-GK teammates (excluding receiver & passer) for angled support runs
  const supportCandidates = userPlayers
    .filter((p) => p.id !== toId && p.id !== fromId && p.position !== "GK")
    .map((p) => ({ id: p.id, d: Math.hypot(p.x - ballPos.x, p.y - ballPos.y) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 2)
    .map((c) => c.id);

  // Identify nearest 2 non-GK opponents to press the ball carrier
  const pressCandidates = opponentPlayers
    .filter((o) => o.position !== "GK")
    .map((o) => ({ id: o.id, d: Math.hypot(o.x - ballPos.x, o.y - ballPos.y) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 2)
    .map((c) => c.id);

  // 2. Compute target positions for own team
  const nextUsers: SimPlayerCoordinates[] = userPlayers.map((p, idx) => {
    // Receiver stays put
    if (p.id === toId) {
      return { ...p, x: receiverPrev.x, y: receiverPrev.y };
    }

    const anchor = userAnchors.find((a) => a.id === p.id) || userAnchors[idx] || p;

    if (p.position === "GK") {
      // GK shifts subtly with ball while guarding goal
      const gx = clamp(anchor.x + shiftX * 0.25, 5, 18);
      const gy = clamp(anchor.y + shiftY * 0.35, 34, 66);
      return { ...p, x: round1(gx), y: round1(gy) };
    }

    // Passer moves toward open space (away from nearest opponent, slightly forward/angled)
    if (p.id === fromId && passerPrev) {
      let nearestOppX = ballPos.x + 8;
      let nearestOppY = ballPos.y;
      let bestOppD = 999;
      for (const opp of opponentPlayers) {
        const d = Math.hypot(opp.x - passerPrev.x, opp.y - passerPrev.y);
        if (d < bestOppD) {
          bestOppD = d;
          nearestOppX = opp.x;
          nearestOppY = opp.y;
        }
      }
      const awayY = passerPrev.y >= nearestOppY ? 1 : -1;
      const spaceX = clamp(passerPrev.x + (passerPrev.x < 70 ? 7.5 : -4.5), 8, 92);
      const spaceY = clamp(passerPrev.y + awayY * 8.5, 8, 92);
      return { ...p, x: round1(spaceX), y: round1(spaceY) };
    }

    // Nearest 2 teammates make angled support runs around the ball carrier
    const supportIdx = supportCandidates.indexOf(p.id);
    if (supportIdx !== -1) {
      const centerSign = ballPos.y >= 50 ? -1 : 1;
      const angleOffsetX = supportIdx === 0 ? 10 : -5;
      const angleOffsetY = supportIdx === 0 ? centerSign * 11 : -centerSign * 10;
      const sx = clamp(ballPos.x + angleOffsetX, 8, 94);
      const sy = clamp(ballPos.y + angleOffsetY, 8, 92);
      // Blend 65% from current position toward support spot for natural stride
      return {
        ...p,
        x: round1(clamp(p.x + (sx - p.x) * 0.65, 6, 94)),
        y: round1(clamp(p.y + (sy - p.y) * 0.65, 6, 94)),
      };
    }

    // Remaining teammates: team block shifts ~35% toward ball offset + line compression toward ball
    const shiftedX = anchor.x + shiftX;
    const shiftedY = anchor.y + shiftY;
    const compressedX = shiftedX + (ballPos.x - shiftedX) * 0.14;
    const compressedY = shiftedY + (ballPos.y - shiftedY) * 0.16;
    return {
      ...p,
      x: round1(clamp(compressedX, 6, 94)),
      y: round1(clamp(compressedY, 6, 92)),
    };
  });

  // 3. Compute target positions for opponents
  const nextOpps = opponentPlayers.map((opp, idx) => {
    const anchor = oppAnchors.find((a) => a.id === opp.id) || oppAnchors[idx] || opp;

    if (opp.position === "GK") {
      const gx = clamp(anchor.x + shiftX * 0.2, 82, 95);
      const gy = clamp(anchor.y + shiftY * 0.35, 34, 66);
      return { ...opp, x: round1(gx), y: round1(gy) };
    }

    const pressIdx = pressCandidates.indexOf(opp.id);
    if (pressIdx !== -1) {
      // Press the ball carrier from goal-side (+4 x) and slight lateral stagger
      const targetPressX = clamp(ballPos.x + (pressIdx === 0 ? 4.2 : 7.5), 10, 94);
      const targetPressY = clamp(ballPos.y + (pressIdx === 0 ? -2.2 : 4.5), 7, 93);
      return {
        ...opp,
        x: round1(clamp(opp.x + (targetPressX - opp.x) * 0.72, 6, 94)),
        y: round1(clamp(opp.y + (targetPressY - opp.y) * 0.72, 6, 93)),
      };
    }

    // Remaining opponents: block shifts ~35% toward ball offset + compress lines toward ball
    const shiftedX = anchor.x + shiftX;
    const shiftedY = anchor.y + shiftY;
    const compressedX = shiftedX + (ballPos.x - shiftedX) * 0.16;
    const compressedY = shiftedY + (ballPos.y - shiftedY) * 0.18;
    return {
      ...opp,
      x: round1(clamp(compressedX, 8, 94)),
      y: round1(clamp(compressedY, 6, 92)),
    };
  });

  // 4. Enforce minimum spacing between all 22 players while keeping receiver pinned
  const allTokens: Array<{ x: number; y: number; pinned: boolean }> = [
    ...nextUsers.map((u) => ({ x: u.x, y: u.y, pinned: u.id === toId })),
    ...nextOpps.map((o) => ({ x: o.x, y: o.y, pinned: false })),
  ];

  const minSpacing = 5.0;
  for (let iter = 0; iter < 4; iter++) {
    for (let i = 0; i < allTokens.length; i++) {
      for (let j = i + 1; j < allTokens.length; j++) {
        const a = allTokens[i];
        const b = allTokens[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < minSpacing) {
          const overlap = minSpacing - d + 0.2;
          const ux = d > 0.001 ? dx / d : 1;
          const uy = d > 0.001 ? dy / d : 0;
          if (a.pinned && !b.pinned) {
            b.x = clamp(b.x + ux * overlap, 5, 95);
            b.y = clamp(b.y + uy * overlap, 5, 95);
          } else if (b.pinned && !a.pinned) {
            a.x = clamp(a.x - ux * overlap, 5, 95);
            a.y = clamp(a.y - uy * overlap, 5, 95);
          } else if (!a.pinned && !b.pinned) {
            a.x = clamp(a.x - ux * overlap * 0.5, 5, 95);
            a.y = clamp(a.y - uy * overlap * 0.5, 5, 95);
            b.x = clamp(b.x + ux * overlap * 0.5, 5, 95);
            b.y = clamp(b.y + uy * overlap * 0.5, 5, 95);
          }
        }
      }
    }
  }

  const finalUsers = nextUsers.map((u, i) => ({
    ...u,
    x: u.id === toId ? receiverPrev.x : round1(allTokens[i].x),
    y: u.id === toId ? receiverPrev.y : round1(allTokens[i].y),
  }));
  const finalOpps = nextOpps.map((o, i) => ({
    ...o,
    x: round1(allTokens[nextUsers.length + i].x),
    y: round1(allTokens[nextUsers.length + i].y),
  }));

  const pathways = computePassPathways(finalUsers, finalOpps, toId);
  const passerName = passerPrev?.name?.split(" ").pop() || "Passer";
  const recvName = receiverPrev?.name?.split(" ").pop() || "Receiver";

  return {
    userPlayers: finalUsers,
    opponentPlayers: finalOpps,
    ballPos,
    ballHolderId: toId,
    pathways,
    insight: `${passerName} → ${recvName}: block shifted, 2 pressing, 2 supporting.`,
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
