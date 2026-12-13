import { getFormatConfig, normalizeMatchFormat, type MatchFormat } from "./formats";

export const LINEUP_CARD_WIDTH = 1080;
export const LINEUP_CARD_HEIGHT = 1350;

export interface LineupCardPlayer {
  slotLabel: string;
  name: string;
  number?: number;
  position?: string;
  /** Logical landscape X (0 = own goal, 100 = opponent goal) */
  x: number;
  /** Logical landscape Y (0 = left touchline, 100 = right touchline) */
  y: number;
  isCaptain?: boolean;
  isViceCaptain?: boolean;
}

export interface LineupCardInput {
  teamName: string;
  matchFormat?: string | MatchFormat;
  formationName?: string;
  players: LineupCardPlayer[];
  benchCount?: number;
  teamCode?: string;
  dateLabel?: string;
}

const SANS_FONT =
  'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const MONO_FONT =
  'ui-monospace, "Cascadia Mono", "Segoe UI Mono", Consolas, Monaco, monospace';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fillStyle: string,
  strokeStyle?: string,
  lineWidth = 2
): void {
  ctx.save();
  roundedRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fillStyle;
  ctx.fill();
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
  ctx.restore();
}

function getShortDisplayName(fullName: string): string {
  const trimmed = fullName.trim();
  if (!trimmed) return "Player";
  const parts = trimmed.split(/\s+/);
  const candidate = parts.length > 1 ? parts[parts.length - 1] : parts[0];
  return candidate.length > 14 ? `${candidate.slice(0, 13)}…` : candidate;
}

function slugifyTeamName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return slug || "team";
}

