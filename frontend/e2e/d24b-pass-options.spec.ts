import { test, expect } from "@playwright/test";

test.describe("D24b Pass Options & Drag Odds", () => {
  test("non-demo /simulate through delivery: shows drag odds on all teammates, preview on hover, and executed odds match badge odds for non-primary teammate", async ({
    page,
    isMobile,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    await page.goto("/");
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });

    // Launch Demo XI -> /squad -> /simulate (non-demo)
    await page.getByRole("button", { name: /Launch Demo XI/i }).click();
    await expect(page).toHaveURL(/\/squad/);
    await page.goto("/simulate", { waitUntil: "networkidle" });

    await expect(page.getByTestId("sim-pitch")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("demo-mode-badge")).toHaveCount(0);

    const dismiss = page.getByTestId("dismiss-simulate-hint");
    if (await dismiss.isVisible().catch(() => false)) {
      await dismiss.click();
    }

    if (isMobile) {
      await page.getByTestId("mobile-controls-btn").click();
    }
    await page.getByLabel("Opponent Shape").selectOption("5_4_1");
    await page.getByLabel("Pass Delivery").selectOption("through");
    await page.getByLabel("Pass Risk").selectOption("high");
    if (isMobile) {
      await page.getByLabel("Close controls").click();
      await page.waitForTimeout(350);
    }
    await page.waitForTimeout(300);

    // Nothing extra renders when not dragging
    await expect(page.locator("[data-testid^='drag-option-']")).toHaveCount(0);

    // Find ball holder and a teammate without a primary lane
    const holderEl = page.locator("[data-testid^='user-player-'][data-ball-holder='true']").first();
    await expect(holderEl).toBeVisible();
    const holderTestId = await holderEl.getAttribute("data-testid");
    const holderId = holderTestId!.replace("user-player-", "");

    const primaryTargetIds = await page
      .locator("g[data-testid^='lane-']:not([data-testid^='lane-pill-'])")
      .evaluateAll((els) =>
        els.map((el) => el.getAttribute("data-testid")!.replace("lane-", ""))
      );

    // Pick a non-primary teammate (prefer ply_02 Pavard if not primary & not holder, else first non-primary)
    const allPlayerIds = await page
      .locator("[data-testid^='user-player-']")
      .evaluateAll((els) =>
        els.map((el) => el.getAttribute("data-testid")!.replace("user-player-", ""))
      );
    const nonPrimaryIds = allPlayerIds.filter(
      (id) => id !== holderId && !primaryTargetIds.includes(id)
    );
    expect(nonPrimaryIds.length).toBeGreaterThan(0);
    const targetId = nonPrimaryIds.includes("ply_02") ? "ply_02" : nonPrimaryIds[0];

    const ball = page.getByTestId("sim-ball");
    const target = page.getByTestId(`user-player-${targetId}`);
    await ball.scrollIntoViewIfNeeded();
    const ballBox = await ball.boundingBox();
    const targetBox = await target.boundingBox();
    if (!ballBox || !targetBox) {
      throw new Error("Missing boundingBox for sim-ball or target player");
    }

    const sx = ballBox.x + ballBox.width / 2;
    const sy = ballBox.y + ballBox.height / 2;
    const dx = targetBox.x + targetBox.width / 2;
    const dy = targetBox.y + targetBox.height / 2;

    // Start dragging
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(sx + 6, sy + 6, { steps: 3 });

    // Every teammate (10) gets a drag-option-badge-* during drag
    await expect(page.locator("[data-testid^='drag-option-badge-']")).toHaveCount(10, {
      timeout: 5_000,
    });

    // Move onto the non-primary teammate
    await page.mouse.move(dx, dy, { steps: 10 });

    const badge = page.getByTestId(`drag-option-badge-${targetId}`);
    await expect(badge).toBeVisible();
    const badgeText = (await badge.innerText()).trim();
    const badgeMatch = badgeText.match(/^(\d+)%$/);
    expect(badgeMatch).not.toBeNull();
    const badgePct = badgeMatch![1];

    await expect(page.getByTestId("drag-option-preview-lane")).toHaveCount(1);
    await expect(page.getByTestId("drag-option-preview-odds")).toBeVisible();
    await expect(page.getByTestId("drag-option-preview-odds")).toContainText(`${badgePct}%`);

    // Drop ball onto target
    await page.mouse.up();
    await page.waitForTimeout(700);

    // Drag-only overlays disappear after drop
    await expect(page.locator("[data-testid^='drag-option-']")).toHaveCount(0);

    // Executed pass probability observable (data-last-pass-chance on sim-pitch) matches badge odds
    const pitch = page.getByTestId("sim-pitch");
    await expect(pitch).toHaveAttribute("data-last-pass-chance", badgePct, { timeout: 5_000 });

    expect(errors).toEqual([]);
  });
});
