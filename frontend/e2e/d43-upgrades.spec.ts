import { expect, test } from "@playwright/test";

test.describe("D43 3D Particle Football, Hover Barrier, On-Demand Team QR Pass & Goal Celebration", () => {
  test("verifies on-demand QR generation + PNG download, ?join=CODE auto-join, and GOAL! 3D particle football celebration", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "Run full desktop suite");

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

    // 1. Keepy-uppy 3D particle footballs + unlimited multi-ball spawning + hover-below barrier deflection
    const brandLogo = page.getByTestId("meshmat-brand-logo");
    await expect(brandLogo).toBeVisible();
    await brandLogo.click();
    const balls = page.getByTestId("keepy-uppy-ball");
    await expect(balls).toHaveCount(3);
    await brandLogo.click();
    await expect(balls).toHaveCount(6);
    const box = await balls.first().boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 45);
      await page.waitForTimeout(180);
    }

    // 2. Create Team -> QR code is hidden until Generate QR Code is clicked -> Download QR Pass
    await page.getByRole("button", { name: /Create Team/i }).click();
    await page.getByPlaceholder("Team name").fill("Solaris FC");
    await page.getByPlaceholder("Your name").fill("Coach Leo");
    await page.getByRole("button", { name: /Create Team & Get Code/i }).click();

    await expect(page.getByTestId("team-qr-image")).toHaveCount(0);
    const genQrBtn = page.getByTestId("generate-team-qr-btn");
    await expect(genQrBtn).toBeVisible();
    await genQrBtn.click();

    await expect(page.getByTestId("team-qr-image")).toBeVisible();
    const waBtn = page.getByTestId("share-whatsapp-qr-btn");
    await expect(waBtn).toBeVisible();
    await expect(waBtn).toHaveAttribute("href", /https:\/\/wa\.me\/\?text=/);
    await expect(waBtn).toHaveAttribute("target", "_blank");
    const downloadPromise = page.waitForEvent("download");
    await page.getByTestId("download-team-qr-btn").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^meshmat-team-.*\.png$/);

    // 3. Auto-join deep-link (?join=CODE) resolves and navigates straight to /squad
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.goto("/?join=SOL9", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/squad/, { timeout: 15_000 });

    // 4. Huge 3D detailed particle football GOAL! celebration overlay on /simulate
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

    const shootPill = page.getByTestId("shoot-option");
    await expect(shootPill).toBeVisible();
    await shootPill.dispatchEvent("click");

    await expect(page.getByTestId("shot-result-banner")).toContainText(/Goal!/i, {
      timeout: 5_000,
    });
    const celebration = page.getByTestId("goal-celebration-overlay");
    await expect(celebration).toBeVisible({ timeout: 5_000 });
    await expect(celebration).toContainText("GOAL!");

    expect(errors).toEqual([]);
  });
});
