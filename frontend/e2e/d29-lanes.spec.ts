import { test, expect, type Page } from "@playwright/test";

async function dismissHintIfVisible(page: Page) {
  const dismiss = page.getByTestId("dismiss-simulate-hint");
  if (await dismiss.isVisible().catch(() => false)) {
    await dismiss.click();
  }
}

test.describe("D29 Secondary Pass Lanes & Honest Loss Message", () => {
  test("non-demo repro shows Pavard secondary lane before drag, click matches pill odds, All options toggles, mobile has no overflow", async ({
    page,
    isMobile,
  }) => {
    const errors: string[] = [];
    const warns: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
      if (msg.type() === "warning") warns.push(`console.warn: ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    await page.goto("/");
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });

    // Launch Demo XI -> /squad -> select 5-4-1
    await page.getByRole("button", { name: /Launch Demo XI/i }).click();
    await expect(page).toHaveURL(/\/squad/);
    await expect(page.locator("[data-testid^='pitch-slot-']").first()).toBeVisible({ timeout: 15_000 });
    await page.getByLabel("Formation").last().selectOption("5-4-1");

    // Seed 16 in localStorage
    await page.evaluate(() => {
      const raw = localStorage.getItem("meshmat:v2:store");
      const store = raw ? JSON.parse(raw) : {};
      store.simulate = { ...(store.simulate || {}), playSeed: 16 };
      localStorage.setItem("meshmat:v2:store", JSON.stringify(store));
    });

    await page.goto("/simulate", { waitUntil: "networkidle" });
    await expect(page.getByTestId("sim-pitch")).toBeVisible({ timeout: 15_000 });
    await dismissHintIfVisible(page);

    if (isMobile) {
      await page.getByTestId("mobile-controls-btn").click();
    }
    await page.getByLabel("Tactical Style").selectOption("low_block");
    await page.getByLabel("Opponent Shape").selectOption("5_4_1");
    await page.getByLabel("Opponent level").selectOption("Average");
    await page.getByLabel("Pass Delivery").selectOption("through");
    await page.getByLabel("Pass Risk").selectOption("high");
    await page.getByLabel("Tempo").selectOption("high");
    if (isMobile) {
      await page.getByLabel("Close controls").click();
      await page.waitForTimeout(350);
    }
    await page.waitForTimeout(300);

    // Drag ball from GK (ply_01) to Jaap Stam (ply_04)
    const ball = page.getByTestId("sim-ball");
    const stam = page.getByTestId("user-player-ply_04");
    await ball.scrollIntoViewIfNeeded();
    const ballBox = await ball.boundingBox();
    const stamBox = await stam.boundingBox();
    if (!ballBox || !stamBox) throw new Error("Missing boundingBox");
    await page.mouse.move(ballBox.x + ballBox.width / 2, ballBox.y + ballBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(stamBox.x + stamBox.width / 2, stamBox.y + stamBox.height / 2, { steps: 10 });
    await page.mouse.up();
    await expect(page.getByTestId("user-player-ply_04")).toHaveAttribute("data-ball-holder", "true", {
      timeout: 10_000,
    });
    await page.waitForTimeout(800);

    // No drag overlays before dragging
    await expect(page.locator("[data-testid^='drag-option-']")).toHaveCount(0);

    // Primary lane count unchanged (<= 3 in 5-4-1 low_block)
    const primaryCount = await page
      .locator("g[data-testid^='lane-']:not([data-testid^='lane-pill-'])")
      .count();
    expect(primaryCount).toBeGreaterThanOrEqual(2);
    expect(primaryCount).toBeLessThanOrEqual(3);

    // At least one secondary lane is visible before any drag
    const secLanes = page.locator(
      "g[data-testid^='secondary-lane-']:not([data-testid^='secondary-lane-pill-'])"
    );
    const firstSecLane = secLanes.first();
    await expect(firstSecLane).toBeVisible({ timeout: 5_000 });
    const firstSecTestId = (await firstSecLane.getAttribute("data-testid"))!;
    const targetId = firstSecTestId.replace("secondary-lane-", "");
    const firstSecPill = page.getByTestId(`secondary-lane-pill-${targetId}`);
    const pillText = (await firstSecPill.textContent())?.trim() || "";
    const pillMatch = pillText.match(/^(\d+)%$/);
    expect(pillMatch).not.toBeNull();
    const expectedChance = pillMatch![1];

    // Secondary lane cap before All options: <= 2 on mobile, <= 3 on desktop
    const defaultSecCount = await secLanes.count();
    expect(defaultSecCount).toBeGreaterThan(0);
    expect(defaultSecCount).toBeLessThanOrEqual(isMobile ? 2 : 3);

    // "All options" toggle shows more lanes and toggles back
    const allBtn = page.getByTestId("all-options-toggle");
    await expect(allBtn).toBeVisible();
    await expect(allBtn).toHaveAttribute("aria-pressed", "false");
    await allBtn.click();
    await expect(allBtn).toHaveAttribute("aria-pressed", "true");
    const expandedSecCount = await secLanes.count();
    expect(expandedSecCount).toBeGreaterThan(defaultSecCount);

    await allBtn.click();
    await expect(allBtn).toHaveAttribute("aria-pressed", "false");
    const collapsedSecCount = await secLanes.count();
    expect(collapsedSecCount).toBe(defaultSecCount);

    // Mobile horizontal overflow check
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);

    // Clicking secondary lane executes pass with data-last-pass-chance matching pill
    await firstSecLane.dispatchEvent("click");
    await page.waitForTimeout(700);
    await expect(page.getByTestId("sim-pitch")).toHaveAttribute("data-last-pass-chance", expectedChance);

    expect(errors).toEqual([]);
  });

  test("?demo=1 hides secondary lanes and All options toggle", async ({ page }) => {
    const errors: string[] = [];
    const warns: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
      if (msg.type() === "warning") warns.push(`console.warn: ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    await page.goto("/simulate?demo=1", { waitUntil: "networkidle" });
    await expect(page.getByTestId("demo-mode-badge")).toBeVisible({ timeout: 15_000 });
    await expect(page.locator("g[data-testid='lane-ply_09']").first()).toBeVisible({ timeout: 15_000 });

    await expect(page.locator("[data-testid^='secondary-lane-']")).toHaveCount(0);
    await expect(page.getByTestId("all-options-toggle")).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test("failed pass with onLane=false shows astray wording (never intercepted) and Undo restores holder", async ({
    page,
    isMobile,
  }) => {
    const errors: string[] = [];
    const warns: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
      if (msg.type() === "warning") warns.push(`console.warn: ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    await page.goto("/");
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });

    // Deterministic <=50% scenario computed via resolvePassAttemptWithTactics:
    // Seed 2, stepIndex 0, Demo XI (4-3-3, Pep/tiki_taka, 5_4_1, Elite, through, high risk, high tempo):
    //   ply_01 -> ply_05 (Ashley Cole): p=49% (<= 50%), success=false, onLane=false, nearest opp ST
    await page.goto("/simulate?demo=1", { waitUntil: "networkidle" });
    await expect(page.getByTestId("demo-mode-badge")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("user-player-ply_01")).toBeVisible({ timeout: 15_000 });

    await page.evaluate(() => {
      const raw = localStorage.getItem("meshmat:v2:store");
      const store = raw ? JSON.parse(raw) : {};
      store.simulate = { ...(store.simulate || {}), playSeed: 2 };
      localStorage.setItem("meshmat:v2:store", JSON.stringify(store));
    });

    await page.goto("/simulate", { waitUntil: "networkidle" });
    await expect(page.getByTestId("user-player-ply_01")).toHaveAttribute("data-ball-holder", "true", {
      timeout: 15_000,
    });
    await dismissHintIfVisible(page);

    if (isMobile) {
      await page.getByTestId("mobile-controls-btn").click();
    }
    await page.getByLabel("Opponent Shape").selectOption("5_4_1");
    await page.getByLabel("Opponent level").selectOption("Elite");
    await page.getByLabel("Pass Delivery").selectOption("through");
    await page.getByLabel("Pass Risk").selectOption("high");
    await page.getByLabel("Tempo").selectOption("high");
    if (isMobile) {
      await page.getByLabel("Close controls").click();
      await page.waitForTimeout(350);
    }
    await page.waitForTimeout(300);

    // Drag ball from ply_01 to ply_05 (deterministic <=50% onLane=false fail at seed 2)
    const ball = page.getByTestId("sim-ball");
    const target = page.getByTestId("user-player-ply_05");
    await ball.scrollIntoViewIfNeeded();
    const ballBox = await ball.boundingBox();
    const targetBox = await target.boundingBox();
    if (!ballBox || !targetBox) throw new Error("Missing boundingBox");
    await page.mouse.move(ballBox.x + ballBox.width / 2, ballBox.y + ballBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(800);

    const popup = page.getByTestId("possession-lost-popup");
    await expect(popup).toBeVisible({ timeout: 5_000 });
    const bodyText = (await page.getByTestId("possession-lost-body").textContent()) || "";
    expect(bodyText.toLowerCase()).toContain("astray");
    expect(bodyText).toContain("ST");
    expect(bodyText.toLowerCase()).not.toContain("intercepted");

    // Undo restores ply_01 as ball holder
    await page.getByTestId("possession-lost-undo").click();
    await expect(popup).toBeHidden();
    await expect(page.getByTestId("user-player-ply_01")).toHaveAttribute("data-ball-holder", "true");

    expect(errors).toEqual([]);
  });
});
