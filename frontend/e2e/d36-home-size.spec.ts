import { expect, test } from "@playwright/test";

async function getCanvasHash(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const canvas = document.querySelector(
      '[data-testid="hero-football-canvas"]'
    ) as HTMLCanvasElement | null;
    if (!canvas) return null;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const { width, height } = canvas;
    if (width === 0 || height === 0) return null;
    const data = ctx.getImageData(0, 0, width, height).data;
    let nonZero = 0;
    let sumX = 0;
    let sumY = 0;
    for (let y = 0; y < height; y += 2) {
      for (let x = 0; x < width; x += 2) {
        const a = data[(y * width + x) * 4 + 3];
        if (a > 0) {
          nonZero++;
          sumX += x;
          sumY += y;
        }
      }
    }
    return {
      nonZero,
      cx: nonZero > 0 ? sumX / nonZero : 0,
      cy: nonZero > 0 ? sumY / nonZero : 0,
    };
  });
}

test.describe("D36 Home Football Size & Symmetric Bottom Block", () => {
  test("Desktop 1366x768 & 1920x1080: football size, symmetric columns, scatter & settle, zero overflow", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    // 1. 1366x768
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/", { waitUntil: "networkidle" });

    const heroFootball = page.getByTestId("hero-football");
    const sidePanel = page.getByTestId("hero-side-panel");
    const leftCol = page.getByTestId("hero-left-col");
    const rightCol = page.getByTestId("hero-right-col");
    const bottomGrid = page.getByTestId("hero-bottom-grid");
    const canvas = page.getByTestId("hero-football-canvas");

    await expect(heroFootball).toBeVisible();
    await expect(sidePanel).toBeVisible();
    await expect(canvas).toBeVisible({ timeout: 10_000 });

    const fb1366 = await heroFootball.boundingBox();
    const left1366 = await leftCol.boundingBox();
    const right1366 = await rightCol.boundingBox();
    const panel1366 = await sidePanel.boundingBox();
    const grid1366 = await bottomGrid.boundingBox();

    expect(fb1366).not.toBeNull();
    expect(left1366).not.toBeNull();
    expect(right1366).not.toBeNull();
    expect(panel1366).not.toBeNull();
    expect(grid1366).not.toBeNull();

    // B2 at 1366: >= 40% viewport width
    expect(fb1366!.width).toBeGreaterThanOrEqual(1366 * 0.4);
    // B1 at 1366: symmetric columns & equal height
    expect(Math.abs(left1366!.width - right1366!.width)).toBeLessThanOrEqual(2);
    expect(Math.abs(left1366!.y - right1366!.y)).toBeLessThanOrEqual(2);
    expect(Math.abs(panel1366!.height - left1366!.height)).toBeLessThanOrEqual(2);
    expect(Math.abs(grid1366!.height - (left1366!.width + 32))).toBeLessThanOrEqual(4);
    const leftGap1366 = left1366!.x;
    const rightGap1366 = 1366 - (right1366!.x + right1366!.width);
    expect(Math.abs(leftGap1366 - rightGap1366)).toBeLessThanOrEqual(4);

    const overflow1366 = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow1366).toBeLessThanOrEqual(0);

    // 2. 1920x1080
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.waitForTimeout(150);

    const fb1920 = await heroFootball.boundingBox();
    const left1920 = await leftCol.boundingBox();
    const right1920 = await rightCol.boundingBox();
    const panel1920 = await sidePanel.boundingBox();
    const grid1920 = await bottomGrid.boundingBox();

    expect(fb1920).not.toBeNull();
    expect(left1920).not.toBeNull();
    expect(right1920).not.toBeNull();
    expect(panel1920).not.toBeNull();
    expect(grid1920).not.toBeNull();

    // B2 at 1920: >= 700 px wide
    console.log(`[D36 MEASURE] 1366x768=${fb1366!.width.toFixed(1)}px 1920x1080=${fb1920!.width.toFixed(1)}px`);
    expect(fb1920!.width).toBeGreaterThanOrEqual(700);
    // B1 at 1920: symmetric columns & equal height
    expect(Math.abs(left1920!.width - right1920!.width)).toBeLessThanOrEqual(2);
    expect(Math.abs(left1920!.y - right1920!.y)).toBeLessThanOrEqual(2);
    expect(Math.abs(panel1920!.height - left1920!.height)).toBeLessThanOrEqual(2);
    expect(Math.abs(grid1920!.height - (left1920!.width + 32))).toBeLessThanOrEqual(4);
    const leftGap1920 = left1920!.x;
    const rightGap1920 = 1920 - (right1920!.x + right1920!.width);
    expect(Math.abs(leftGap1920 - rightGap1920)).toBeLessThanOrEqual(4);

    const overflow1920 = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow1920).toBeLessThanOrEqual(0);

    // Canvas non-blank, mouse scatter & settle within 3s
    const restHash = await getCanvasHash(page);
    expect(restHash).not.toBeNull();
    expect(restHash!.nonZero).toBeGreaterThan(100);
    await expect(heroFootball).toHaveAttribute("data-loop", "stopped");

    const canvasBox = await canvas.boundingBox();
    expect(canvasBox).not.toBeNull();
    const cx = canvasBox!.x + canvasBox!.width * 0.5;
    const cy = canvasBox!.y + canvasBox!.height * 0.5;
    await page.mouse.move(cx - 50, cy - 30);
    await page.mouse.move(cx + 35, cy + 25, { steps: 6 });
    await page.waitForTimeout(120);

    const scatteredHash = await getCanvasHash(page);
    expect(scatteredHash).not.toBeNull();
    const movedDelta =
      Math.abs(scatteredHash!.cx - restHash!.cx) +
      Math.abs(scatteredHash!.cy - restHash!.cy) +
      Math.abs(scatteredHash!.nonZero - restHash!.nonZero);
    expect(movedDelta).toBeGreaterThan(2);

    await page.mouse.move(10, 10);
    await expect(heroFootball).toHaveAttribute("data-loop", "stopped", { timeout: 3000 });

    expect(errors).toEqual([]);
  });

  test("Mobile 393x852 & 320x640: >=80% width at 393, zero overflow", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto("/", { waitUntil: "networkidle" });

    const heroFootball = page.getByTestId("hero-football");
    const canvas = page.getByTestId("hero-football-canvas");
    await expect(heroFootball).toBeVisible();
    await expect(canvas).toBeVisible({ timeout: 10_000 });

    const fb393 = await heroFootball.boundingBox();
    expect(fb393).not.toBeNull();
    console.log(`[D36 MEASURE] 393x852=${fb393!.width.toFixed(1)}px`);
    expect(fb393!.width).toBeGreaterThanOrEqual(393 * 0.8);

    const overflow393 = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow393).toBeLessThanOrEqual(0);

    await page.setViewportSize({ width: 320, height: 640 });
    await page.waitForTimeout(100);
    const overflow320 = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow320).toBeLessThanOrEqual(0);

    expect(errors).toEqual([]);
  });

  test("reducedMotion: loop stays stopped and canvas is non-blank", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/", { waitUntil: "networkidle" });

    const heroFootball = page.getByTestId("hero-football");
    const canvas = page.getByTestId("hero-football-canvas");
    await expect(canvas).toBeVisible({ timeout: 10_000 });
    await expect(heroFootball).toHaveAttribute("data-loop", "stopped");

    const hash = await getCanvasHash(page);
    expect(hash).not.toBeNull();
    expect(hash!.nonZero).toBeGreaterThan(100);
    await expect(heroFootball).toHaveAttribute("data-loop", "stopped");
  });
});