function drawPortraitPitchMarkings(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pw: number,
  ph: number,
  format: MatchFormat
): void {
  const cfg = getFormatConfig(format);
  const pitchW = cfg.pitchWidthM;
  const pitchL = cfg.pitchLengthM;
  // Scale meters to pixels (portrait: width = pitchW, height = pitchL)
  const mx = (meters: number) => (meters / pitchW) * pw;
  const my = (meters: number) => (meters / pitchL) * ph;

  ctx.save();
  roundedRectPath(ctx, px, py, pw, ph, 22);
  ctx.clip();

  // Base turf + alternating horizontal mown stripes (across pitch length)
  const stripeCount = format === "5v5" || format === "7v7" ? 8 : 10;
  const stripeH = ph / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#0F4429" : "#145333";
    ctx.fillRect(px, py + i * stripeH, pw, stripeH + 0.5);
  }

  // Subtle ambient vignette inside turf for crisp white-line contrast
  const grad = ctx.createRadialGradient(
    px + pw / 2,
    py + ph / 2,
    pw * 0.15,
    px + pw / 2,
    py + ph / 2,
    ph * 0.72
  );
  grad.addColorStop(0, "rgba(16, 185, 129, 0.06)");
  grad.addColorStop(1, "rgba(2, 6, 23, 0.24)");
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, pw, ph);

  const lineColor = "rgba(255, 255, 255, 0.88)";
  ctx.strokeStyle = lineColor;
  ctx.fillStyle = lineColor;
  ctx.lineWidth = 3;

  // Outer pitch boundary (inset 6px so lines stay sharp inside clip)
  const bx = px + 6;
  const by = py + 6;
  const bw = pw - 12;
  const bh = ph - 12;
  ctx.strokeRect(bx, by, bw, bh);

  // Halfway line
  const midX = bx + bw / 2;
  const midY = by + bh / 2;
  ctx.beginPath();
  ctx.moveTo(bx, midY);
  ctx.lineTo(bx + bw, midY);
  ctx.stroke();

  // Center circle & spot scaled to format
  const centerRadiusM =
    format === "5v5" ? 3 : format === "7v7" ? 5.5 : format === "9v9" ? 7.5 : 9.15;
  ctx.beginPath();
  ctx.arc(midX, midY, mx(centerRadiusM), 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(midX, midY, 5, 0, Math.PI * 2);
  ctx.fill();

  // Format-specific penalty markings (top = opponent goal, bottom = own goal)
  if (format === "5v5") {
    const arcR = mx(6);
    ctx.beginPath();
    ctx.arc(midX, by, arcR, 0, Math.PI, false);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(midX, by + bh, arcR, Math.PI, Math.PI * 2, false);
    ctx.stroke();

    // 6m & 10m futsal penalty spots
    for (const spotDist of [6, 10]) {
      ctx.beginPath();
      ctx.arc(midX, by + my(spotDist), 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(midX, by + bh - my(spotDist), 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (format === "7v7") {
    const boxW = mx(22);
    const boxH = my(10);
    ctx.strokeRect(midX - boxW / 2, by, boxW, boxH);
    ctx.strokeRect(midX - boxW / 2, by + bh - boxH, boxW, boxH);

    // Retreat lines (25% / 75%)
    ctx.save();
    ctx.setLineDash([12, 10]);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 2;
    for (const frac of [0.25, 0.75]) {
      ctx.beginPath();
      ctx.moveTo(bx, by + bh * frac);
      ctx.lineTo(bx + bw, by + bh * frac);
      ctx.stroke();
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(midX, by + my(7.5), 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(midX, by + bh - my(7.5), 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (format === "9v9") {
    const boxW = mx(32);
    const boxH = my(13);
    const sixW = mx(14);
    const sixH = my(4.5);
    ctx.strokeRect(midX - boxW / 2, by, boxW, boxH);
    ctx.strokeRect(midX - boxW / 2, by + bh - boxH, boxW, boxH);
    ctx.strokeRect(midX - sixW / 2, by, sixW, sixH);
    ctx.strokeRect(midX - sixW / 2, by + bh - sixH, sixW, sixH);

    // Final-third dashed offside lines
    ctx.save();
    ctx.setLineDash([14, 12]);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 2;
    for (const frac of [1 / 3, 2 / 3]) {
      ctx.beginPath();
      ctx.moveTo(bx, by + bh * frac);
      ctx.lineTo(bx + bw, by + bh * frac);
      ctx.stroke();
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(midX, by + my(9.5), 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(midX, by + bh - my(9.5), 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 11v11 full markings
    const boxW = mx(40.32);
    const boxH = my(16.5);
    const sixW = mx(18.32);
    const sixH = my(5.5);
    const penDist = my(11);
    const arcR = mx(9.15);

    ctx.strokeRect(midX - boxW / 2, by, boxW, boxH);
    ctx.strokeRect(midX - boxW / 2, by + bh - boxH, boxW, boxH);
    ctx.strokeRect(midX - sixW / 2, by, sixW, sixH);
    ctx.strokeRect(midX - sixW / 2, by + bh - sixH, sixW, sixH);

    // Penalty spots
    ctx.beginPath();
    ctx.arc(midX, by + penDist, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(midX, by + bh - penDist, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Penalty arcs outside 18-yard boxes
    const dyRatio = clamp((boxH - penDist) / Math.max(1, arcR), -1, 1);
    const theta = Math.acos(dyRatio);
    ctx.beginPath();
    ctx.arc(midX, by + penDist, arcR, Math.PI / 2 - theta, Math.PI / 2 + theta, false);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(
      midX,
      by + bh - penDist,
      arcR,
      (3 * Math.PI) / 2 - theta,
      (3 * Math.PI) / 2 + theta,
      false
    );
    ctx.stroke();
  }

  // Corner arcs
  const cornerR = mx(2);
  const corners: Array<[number, number, number, number]> = [
    [bx, by, 0, Math.PI / 2],
    [bx + bw, by, Math.PI / 2, Math.PI],
    [bx + bw, by + bh, Math.PI, (3 * Math.PI) / 2],
    [bx, by + bh, (3 * Math.PI) / 2, Math.PI * 2],
  ];
  for (const [cx, cy, a0, a1] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, cornerR, a0, a1);
    ctx.stroke();
  }

  // Subtle goal mouth indicators
  const goalW = format === "5v5" ? mx(3.2) : format === "7v7" ? mx(5) : mx(7.32);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
  ctx.beginPath();
  ctx.moveTo(midX - goalW / 2, by);
  ctx.lineTo(midX + goalW / 2, by);
  ctx.moveTo(midX - goalW / 2, by + bh);
  ctx.lineTo(midX + goalW / 2, by + bh);
  ctx.stroke();

  ctx.restore();

  // Crisp outer pitch frame border
  ctx.save();
  roundedRectPath(ctx, px, py, pw, ph, 22);
  ctx.strokeStyle = "rgba(167, 243, 208, 0.35)";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

function drawPlayerToken(
  ctx: CanvasRenderingContext2D,
  player: LineupCardPlayer,
  cx: number,
  cy: number,
  format: MatchFormat
): void {
  const isGk =
    player.slotLabel.toUpperCase() === "GK" ||
    player.position?.toUpperCase() === "GK";
  const r = format === "5v5" || format === "7v7" ? 36 : 31;

  ctx.save();
  // Drop shadow under jersey disc
  ctx.shadowColor = "rgba(2, 6, 23, 0.65)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = isGk ? "#F59E0B" : "#0F172A";
  ctx.fill();

  // Clear shadow before borders and text
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.lineWidth = 4.5;
  ctx.strokeStyle = player.isCaptain
    ? "#FBBF24"
    : isGk
      ? "#FEF3C7"
      : "#10B981";
  ctx.stroke();

  // Shirt number inside circle
  const numLabel =
    typeof player.number === "number" && player.number > 0
      ? String(player.number)
      : player.slotLabel.slice(0, 3).toUpperCase();
  ctx.fillStyle = isGk ? "#020617" : "#FFFFFF";
  ctx.font = `900 ${r >= 34 ? 26 : 23}px ${MONO_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(numLabel, cx, cy + 1);

  // Captain / Vice-captain armband badge
  if (player.isCaptain || player.isViceCaptain) {
    const tag = player.isCaptain ? "C" : "VC";
    const bx = cx + r * 0.72;
    const by = cy - r * 0.72;
    const br = player.isCaptain ? 13 : 15;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fillStyle = player.isCaptain ? "#FBBF24" : "#F8FAFC";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#020617";
    ctx.stroke();

    ctx.fillStyle = "#020617";
    ctx.font = `900 ${player.isCaptain ? 14 : 12}px ${MONO_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tag, bx, by + 0.5);
  }

  // Name plate pill below token
  const shortName = getShortDisplayName(player.name);
  ctx.font = `800 21px ${SANS_FONT}`;
  const textWidth = ctx.measureText(shortName).width;
  const plateW = Math.max(88, Math.min(180, textWidth + 24));
  const plateH = 32;
  const plateX = cx - plateW / 2;
  const plateY = cy + r + 8;

  fillRoundedRect(
    ctx,
    plateX,
    plateY,
    plateW,
    plateH,
    8,
    "rgba(2, 6, 23, 0.9)",
    isGk ? "rgba(251, 191, 36, 0.55)" : "rgba(52, 211, 153, 0.5)",
    1.5
  );

  ctx.fillStyle = "#F8FAFC";
  ctx.font = `800 20px ${SANS_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(shortName, cx, plateY + plateH / 2 + 0.5, plateW - 12);

  ctx.restore();
}

export function renderLineupCardToCanvas(
  canvas: HTMLCanvasElement,
  input: LineupCardInput
): boolean {
  canvas.width = LINEUP_CARD_WIDTH;
  canvas.height = LINEUP_CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;

  const format = normalizeMatchFormat(input.matchFormat);
  const cfg = getFormatConfig(format);
  const teamName = (input.teamName || "MeshMat FC").trim();
  const formation = (input.formationName || cfg.defaultFormationId).trim();

  // 1. Rich high-contrast stadium slate background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, LINEUP_CARD_HEIGHT);
  bgGrad.addColorStop(0, "#05140C");
  bgGrad.addColorStop(0.55, "#081C12");
  bgGrad.addColorStop(1, "#04080D");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, LINEUP_CARD_WIDTH, LINEUP_CARD_HEIGHT);

  // Top emerald accent bar
  ctx.fillStyle = "#10B981";
  ctx.fillRect(0, 0, LINEUP_CARD_WIDTH, 8);

  // 2. Header (Team Name, Format Badge, Active Formation Badge)
  const padX = 56;
  ctx.textBaseline = "middle";

  // Eyebrow label
  ctx.fillStyle = "#34D399";
  ctx.font = `800 20px ${MONO_FONT}`;
  ctx.textAlign = "left";
  ctx.fillText("MATCHDAY LINEUP", padX, 54);

  // Format + Formation badges on the right
  ctx.font = `900 24px ${MONO_FONT}`;
  const fmtText = cfg.label;
  const fmtBadgeW = Math.max(88, ctx.measureText(fmtText).width + 32);

  ctx.font = `800 22px ${MONO_FONT}`;
  const formText = formation.length > 20 ? `${formation.slice(0, 19)}…` : formation;
  const formBadgeW = Math.max(120, Math.min(340, ctx.measureText(formText).width + 36));

  const badgeH = 52;
  const badgeY = 74;
  const formBadgeX = LINEUP_CARD_WIDTH - padX - formBadgeW;
  const fmtBadgeX = formBadgeX - 14 - fmtBadgeW;

  // Format badge (bright emerald with dark ink)
  fillRoundedRect(ctx, fmtBadgeX, badgeY, fmtBadgeW, badgeH, 10, "#10B981");
  ctx.fillStyle = "#020617";
  ctx.font = `900 24px ${MONO_FONT}`;
  ctx.textAlign = "center";
  ctx.fillText(fmtText, fmtBadgeX + fmtBadgeW / 2, badgeY + badgeH / 2 + 1);

  // Formation badge (dark slate with emerald border)
  fillRoundedRect(
    ctx,
    formBadgeX,
    badgeY,
    formBadgeW,
    badgeH,
    10,
    "#0F172A",
    "#34D399",
    2.5
  );
  ctx.fillStyle = "#F8FAFC";
  ctx.font = `800 22px ${MONO_FONT}`;
  ctx.textAlign = "center";
  ctx.fillText(
    formText,
    formBadgeX + formBadgeW / 2,
    badgeY + badgeH / 2 + 1,
    formBadgeW - 20
  );

  // Team Name (left of badges)
  const maxTeamWidth = Math.max(260, fmtBadgeX - padX - 24);
  let teamFontSize = 46;
  ctx.font = `900 ${teamFontSize}px ${SANS_FONT}`;
  while (teamFontSize > 28 && ctx.measureText(teamName).width > maxTeamWidth) {
    teamFontSize -= 2;
    ctx.font = `900 ${teamFontSize}px ${SANS_FONT}`;
  }
  ctx.fillStyle = "#F8FAFC";
  ctx.textAlign = "left";
  ctx.fillText(teamName, padX, 106, maxTeamWidth);

  // Subtle header divider
  ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
  ctx.fillRect(padX, 158, LINEUP_CARD_WIDTH - padX * 2, 2);

  // 3. Scaled Portrait Pitch Frame (y = 182 .. 1202)
  const frameX = padX;
  const frameY = 182;
  const frameW = LINEUP_CARD_WIDTH - padX * 2;
  const frameH = 1020;

  const pitchRatio = cfg.pitchWidthM / cfg.pitchLengthM;
  let pitchDrawW = frameW;
  let pitchDrawH = Math.round(frameW / pitchRatio);
  if (pitchDrawH > frameH) {
    pitchDrawH = frameH;
    pitchDrawW = Math.round(frameH * pitchRatio);
  }
  const pitchX = frameX + Math.round((frameW - pitchDrawW) / 2);
  const pitchY = frameY + Math.round((frameH - pitchDrawH) / 2);

  drawPortraitPitchMarkings(ctx, pitchX, pitchY, pitchDrawW, pitchDrawH, format);

  // 4. Player Tokens positioned at exact portrait coordinates
  //    Portrait mapping matches pitch-utils.ts: portraitX = y, portraitY = 100 - x
  for (const player of input.players) {
    const normX = clamp(player.y, 6, 94) / 100;
    const normY = clamp(100 - player.x, 6, 94) / 100;
    const px = pitchX + 14 + normX * (pitchDrawW - 28);
    const py = pitchY + 14 + normY * (pitchDrawH - 36);
    drawPlayerToken(ctx, player, px, py, format);
  }

  // 5. Clean Footer with Invite Code & mesh-mat.vercel.app
  const footerY = 1230;
  ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
  ctx.fillRect(padX, footerY, LINEUP_CARD_WIDTH - padX * 2, 2);

  const code = input.teamCode?.trim().toUpperCase();
  const joinLabel = code ? `Join: ${code}` : "Join on MeshMat";
  ctx.font = `900 24px ${MONO_FONT}`;
  const joinBadgeW = Math.max(200, ctx.measureText(joinLabel).width + 40);
  fillRoundedRect(
    ctx,
    padX,
    footerY + 28,
    joinBadgeW,
    56,
    12,
    "#064E3B",
    "#34D399",
    2.5
  );
  ctx.fillStyle = "#ECFDF5";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(joinLabel, padX + joinBadgeW / 2, footerY + 56);

  // Right side: mesh-mat.vercel.app
  ctx.textAlign = "right";
  ctx.fillStyle = "#F8FAFC";
  ctx.font = `800 26px ${SANS_FONT}`;
  ctx.fillText("mesh-mat.vercel.app", LINEUP_CARD_WIDTH - padX, footerY + 46);

  const subMetaParts = [`${input.players.length}/${cfg.playerCount} XI`];
  if (typeof input.benchCount === "number" && input.benchCount > 0) {
    subMetaParts.push(`${input.benchCount} Subs`);
  }
  ctx.fillStyle = "#94A3B8";
  ctx.font = `700 20px ${MONO_FONT}`;
  ctx.fillText(subMetaParts.join(" • "), LINEUP_CARD_WIDTH - padX, footerY + 78);

  return true;
}

export async function generateLineupCardPngBlob(
  input: LineupCardInput
): Promise<Blob | null> {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  const ok = renderLineupCardToCanvas(canvas, input);
  if (!ok) return null;

  return new Promise<Blob | null>((resolve) => {
    if (typeof canvas.toBlob === "function") {
      canvas.toBlob((blob) => resolve(blob), "image/png");
      return;
    }
    try {
      const dataUrl = canvas.toDataURL("image/png");
      const base64 = dataUrl.split(",")[1];
      if (!base64) {
        resolve(null);
        return;
      }
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      resolve(new Blob([bytes], { type: "image/png" }));
    } catch {
      resolve(null);
    }
  });
}

export async function exportLineupCardPng(
  input: LineupCardInput
): Promise<boolean> {
  const blob = await generateLineupCardPngBlob(input);
  if (!blob) return false;

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `meshmat-lineup-${slugifyTeamName(input.teamName)}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
