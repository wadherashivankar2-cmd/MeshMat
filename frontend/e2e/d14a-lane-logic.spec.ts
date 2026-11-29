import { expect, test } from "@playwright/test";

test.describe("D14a Lane Logic by Delivery Mode", () => {
  test("Through Ball + High keeps backward/sideways passes safe (>= 70%), keeps forward through-balls, and shows real type in tooltip", async ({
    page,
    isMobile,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/simulate?demo=1");
    await page.getByTestId("sim-pitch").waitFor({ state: "visible", timeout: 15000 });
    await page.waitForTimeout(300);

    const dismiss = page.getByTestId("dismiss-simulate-hint");
    if (await dismiss.isVisible().catch(() => false)) {
      await dismiss.click();
      await page.waitForTimeout(150);
    }

    if (isMobile) {
      await page.getByTestId("mobile-controls-btn").click();
    }
    await page.getByLabel("Opponent Shape").selectOption("5_4_1");
    await page.getByLabel("Pass Delivery").selectOption("through");
    await page.getByLabel("Pass Risk").selectOption("high");
    if (isMobile) {
      await page.getByLabel("Close controls").click();
    }
    await page.waitForTimeout(250);

    // Forward through-ball lanes are still offered
    const tbLanes = page.locator("g[data-testid^='lane-'][data-delivery='throughBall']:not([data-testid^='lane-pill-'])");
    const tbCount = await tbLanes.count();
    expect(tbCount).toBeGreaterThanOrEqual(1);

    // Focus a throughBall lane and verify tooltip shows "Through Ball"
    await tbLanes.first().focus();
    await expect(page.getByTestId("lane-tooltip")).toBeVisible();
    await expect(page.getByTestId("lane-tooltip-type")).toHaveText("Through Ball");

    // Any backward/sideways lane offered must be an ordinary pass >= 70%, never a 28% through-ball
    const passLanes = page.locator("g[data-testid^='lane-'][data-delivery='pass']:not([data-testid^='lane-pill-'])");
    const passCount = await passLanes.count();
    if (passCount > 0) {
      await passLanes.first().focus();
      await expect(page.getByTestId("lane-tooltip")).toBeVisible();
      await expect(page.getByTestId("lane-tooltip-type")).toHaveText("Pass");
      const probText = await page.getByTestId("lane-tooltip-prob").innerText();
      expect(parseInt(probText, 10)).toBeGreaterThanOrEqual(70);
    }

    // Two-tap pass from Stiller (ply_06) backwards to Stam (ply_04, ~20.6m clear lane) resolves as "pass", not "through_ball"
    await page.getByTestId("user-player-ply_06").click({ position: { x: 4, y: 4 } });
    await page.getByTestId("user-player-ply_04").click();
    const pitch = page.getByTestId("sim-pitch");
    await expect(pitch).toHaveAttribute("data-last-pass-target", "ply_04", { timeout: 5000 });
    await expect(pitch).toHaveAttribute("data-last-pass-mode", "pass");

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
