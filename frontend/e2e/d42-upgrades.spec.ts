import { expect, test } from "@playwright/test";

test.describe("D42 Precision Shoot Vector, Token Team Picker, Keepy-Uppy MeshMat Logo & Polish", () => {
  test("verifies shoot laser/reticle/pill + GOAL pulse, 2h/30d team picker modal, and MeshMat logo keepy-uppy juggling", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "Run full desktop layout & physics checks on desktop");

    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        const text = msg.text();
        if (
          !text.includes("ERR_CONNECTION_REFUSED") &&
          !text.includes("Failed to load resource")
        ) {
          errors.push(`console.error: ${text}`);
        }
      }
    });
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));

    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.reload({ waitUntil: "networkidle" });

    // 1. Huge top-center MeshMat brand logo + zero vertical/horizontal scrollbars
    const brandLogo = page.getByTestId("meshmat-brand-logo");
    await expect(brandLogo).toBeVisible();
    const scrollInfo = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      scrollH: document.documentElement.scrollHeight,
      innerH: window.innerHeight,
    }));
    expect(scrollInfo.scrollW).toBeLessThanOrEqual(scrollInfo.innerW);
    expect(scrollInfo.scrollH).toBeLessThanOrEqual(scrollInfo.innerH);

    // Click MeshMat logo -> launches 3 juggling footballs
    await brandLogo.click();
    const balls = page.getByTestId("keepy-uppy-ball");
    await expect(balls).toHaveCount(3);

    // Click an airborne ball -> spawns burst ring and keeps balls airborne
    await balls.first().click({ force: true });
    await expect(page.getByTestId("keepy-uppy-overlay")).toBeVisible();

    // 2. Clicking 2-Hour Token opens Select Team modal without silent team assignment
    await page.getByTestId("token-2h-btn").click();
    const pickerModal = page.getByTestId("token-team-picker-modal");
    await expect(pickerModal).toBeVisible();
    await expect(page).toHaveURL(/\/$/);

    // Create a new team directly inside the 2h modal
    await page.getByTestId("token-modal-team-name").fill("Kestrel FC");
    await page.getByTestId("token-modal-owner-name").fill("Coach Maya");
    await page.getByTestId("token-modal-create-submit").click();
    await expect(page.getByTestId("token-modal-created-view")).toBeVisible();
    await expect(page.getByTestId("generate-team-qr-btn")).toBeVisible();
    await page.getByTestId("token-modal-enter-squad-btn").click();
    await expect(page).toHaveURL(/\/squad/, { timeout: 15_000 });

    // Return to /home and click 30-Day Token -> lists Kestrel FC with code, player count, formation
    await page.goto("/home", { waitUntil: "networkidle" });
    await page.getByTestId("token-30d-btn").click();
    await expect(pickerModal).toBeVisible();
    const kestrelOption = pickerModal.locator("[data-testid^='session-team-option-']").filter({
      hasText: "Kestrel FC",
    });
    await expect(kestrelOption).toBeVisible();
    await expect(kestrelOption).toContainText(/players/i);
    await expect(kestrelOption).toContainText(/4-3-3/);
    await kestrelOption.click();
    await expect(page).toHaveURL(/\/squad/, { timeout: 15_000 });

    // 3. Precision shoot vector, target reticle, dark-glass Shoot X% pill, and GOAL! emerald pulse
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.goto("/simulate?demo=1", { waitUntil: "networkidle" });
    await expect(page.getByTestId("demo-mode-badge")).toBeVisible({ timeout: 15_000 });

    const targetLane = page.locator("g[data-testid='lane-ply_09']").first();
    await expect(targetLane).toBeVisible({ timeout: 15_000 });
    await targetLane.focus();
    await targetLane.press("Enter");
    await page.waitForTimeout(700);

    const laserLine = page.getByTestId("shoot-laser-line");
    await expect(laserLine).toBeAttached();
    await expect(laserLine).toHaveAttribute("stroke-width", "1.5");
    await expect(laserLine).toHaveAttribute("marker-end", "url(#shoot-needle-head)");
    await expect(page.getByTestId("shoot-target-reticle")).toBeVisible();
    const shootPill = page.getByTestId("shoot-option");
    await expect(shootPill).toBeVisible();
    await expect(shootPill).toContainText(/Shoot \d+%/);

    await shootPill.dispatchEvent("click");
    const banner = page.getByTestId("shot-result-banner");
    await expect(banner).toBeVisible({ timeout: 5_000 });
    await expect(banner).toContainText(/Goal!/i);
    await expect(page.getByTestId("sim-pitch")).toHaveAttribute("data-goal-pulse", "true");

    expect(errors).toEqual([]);
  });
});
