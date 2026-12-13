import { describe, expect, it, vi } from "vitest";
import {
  LINEUP_CARD_HEIGHT,
  LINEUP_CARD_WIDTH,
  renderLineupCardToCanvas,
  type LineupCardInput,
} from "./lineup-card-export";

function createMockCanvas() {
  const fillTexts: Array<{ text: string; x: number; y: number }> = [];
  const calls: string[] = [];

  const mockGradient = {
    addColorStop: vi.fn(),
  };

  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    shadowColor: "",
    shadowBlur: 0,
    shadowOffsetY: 0,
    createLinearGradient: vi.fn(() => mockGradient),
    createRadialGradient: vi.fn(() => mockGradient),
    fillRect: vi.fn((..._args: unknown[]) => calls.push("fillRect")),
    strokeRect: vi.fn((..._args: unknown[]) => calls.push("strokeRect")),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    arcTo: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    clip: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    setLineDash: vi.fn(),
    measureText: vi.fn((txt: string) => ({ width: txt.length * 12 })),
    fillText: vi.fn((text: string, x: number, y: number) => {
      fillTexts.push({ text: String(text), x, y });
    }),
  } as unknown as CanvasRenderingContext2D;

  const canvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => ctx),
  } as unknown as HTMLCanvasElement;

  return { canvas, ctx, fillTexts };
}

describe("Lineup PNG Card Exporter", () => {
  it.each(["5v5", "7v7", "9v9", "11v11"] as const)(
    "renders a 1080x1350 portrait card for %s with team, format, formation, players, and footer",
    (fmt) => {
      const { canvas, fillTexts } = createMockCanvas();
      const input: LineupCardInput = {
        teamName: "Eastside Ballers",
        matchFormat: fmt,
        formationName: fmt === "5v5" ? "1-2-1" : fmt === "7v7" ? "2-3-1" : "4-3-3",
        teamCode: "ABCD-EFGH",
        benchCount: 2,
        players: [
          { slotLabel: "GK", name: "Maya Lin", number: 1, position: "GK", x: 8, y: 50 },
          { slotLabel: "CM", name: "Kiro Vance", number: 8, position: "CM", x: 52, y: 50, isCaptain: true },
          { slotLabel: "ST", name: "Sammy Cole", number: 9, position: "ST", x: 82, y: 50 },
        ],
      };

      const ok = renderLineupCardToCanvas(canvas, input);
      expect(ok).toBe(true);
      expect(canvas.width).toBe(LINEUP_CARD_WIDTH);
      expect(canvas.height).toBe(LINEUP_CARD_HEIGHT);

      const renderedStrings = fillTexts.map((f) => f.text);
      expect(renderedStrings).toContain("Eastside Ballers");
      expect(renderedStrings).toContain(fmt);
      expect(renderedStrings).toContain(input.formationName);
      expect(renderedStrings).toContain("Join: ABCD-EFGH");
      expect(renderedStrings).toContain("mesh-mat.vercel.app");
      expect(renderedStrings).toContain("Lin");
      expect(renderedStrings).toContain("Vance");
      expect(renderedStrings).toContain("Cole");
      expect(renderedStrings).toContain("C");
    }
  );
});
