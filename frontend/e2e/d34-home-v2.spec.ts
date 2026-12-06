import { expect, test } from "@playwright/test";

async function getCanvasHash(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const canvas = document.querySelector('[data-testid="hero-football-canvas"]') as HTMLCanvasElement | null;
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

test.describe("D34 Home Layout v2", () => {
  test("Desktop 1366x768: symmetric layout, canvas scatter & settle, zero overflow, Launch Demo XI", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/", { waitUntil: "networkidle" });

    const launchBtn = page.getByRole("button", { name: /Launch Demo XI/i });
    const heroFootball = page.getByTestId("hero-football");
    const sidePanel = page.getByTestId("hero-side-panel");
    const leftCol = page.getByTestId("hero-left-col");
    const rightCol = page.getByTestId("hero-right-col");
    const canvas = page.getByTestId("hero-football-canvas");

    await expect(launchBtn).toBeVisible();
    await expect(heroFootball).toBeVisible();
    await expect(sidePanel).toBeVisible();
    await expect(canvas).toBeVisible({ timeout: 10_000 });

    // Actions above football
    const launchBox = await launchBtn.boundingBox();
    const footballBox = await heroFootball.boundingBox();
    expect(launchBox).not.toBeNull();
    expect(footballBox).not.toBeNull();
    expect(launchBox!.y + launchBox!.height).toBeLessThanOrEqual(footballBox!.y);
    expect(footballBox!.width).toBeGreaterThanOrEqual(1366 * 0.4);

    // Bottom columns equal in width and top within 2 px; symmetric gaps within 4 px
    const leftBox = await leftCol.boundingBox();
    const rightBox = await rightCol.boundingBox();
    expect(leftBox).not.toBeNull();
    expect(rightBox).not.toBeNull();
    expect(Math.abs(leftBox!.width - rightBox!.width)).toBeLessThanOrEqual(2);
    expect(Math.abs(leftBox!.y - rightBox!.y)).toBeLessThanOrEqual(2);

    const leftGap = leftBox!.x;
    const rightGap = 1366 - (rightBox!.x + rightBox!.width);
    expect(Math.abs(leftGap - rightGap)).toBeLessThanOrEqual(4);

    // Canvas non-blank
    const restHash = await getCanvasHash(page);
    expect(restHash).not.toBeNull();
    expect(restHash!.nonZero).toBeGreaterThan(100);
    await expect(heroFootball).toHaveAttribute("data-loop", "stopped");

    // Move mouse across canvas -> pixel hash changes
    const canvasBox = await canvas.boundingBox();
    expect(canvasBox).not.toBeNull();
    const cx = canvasBox!.x + canvasBox!.width * 0.5;
    const cy = canvasBox!.y + canvasBox!.height * 0.5;
    await page.mouse.move(cx - 40, cy - 20);
    await page.mouse.move(cx + 25, cy + 15, { steps: 6 });
    await page.waitForTimeout(120);

    const scatteredHash = await getCanvasHash(page);
    expect(scatteredHash).not.toBeNull();
    const movedDelta =
      Math.abs(scatteredHash!.cx - restHash!.cx) +
      Math.abs(scatteredHash!.cy - restHash!.cy) +
      Math.abs(scatteredHash!.nonZero - restHash!.nonZero);
    expect(movedDelta).toBeGreaterThan(2);

    // Move mouse out -> within 3s data-loop is "stopped" and hash returns within tolerance
    await page.mouse.move(10, 10);
    await expect(heroFootball).toHaveAttribute("data-loop", "stopped", { timeout: 3000 });
    const settledHash = await getCanvasHash(page);
    expect(settledHash).not.toBeNull();
    expect(Math.abs(settledHash!.cx - restHash!.cx)).toBeLessThanOrEqual(2);
    expect(Math.abs(settledHash!.cy - restHash!.cy)).toBeLessThanOrEqual(2);

    // No horizontal overflow
    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflowX).toBeLessThanOrEqual(0);

    // Launch Demo XI still navigates
    await launchBtn.click();
    await expect(page).toHaveURL(/\/squad/, { timeout: 15_000 });
    expect(errors).toEqual([]);
  });

  test("Mobile 393x852 & 320x640: stacked layout, >=80% width football, no overflow", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto("/", { waitUntil: "networkidle" });

    const launchBtn = page.getByRole("button", { name: /Launch Demo XI/i });
    const heroFootball = page.getByTestId("hero-football");
    const sidePanel = page.getByTestId("hero-side-panel");

    await expect(launchBtn).toBeVisible();
    await expect(heroFootball).toBeVisible();
    await expect(sidePanel).toBeVisible();

    const launchBox = await launchBtn.boundingBox();
    const footballBox = await heroFootball.boundingBox();
    const panelBox = await sidePanel.boundingBox();

    expect(launchBox).not.toBeNull();
    expect(footballBox).not.toBeNull();
    expect(panelBox).not.toBeNull();

    // Stacked order: actions -> football -> panel
    expect(launchBox!.y + launchBox!.height).toBeLessThanOrEqual(footballBox!.y);
    expect(footballBox!.y + footballBox!.height).toBeLessThanOrEqual(panelBox!.y);
    expect(footballBox!.width).toBeGreaterThanOrEqual(393 * 0.8);

    const overflow393 = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow393).toBeLessThanOrEqual(0);

    // 320x640 overflow check
    await page.setViewportSize({ width: 320, height: 640 });
    await page.waitForTimeout(100);
    const overflow320 = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow320).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test("reducedMotion: static non-blank canvas, no scatter on mouse move, data-loop stays stopped", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/", { waitUntil: "networkidle" });

    const heroFootball = page.getByTestId("hero-football");
    const canvas = page.getByTestId("hero-football-canvas");
    await expect(canvas).toBeVisible({ timeout: 10_000 });
    await expect(heroFootball).toHaveAttribute("data-loop", "stopped");

    const beforeHash = await getCanvasHash(page);
    expect(beforeHash).not.toBeNull();
    expect(beforeHash!.nonZero).toBeGreaterThan(100);

    const canvasBox = await canvas.boundingBox();
    expect(canvasBox).not.toBeNull();
    await page.mouse.move(canvasBox!.x + canvasBox!.width * 0.5, canvasBox!.y + canvasBox!.height * 0.5, {
      steps: 5,
    });
    await page.waitForTimeout(150);

    const afterHash = await getCanvasHash(page);
    expect(afterHash).toEqual(beforeHash);
    await expect(heroFootball).toHaveAttribute("data-loop", "stopped");
  });
});
