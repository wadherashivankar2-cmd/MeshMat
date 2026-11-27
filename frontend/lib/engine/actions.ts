import { z } from "zod";
import { ENGINE_CONFIG } from "./config";
import { effectiveAttributes } from "./effective";
import { buildZone } from "./positions";
import type {
  AttributeKey,
  AttributeMap,
  EnginePlayer,
  EngineResult,
  Zone,
  ZoneCoord,
} from "./types";

export type ActionType =
  | "pass"
  | "throughBall"
  | "longBall"
  | "cross"
  | "dribble"
  | "shot"
  | "freeKickShot"
  | "tackle"
  | "interception"
  | "press"
  | "save";

export interface PitchPlayer {
  player: EnginePlayer;
  x: number; // 0..105 metres
  y: number; // 0..68 metres
  zone?: ZoneCoord;
}

export interface ActionRatingValue {
  action: ActionType;
  rating: number; // 1..99
  actorAttributes: AttributeMap;
  receiverAttributes?: AttributeMap;
  receiverPressureTolerance?: number;
  pressureTolerance: number;
  zone: Zone;
}

const CoordsSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});

export function coordsToZone(x: number, y: number): Zone {
  const parsed = CoordsSchema.safeParse({ x, y });
  if (!parsed.success) {
    return buildZone(2, 2);
  }
  const clampedX = Math.max(0, Math.min(ENGINE_CONFIG.pitch.lengthM - 0.001, parsed.data.x));
  const clampedY = Math.max(0, Math.min(ENGINE_CONFIG.pitch.widthM - 0.001, parsed.data.y));
  const col = Math.floor(
    (clampedX / ENGINE_CONFIG.pitch.lengthM) * ENGINE_CONFIG.pitch.gridCols
  );
  const row = Math.floor(
    (clampedY / ENGINE_CONFIG.pitch.widthM) * ENGINE_CONFIG.pitch.gridRows
  );
  return buildZone(col, row);
}

export function resolvePitchPlayerZone(pp: PitchPlayer | unknown): {
  zone: Zone;
  x: number;
  y: number;
  warnings: string[];
} {
  if (!pp || typeof pp !== "object") {
    return {
      zone: buildZone(2, 2),
      x: ENGINE_CONFIG.pitch.lengthM / 2,
      y: ENGINE_CONFIG.pitch.widthM / 2,
      warnings: ["Invalid pitch player; fell back to pitch center."],
    };
  }
  const obj = pp as PitchPlayer;
  if (obj.zone) {
    return {
      zone: buildZone(obj.zone.col, obj.zone.row),
      x: Number.isFinite(obj.x) ? obj.x : ENGINE_CONFIG.pitch.lengthM / 2,
      y: Number.isFinite(obj.y) ? obj.y : ENGINE_CONFIG.pitch.widthM / 2,
      warnings: [],
    };
  }
  const x = Number.isFinite(obj.x) ? obj.x : ENGINE_CONFIG.pitch.lengthM / 2;
  const y = Number.isFinite(obj.y) ? obj.y : ENGINE_CONFIG.pitch.widthM / 2;
  const warnings =
    Number.isFinite(obj.x) && Number.isFinite(obj.y)
      ? []
      : ["Invalid player coordinates; fell back to pitch center."];
  return {
    zone: coordsToZone(x, y),
    x,
    y,
    warnings,
  };
}

export function rateAction(
  actorInput: PitchPlayer | EnginePlayer | unknown,
  actionInput: ActionType | unknown,
  receiverInput?: PitchPlayer | EnginePlayer | unknown
): EngineResult<ActionRatingValue> {
  const warnings: string[] = [];
  const validActions = Object.keys(ENGINE_CONFIG.actionWeights) as ActionType[];
  const action: ActionType =
    typeof actionInput === "string" &&
    (validActions as string[]).includes(actionInput)
      ? (actionInput as ActionType)
      : "pass";

  if (action !== actionInput) {
    warnings.push(`Unknown action "${String(actionInput)}"; fell back to pass.`);
  }

  const isPitchActor =
    actorInput !== null &&
    typeof actorInput === "object" &&
    "player" in (actorInput as Record<string, unknown>);

  const actorPlayer = isPitchActor
    ? (actorInput as PitchPlayer).player
    : actorInput;
  const actorLoc = isPitchActor
    ? resolvePitchPlayerZone(actorInput)
    : {
        zone: buildZone(2, 2),
        x: ENGINE_CONFIG.pitch.lengthM / 2,
        y: ENGINE_CONFIG.pitch.widthM / 2,
        warnings: [] as string[],
      };
  warnings.push(...actorLoc.warnings);

  const actorEff = effectiveAttributes(actorPlayer, actorLoc.zone);
  warnings.push(...actorEff.warnings);

  let receiverAttrs: AttributeMap | undefined;
  let receiverPressureTolerance: number | undefined;
  if (receiverInput !== undefined) {
    const isPitchRecv =
      receiverInput !== null &&
      typeof receiverInput === "object" &&
      "player" in (receiverInput as Record<string, unknown>);
    const recvPlayer = isPitchRecv
      ? (receiverInput as PitchPlayer).player
      : receiverInput;
    const recvLoc = isPitchRecv
      ? resolvePitchPlayerZone(receiverInput)
      : {
          zone: buildZone(3, 2),
          x: ENGINE_CONFIG.pitch.lengthM * 0.6,
          y: ENGINE_CONFIG.pitch.widthM / 2,
          warnings: [] as string[],
        };
    warnings.push(...recvLoc.warnings);
    const recvEff = effectiveAttributes(recvPlayer, recvLoc.zone);
    warnings.push(...recvEff.warnings);
    receiverAttrs = recvEff.value.attributes;
    receiverPressureTolerance = recvEff.value.pressureTolerance;
  }

  const weights = ENGINE_CONFIG.actionWeights[action] ?? {};
  let sum = 0;
  let totalWeight = 0;

  for (const [k, w] of Object.entries(weights)) {
    if (typeof w !== "number" || w <= 0) continue;
    const key = k as AttributeKey;
    // For throughBall, pace weight uses the receiver's pace when available
    const attrVal =
      action === "throughBall" && key === "pace" && receiverAttrs
        ? receiverAttrs.pace
        : actorEff.value.attributes[key];
    sum += attrVal * w;
    totalWeight += w;
  }

  const rawRating = totalWeight > 0 ? sum / totalWeight : 50;
  const rating = Math.max(
    ENGINE_CONFIG.attributes.min,
    Math.min(ENGINE_CONFIG.attributes.max, rawRating)
  );

  return {
    value: {
      action,
      rating,
      actorAttributes: actorEff.value.attributes,
      receiverAttributes: receiverAttrs,
      receiverPressureTolerance,
      pressureTolerance: actorEff.value.pressureTolerance,
      zone: actorLoc.zone,
    },
    warnings,
  };
}
