import type { PassEvaluation } from "@/lib/engine";
import {
  evaluateAllTeammatePassOptions,
  type PassOptionContextInput,
  type ResolvedPassOption,
  type UiPassMode,
} from "./passMode";

export interface SecondaryLaneOption {
  targetId: string;
  targetName: string;
  fromId: string;
  passMode: UiPassMode;
  evaluation: PassEvaluation;
  chancePct: number;
  distancePct: number;
}

export interface SelectSecondaryLanesInput {
  userPlayers: Array<{ id: string; name?: string; x: number; y: number }>;
  fromId: string;
  primaryTargetIds: ReadonlySet<string>;
  isMobile: boolean;
  showAll: boolean;
  getOption: (targetId: string) => ResolvedPassOption | undefined;
}

const DEFAULT_ASTRAY_TEMPLATE =
  "Pass went astray — {name} picked up the loose ball — {from} → {to} ({chance}%)";

export function selectSecondaryLanes(
  input: SelectSecondaryLanesInput
): SecondaryLaneOption[] {
  const { userPlayers, fromId, primaryTargetIds, isMobile, showAll, getOption } = input;
  const holder = userPlayers.find((p) => p.id === fromId);
  if (!holder) return [];

  let warned = false;
  const candidates: SecondaryLaneOption[] = [];

  for (const mate of userPlayers) {
    if (mate.id === fromId || primaryTargetIds.has(mate.id)) continue;

    let opt: ResolvedPassOption | undefined;
    try {
      opt = getOption(mate.id);
    } catch (err) {
      if (!warned) {
        console.warn("[secondaryLanes] failed to evaluate teammate option", mate.id, err);
        warned = true;
      }
      continue;
    }

    if (!opt || !opt.evaluation.unlocked) continue;

    const distancePct = Math.hypot(mate.x - holder.x, mate.y - holder.y);
    candidates.push({
      targetId: mate.id,
      targetName: mate.name || "Teammate",
      fromId,
      passMode: opt.passMode,
      evaluation: opt.evaluation,
      chancePct: opt.chancePct,
      distancePct,
    });
  }

  candidates.sort((a, b) => {
    if (Math.abs(a.distancePct - b.distancePct) > 1e-6) {
      return a.distancePct - b.distancePct;
    }
    if (b.chancePct !== a.chancePct) {
      return b.chancePct - a.chancePct;
    }
    return a.targetId.localeCompare(b.targetId);
  });

  if (showAll) return candidates;
  const cap = isMobile ? 2 : 3;
  return candidates.slice(0, cap);
}

export function computeSecondaryLanesFromContext(
  input: PassOptionContextInput & {
    userPlayers: Array<{ id: string; name?: string; x: number; y: number }>;
    primaryTargetIds: ReadonlySet<string>;
    isMobile: boolean;
    showAll: boolean;
  }
): SecondaryLaneOption[] {
  let optionsMap: Map<string, ResolvedPassOption>;
  try {
    optionsMap = evaluateAllTeammatePassOptions(input);
  } catch (err) {
    console.warn("[secondaryLanes] failed to evaluate all teammate options", err);
    return [];
  }

  return selectSecondaryLanes({
    userPlayers: input.userPlayers,
    fromId: input.fromId,
    primaryTargetIds: input.primaryTargetIds,
    isMobile: input.isMobile,
    showAll: input.showAll,
    getOption: (id) => optionsMap.get(id),
  });
}

export interface PossessionLostBodyInput {
  interceptorName: string;
  fromName: string;
  toName: string;
  chancePct: number;
  onLane?: boolean;
  astrayTemplate?: string;
}

export function formatPossessionLostBody({
  interceptorName,
  fromName,
  toName,
  chancePct,
  onLane = true,
  astrayTemplate,
}: PossessionLostBodyInput): string {
  if (onLane !== false) {
    return `${interceptorName} won the ball — ${fromName} → ${toName} (${chancePct}%)`;
  }
  const tpl = astrayTemplate || DEFAULT_ASTRAY_TEMPLATE;
  return tpl
    .replace("{name}", interceptorName)
    .replace("{from}", fromName)
    .replace("{to}", toName)
    .replace("{chance}", String(chancePct));
}
