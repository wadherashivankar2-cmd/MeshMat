export type LaneArrowKind = "primary" | "secondary" | "drag_preview";

export interface Point2D {
  x: number;
  y: number;
}

export interface LaneArrowGeometryInput {
  holder: Point2D;
  target: Point2D;
  tokenRadius: number;
  pitchWidthPx: number;
  kind: LaneArrowKind;
}

export interface LaneArrowGeometry {
  visible: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  shaftEndX: number;
  shaftEndY: number;
  headLength: number;
  headWidth: number;
  strokeWidth: number;
  headPoints: [Point2D, Point2D, Point2D] | [];
}

const TOKEN_EDGE_GAP_PX = 2;

export function computeLaneArrowStrokeWidth(kind: LaneArrowKind): number {
  return kind === "secondary" ? 1 : 1.5;
}

export function computeLaneArrowHeadSize(pitchWidthPx: number): {
  headLength: number;
  headWidth: number;
} {
  const safeWidth = Number.isFinite(pitchWidthPx) && pitchWidthPx > 0 ? pitchWidthPx : 1366;
  const headLength = Math.min(11, Math.max(7, 9 * (safeWidth / 1366)));
  const headWidth = headLength * (6 / 9);
  return { headLength, headWidth };
}

/**
 * Pure geometry for simulate pitch lane arrows in pixel space.
 * Shortens both ends by (tokenRadius + 2) px so shafts and tips sit cleanly
 * outside player tokens.
 */
export function computeLaneArrowGeometry(
  input: LaneArrowGeometryInput
): LaneArrowGeometry {
  const { holder, target, tokenRadius, pitchWidthPx, kind } = input;
  const strokeWidth = computeLaneArrowStrokeWidth(kind);
  const { headLength, headWidth } = computeLaneArrowHeadSize(pitchWidthPx);

  const dx = target.x - holder.x;
  const dy = target.y - holder.y;
  const dist = Math.hypot(dx, dy);

  if (!Number.isFinite(dist) || dist < 1e-6) {
    return {
      visible: false,
      x1: holder.x,
      y1: holder.y,
      x2: holder.x,
      y2: holder.y,
      shaftEndX: holder.x,
      shaftEndY: holder.y,
      headLength,
      headWidth,
      strokeWidth,
      headPoints: [],
    };
  }

  const ux = dx / dist;
  const uy = dy / dist;
  const desiredTrim = Math.max(0, tokenRadius) + TOKEN_EDGE_GAP_PX;
  const trim = dist > desiredTrim * 2 ? desiredTrim : Math.max(0, (dist - 2) / 2);

  const x1 = holder.x + ux * trim;
  const y1 = holder.y + uy * trim;
  const x2 = target.x - ux * trim;
  const y2 = target.y - uy * trim;

  const trimmedLen = Math.hypot(x2 - x1, y2 - y1);
  if (trimmedLen < 1) {
    return {
      visible: false,
      x1,
      y1,
      x2,
      y2,
      shaftEndX: x2,
      shaftEndY: y2,
      headLength,
      headWidth,
      strokeWidth,
      headPoints: [],
    };
  }

  const effectiveHeadLen = Math.min(headLength, trimmedLen);
  const baseX = x2 - ux * effectiveHeadLen;
  const baseY = y2 - uy * effectiveHeadLen;
  const perpX = -uy;
  const perpY = ux;
  const halfW = headWidth / 2;

  const tip: Point2D = { x: x2, y: y2 };
  const left: Point2D = { x: baseX + perpX * halfW, y: baseY + perpY * halfW };
  const right: Point2D = { x: baseX - perpX * halfW, y: baseY - perpY * halfW };

  return {
    visible: true,
    x1,
    y1,
    x2,
    y2,
    shaftEndX: baseX,
    shaftEndY: baseY,
    headLength,
    headWidth,
    strokeWidth,
    headPoints: [tip, left, right],
  };
}

export interface SvgLaneArrowResult {
  visible: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  shaftEndX: number;
  shaftEndY: number;
  strokeWidth: number;
  polygonPoints: string;
}

/**
 * Converts 0..100 SVG pitch coordinates to pixel space, computes arrow geometry,
 * and maps the shaft endpoints and polygon head vertices back to 0..100 SVG units.
 */
export function computeSvgLaneArrow(params: {
  fromPct: Point2D;
  targetPct: Point2D;
  pitchWidthPx: number;
  pitchHeightPx: number;
  isPortrait: boolean;
  kind: LaneArrowKind;
  trimTarget?: boolean;
}): SvgLaneArrowResult {
  const {
    fromPct,
    targetPct,
    pitchWidthPx,
    pitchHeightPx,
    isPortrait,
    kind,
    trimTarget = true,
  } = params;

  const wPx = pitchWidthPx > 0 ? pitchWidthPx : 821;
  const hPx = pitchHeightPx > 0 ? pitchHeightPx : 531;
  const scaleX = isPortrait ? hPx : wPx;
  const scaleY = isPortrait ? wPx : hPx;

  const tokenDiameterPx = Math.min(46, Math.max(24, 0.045 * wPx));
  const tokenRadiusPx = tokenDiameterPx / 2;

  const holderPx: Point2D = {
    x: (fromPct.x / 100) * scaleX,
    y: (fromPct.y / 100) * scaleY,
  };
  const targetPx: Point2D = {
    x: (targetPct.x / 100) * scaleX,
    y: (targetPct.y / 100) * scaleY,
  };

  // For drag preview to open space (not hovering a target), still trim at holder
  const geom = computeLaneArrowGeometry({
    holder: holderPx,
    target: targetPx,
    tokenRadius: trimTarget ? tokenRadiusPx : tokenRadiusPx,
    pitchWidthPx: wPx,
    kind,
  });

  const toSvgX = (px: number) => (px / scaleX) * 100;
  const toSvgY = (px: number) => (px / scaleY) * 100;

  const polygonPoints = geom.headPoints
    .map((pt) => `${toSvgX(pt.x).toFixed(3)},${toSvgY(pt.y).toFixed(3)}`)
    .join(" ");

  return {
    visible: geom.visible,
    x1: toSvgX(geom.x1),
    y1: toSvgY(geom.y1),
    x2: toSvgX(geom.x2),
    y2: toSvgY(geom.y2),
    shaftEndX: toSvgX(geom.shaftEndX),
    shaftEndY: toSvgY(geom.shaftEndY),
    strokeWidth: geom.strokeWidth,
    polygonPoints,
  };
}

