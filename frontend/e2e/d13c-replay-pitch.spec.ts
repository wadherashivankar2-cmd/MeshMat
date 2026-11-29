import { expect, test } from "@playwright/test";

function expectedDisplayPos(x: number, y: number, isPortrait: boolean) {
  return isPortrait ? { x: y, y: 100 - x } : { x, y };
}

test.describe("D13c replay and pitch size", () => {
  test("records 3 steps, replays deterministically with controls & keyboard, checks pitch size and zero errors", async ({
    page,
  }, testInfo) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const isMobile = testInfo.project.name === "mobile";
    await page.goto("/simulate?demo=1");
    await page.getByTestId("sim-pitch").waitFor({ state: "visible", timeout: 15000 });
    await page.waitForTimeout(300);

    const dismiss = page.getByTestId("dismiss-simulate-hint");
    if (await dismiss.isVisible().catch(() => false)) {
      await dismiss.click();
      await page.waitForTimeout(150);
    }

    // 1. Pitch dimensions & overflow checks
    const layoutBeforeCollapse = await page.evaluate(() => {
      const pitch = document.querySelector('[data-testid="sim-pitch"]')!;
      const rect = pitch.getBoundingClientRect();
      const player = document.querySelector('[data-testid="user-player-ply_06"]')!;
      const pRect = player.getBoundingClientRect();
      return {
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        ratio: rect.width / rect.height,
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
        overflowY: document.documentElement.scrollHeight - window.innerHeight,
        playerW: Math.round(pRect.width),
        playerH: Math.round(pRect.height),
      };
    });

    expect(layoutBeforeCollapse.overflowX).toBe(0);
    expect(layoutBeforeCollapse.playerW).toBeGreaterThanOrEqual(44);
    expect(layoutBeforeCollapse.playerH).toBeGreaterThanOrEqual(44);
    console.log(`[D13c pitch ${testInfo.project.name}] width=${layoutBeforeCollapse.width} height=${layoutBeforeCollapse.height}`);

    if (isMobile) {
      expect(layoutBeforeCollapse.width).toBeGreaterThanOrEqual(360);
      expect(layoutBeforeCollapse.height).toBeGreaterThanOrEqual(540);
      expect(layoutBeforeCollapse.ratio).toBeCloseTo(68 / 105, 1);
    } else {
      expect(layoutBeforeCollapse.width).toBeGreaterThanOrEqual(800);
      expect(layoutBeforeCollapse.height).toBeGreaterThanOrEqual(515);
      expect(layoutBeforeCollapse.overflowY).toBe(0);
      expect(layoutBeforeCollapse.ratio).toBeCloseTo(105 / 68, 1);

      // Controls collapse widens the pitch
      await page.getByTestId("toggle-controls-panel").click();
      await page.waitForTimeout(260);
      const collapsedWidth = await page.evaluate(() =>
        Math.round(document.querySelector('[data-testid="sim-pitch"]')!.getBoundingClientRect().width)
      );
      expect(collapsedWidth).toBeGreaterThan(layoutBeforeCollapse.width);
      await page.getByTestId("toggle-controls-panel").click();
      await page.waitForTimeout(260);
    }

    // 2. Empty recording shows friendly message without entering replay mode
    await page.getByTestId("run-this-on-play-btn").click();
    await expect(page.getByTestId("replay-empty-msg")).toBeVisible();
    await expect(page.getByTestId("sim-pitch")).toHaveAttribute("data-replay-mode", "false");

    const seedTitleBefore = await page.getByTestId("new-seed-btn").getAttribute("title");
    expect(seedTitleBefore).toBe("Seed: 16");

    // 3. Record 3 deterministic actions on demo seed 16 (wait for each step to persist & settle)
    const getRecordedSteps = async () =>
      page.evaluate(() => {
        const raw = localStorage.getItem("meshmat:v2:store");
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return parsed?.simulate?.recordedSequence?.steps ?? [];
      });

    const lanes = page.locator('[data-testid^="lane-ply_"]');
    const step1Lane = page.getByTestId("lane-ply_10");
    await expect(step1Lane).toBeVisible({ timeout: 5000 });
    await step1Lane.focus();
    await step1Lane.press("Enter");
    await expect.poll(async () => (await getRecordedSteps()).length, { timeout: 5000 }).toBe(1);

    await expect(lanes.first()).toBeVisible({ timeout: 5000 });
    await lanes.first().focus();
    await lanes.first().press("Enter");
    await expect.poll(async () => (await getRecordedSteps()).length, { timeout: 5000 }).toBe(2);

    await expect(lanes.first()).toBeVisible({ timeout: 5000 });
    const shootOpt = page.getByTestId("shoot-option");
    if (await shootOpt.isVisible().catch(() => false)) {
      await shootOpt.dispatchEvent("click");
    } else {
      await lanes.first().focus();
      await lanes.first().press("Enter");
    }
    await expect.poll(async () => (await getRecordedSteps()).length, { timeout: 5000 }).toBe(3);

    const recordedSteps = await getRecordedSteps();
    expect(recordedSteps).toHaveLength(3);

    // 4. Start "Run This on Play" replay
    await page.getByTestId("run-this-on-play-btn").click();
    await expect(page.getByTestId("replay-controls")).toBeVisible();
    await expect(page.getByTestId("replay-badge")).toHaveText(/Replay/i);
    await expect(page.getByTestId("sim-pitch")).toHaveAttribute("data-replay-mode", "true");

    // Live pitch interaction is disabled during replay
    await expect(page.locator('[data-testid^="lane-ply_"]')).toHaveCount(0);
    await expect(page.getByTestId("shoot-option")).toHaveCount(0);
    await expect(page.getByTestId("sim-ball")).toHaveClass(/pointer-events-none/);

    // Switch speed to 2x and wait for auto-replay to reach Step 3/3
    await page.getByTestId("replay-speed-2").click();
    await expect(page.getByTestId("replay-step-label")).toHaveText("Step 3/3", { timeout: 6000 });

    // Pause/Play & step back/forward verification against recorded outcomes and ball coords
    await page.getByTestId("replay-step-back").click();
    await expect(page.getByTestId("replay-step-label")).toHaveText("Step 2/3");
    await page.getByTestId("replay-step-back").click();
    await expect(page.getByTestId("replay-step-label")).toHaveText("Step 1/3");

    // Scrubber jumps cleanly to step 1 and forward/back work
    await page.getByTestId("replay-scrubber").fill("1");
    await expect(page.getByTestId("replay-step-label")).toHaveText("Step 1/3");

    for (let idx = 0; idx < 3; idx++) {
      const stepNum = idx + 1;
      await expect(page.getByTestId("replay-step-label")).toHaveText(`Step ${stepNum}/3`);
      await expect(page.getByTestId("sim-pitch")).toHaveAttribute(
        "data-replay-outcome",
        recordedSteps[idx].outcome
      );
      await expect(page.getByTestId("replay-outcome-badge")).toContainText(
        new RegExp(`^${recordedSteps[idx].outcome}$`, "i")
      );

      const expected = expectedDisplayPos(
        recordedSteps[idx].ballPos.x,
        recordedSteps[idx].ballPos.y,
        isMobile
      );
      const ballStyle = await page.getByTestId("sim-ball").evaluate((el) => ({
        left: parseFloat((el as HTMLElement).style.left),
        top: parseFloat((el as HTMLElement).style.top),
      }));
      expect(ballStyle.left).toBeCloseTo(expected.x, 1);
      expect(ballStyle.top).toBeCloseTo(expected.y, 1);

      if (idx < 2) {
        await page.getByTestId("replay-step-forward").click();
      }
    }

    // Keyboard shortcuts on desktop: ArrowLeft, ArrowRight, Space, Escape
    if (!isMobile) {
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.());
      await page.keyboard.press("ArrowLeft");
      await expect(page.getByTestId("replay-step-label")).toHaveText("Step 2/3");
      await page.keyboard.press("ArrowRight");
      await expect(page.getByTestId("replay-step-label")).toHaveText("Step 3/3");
      await page.keyboard.press("Space");
      await expect(page.getByTestId("replay-play-pause")).toContainText(/Pause/i);
      await page.keyboard.press("Space");
      await expect(page.getByTestId("replay-play-pause")).toContainText(/Play/i);
      await page.keyboard.press("Escape");
    } else {
      await page.getByTestId("replay-exit").click();
    }

    // 5. Exit restores live mode & preserves seed
    await expect(page.getByTestId("sim-pitch")).toHaveAttribute("data-replay-mode", "false");
    await expect(page.getByTestId("replay-controls")).toHaveCount(0);
    await expect(page.getByTestId("new-seed-btn")).toHaveAttribute("title", seedTitleBefore!);

    // 6. Stored version mismatch cleanly empties recording on load
    await page.evaluate(() => {
      const raw = localStorage.getItem("meshmat:v2:store");
      const store = raw ? JSON.parse(raw) : { simulate: {} };
      store.simulate = {
        ...(store.simulate || {}),
        recordedSequence: { version: 999, initialState: null, steps: [{ bogus: true }] },
      };
      localStorage.setItem("meshmat:v2:store", JSON.stringify(store));
    });
    await page.goto("/simulate");
    await page.getByTestId("sim-pitch").waitFor({ state: "visible", timeout: 15000 });
    await page.waitForTimeout(250);
    await page.getByTestId("run-this-on-play-btn").click();
    await expect(page.getByTestId("replay-empty-msg")).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
