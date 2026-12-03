export interface ReceiptStarter {
  slotLabel: string;
  number?: number;
  name: string;
  x: number;
  y: number;
  isCaptain?: boolean;
  isViceCaptain?: boolean;
}

export interface ReceiptBenchPlayer {
  number?: number;
  name: string;
  position?: string;
}

export interface SquadReceiptInput {
  teamName: string;
  formationName: string;
  dateLabel?: string;
  starters: ReceiptStarter[];
  bench: ReceiptBenchPlayer[];
}

const MONO_FONT =
  'ui-monospace, "Cascadia Mono", "Segoe UI Mono", Consolas, Monaco, monospace';
const SANS_FONT =
  'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

function drawDashedDivider(
  ctx: CanvasRenderingContext2D,
  y: number,
  xStart: number,
  xEnd: number
) {
  ctx.save();
  ctx.strokeStyle = "#CBD5E1";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(xStart, y);
  ctx.lineTo(xEnd, y);
  ctx.stroke();
  ctx.restore();
}

function drawPitchDiagram(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  starters: ReceiptStarter[]
) {
  ctx.save();
  // Turf background
  ctx.fillStyle = "#14532D";
  ctx.fillRect(x, y, w, h);

  // Subtle turf stripes
  ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
  const stripeCount = 6;
  const stripeH = h / stripeCount;
  for (let i = 0; i < stripeCount; i += 2) {
    ctx.fillRect(x, y + i * stripeH, w, stripeH);
  }

  // Pitch markings
  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = 1.25;
  ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);

  // Halfway line & center circle
  const midY = y + h / 2;
  ctx.beginPath();
  ctx.moveTo(x + 4, midY);
  ctx.lineTo(x + w - 4, midY);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x + w / 2, midY, Math.min(w, h) * 0.13, 0, Math.PI * 2);
  ctx.stroke();

  // Top & bottom penalty boxes
  const boxW = w * 0.44;
  const boxH = h * 0.14;
  ctx.strokeRect(x + (w - boxW) / 2, y + 4, boxW, boxH);
  ctx.strokeRect(x + (w - boxW) / 2, y + h - 4 - boxH, boxW, boxH);

  // Formation dots
  for (const player of starters) {
    const px = x + 8 + ((Math.max(0, Math.min(100, player.x)) / 100) * (w - 16));
    const py = y + 8 + ((Math.max(0, Math.min(100, player.y)) / 100) * (h - 16));

    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fillStyle = player.isCaptain ? "#FBBF24" : "#10B981";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#0F172A";
    ctx.stroke();

    if (typeof player.number === "number") {
      ctx.fillStyle = "#0F172A";
      ctx.font = `700 8px ${MONO_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(player.number), px, py + 0.5);
    }
  }
  ctx.restore();
}

export async function generateSquadReceiptBlob(
  input: SquadReceiptInput
): Promise<Blob | null> {
  if (typeof document === "undefined") return null;
  if (input.starters.length === 0 && input.bench.length === 0) return null;

  const width = 440;
  const padX = 28;
  const lineH = 22;
  const pitchH = 160;
  const startersRows = Math.max(1, input.starters.length);
  const benchRows = Math.max(1, input.bench.length);
  const height =
    145 + // header
    pitchH +
    28 + // pitch padding
    38 +
    startersRows * lineH +
    38 +
    benchRows * lineH +
    64; // footer

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Paper receipt background
  ctx.fillStyle = "#FAF8F3";
  ctx.fillRect(0, 0, width, height);

  // Subtle paper border
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, width - 12, height - 12);

  let y = 34;

  // Receipt header
  ctx.fillStyle = "#0F172A";
  ctx.font = `800 18px ${MONO_FONT}`;
  ctx.textAlign = "center";
  ctx.fillText(input.teamName.toUpperCase() || "MESHMAT FC", width / 2, y);

  y += 22;
  ctx.fillStyle = "#475569";
  ctx.font = `600 12px ${MONO_FONT}`;
  ctx.fillText(`FORMATION: ${input.formationName}`, width / 2, y);

  y += 18;
  const dateStr =
    input.dateLabel ||
    new Date().toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "2-digit",
    });
  ctx.fillText(`DATE: ${dateStr}`, width / 2, y);

  y += 16;
  drawDashedDivider(ctx, y, padX, width - padX);

  // Small pitch diagram
  y += 16;
  drawPitchDiagram(ctx, padX, y, width - padX * 2, pitchH, input.starters);
  y += pitchH + 18;
  drawDashedDivider(ctx, y, padX, width - padX);

  // Starters section
  y += 24;
  ctx.textAlign = "left";
  ctx.fillStyle = "#0F172A";
  ctx.font = `800 13px ${MONO_FONT}`;
  ctx.fillText(`STARTERS (${input.starters.length})`, padX, y);
  y += 18;

  ctx.font = `500 12px ${MONO_FONT}`;
  if (input.starters.length === 0) {
    ctx.fillStyle = "#64748B";
    ctx.fillText("No starters assigned", padX, y);
    y += lineH;
  } else {
    for (const s of input.starters) {
      const slotText = (s.slotLabel || "--").padEnd(4, " ");
      const numText =
        typeof s.number === "number" ? `#${String(s.number).padEnd(2, " ")}` : "#--";
      const badge = s.isCaptain ? " (C)" : s.isViceCaptain ? " (VC)" : "";
      const rowName = `${s.name}${badge}`.slice(0, 26);

      ctx.fillStyle = "#059669";
      ctx.fillText(slotText, padX, y);

      ctx.fillStyle = "#334155";
      ctx.fillText(numText, padX + 46, y);

      ctx.fillStyle = "#0F172A";
      ctx.fillText(rowName, padX + 90, y);
      y += lineH;
    }
  }

  y += 8;
  drawDashedDivider(ctx, y, padX, width - padX);

  // Bench section
  y += 24;
  ctx.fillStyle = "#0F172A";
  ctx.font = `800 13px ${MONO_FONT}`;
  ctx.fillText(`BENCH (${input.bench.length})`, padX, y);
  y += 18;

  ctx.font = `500 12px ${MONO_FONT}`;
  if (input.bench.length === 0) {
    ctx.fillStyle = "#64748B";
    ctx.fillText("No bench players", padX, y);
    y += lineH;
  } else {
    for (const b of input.bench) {
      const numText =
        typeof b.number === "number" ? `#${String(b.number).padEnd(2, " ")}` : "#--";
      const posText = (b.position || "--").padEnd(4, " ");
      const rowName = b.name.slice(0, 26);

      ctx.fillStyle = "#64748B";
      ctx.fillText(posText, padX, y);

      ctx.fillStyle = "#334155";
      ctx.fillText(numText, padX + 46, y);

      ctx.fillStyle = "#0F172A";
      ctx.fillText(rowName, padX + 90, y);
      y += lineH;
    }
  }

  y += 10;
  drawDashedDivider(ctx, y, padX, width - padX);

  // Footer
  y += 28;
  ctx.textAlign = "center";
  ctx.fillStyle = "#0F172A";
  ctx.font = `800 13px ${SANS_FONT}`;
  ctx.fillText("MeshMat", width / 2, y);

  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

export async function downloadSquadReceipt(
  input: SquadReceiptInput
): Promise<boolean> {
  const blob = await generateSquadReceiptBlob(input);
  if (!blob) return false;

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "meshmat-squad.png";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
