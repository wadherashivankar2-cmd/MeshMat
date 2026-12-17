import { test, expect, type Page } from "@playwright/test";

async function seedDemoSession(page: Page) {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.getByRole("button", { name: /Launch Demo XI/i }).click();
  await expect(page).toHaveURL(/\/squad/);
  await expect(page.locator("[data-testid^='pitch-slot-']").first()).toBeVisible({
    timeout: 15_000,
  });
}

test.describe("D12a Interaction & UX Polish", () => {
  test("shortcuts, lane tooltips, undo toasts, hint persistence, overflow, and tap targets", async ({
    page,
    isMobile,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));

    await seedDemoSession(page);

    // 1. First-visit hint persistence across /squad, /training, /simulate
    const squadHint = page.getByTestId("squad-first-visit-hint");
    await expect(squadHint).toBeVisible();
    await page.getByTestId("dismiss-squad-hint").click();
    await expect(squadHint).toHaveCount(0);
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByTestId("squad-first-visit-hint")).toHaveCount(0);

    // 2. Undo toast for Bench All and Clear on /squad
    await page.getByRole("button", { name: /^Bench All$/i }).click();
    await expect(page.getByTestId("squad-undo-toast")).toBeVisible();
    await page.getByTestId("squad-undo-btn").click();
    await expect(page.getByTestId("squad-undo-toast")).toHaveCount(0);

    const clearBtn = page.getByRole("button", { name: /^Clear$/i }).first();
    await clearBtn.dispatchEvent("pointerdown");
    await page.waitForTimeout(1900);
    await clearBtn.dispatchEvent("pointerup");
    await expect(page.getByTestId("squad-undo-toast")).toBeVisible();
    await page.getByTestId("squad-undo-btn").click();
    await expect(page.getByTestId("squad-undo-toast")).toHaveCount(0);

    // 3. /training hint dismissal persists across reload
    await page.goto("/training", { waitUntil: "networkidle" });
    const trainingHint = page.getByTestId("training-first-visit-hint");
    await expect(trainingHint).toBeVisible();
    await page.getByTestId("dismiss-training-hint").click();
    await expect(trainingHint).toHaveCount(0);
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByTestId("training-first-visit-hint")).toHaveCount(0);

    // 4. /simulate shortcuts, help dialog focus trap, lane tooltips, and hint persistence
    await page.goto("/simulate", { waitUntil: "networkidle" });
    await page.waitForSelector("[data-testid^='lane-pill-']", { timeout: 15_000 });

    const simHint = page.getByTestId("simulate-first-visit-hint");
    await expect(simHint).toBeVisible();
    await page.getByTestId("dismiss-simulate-hint").click();
    await expect(simHint).toHaveCount(0);
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByTestId("simulate-first-visit-hint")).toHaveCount(0);
    await page.waitForSelector("[data-testid^='lane-pill-']", { timeout: 15_000 });

    if (!isMobile) {
      // Space toggles Play/Pause
      await page.locator("body").click({ position: { x: 4, y: 4 } });
      await page.keyboard.press("Space");
      await expect(page.getByRole("button", { name: /^Pause$/i }).first()).toBeVisible();
      await page.keyboard.press("Space");
      await expect(page.getByRole("button", { name: /^Play$/i }).first()).toBeVisible();

      // Z toggles zones
      const zonesToggle = page.getByTestId("show-zones-toggle");
      const beforeZones = await zonesToggle.getAttribute("aria-pressed");
      await page.keyboard.press("z");
      await expect(zonesToggle).toHaveAttribute("aria-pressed", beforeZones === "true" ? "false" : "true");
      await page.keyboard.press("z");

      // N generates new seed
      const seedBefore = await page.getByTestId("new-seed-btn").getAttribute("title");
      await page.keyboard.press("n");
      const seedAfter = await page.getByTestId("new-seed-btn").getAttribute("title");
      expect(seedAfter).not.toBe(seedBefore);

      // R replays (resets step)
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("r");
      await expect(page.getByText(/Step 1 of/i)).toBeVisible();

      // ? opens shortcut dialog, traps focus, closes on Escape
      await page.keyboard.press("?");
      const shortcutDialog = page.getByTestId("shortcuts-dialog");
      await expect(shortcutDialog).toBeVisible();
      for (let i = 0; i < 6; i++) {
        await page.keyboard.press("Tab");
        const inside = await shortcutDialog.evaluate((el) => el.contains(document.activeElement));
        expect(inside).toBe(true);
      }
      await page.keyboard.press("Escape");
      await expect(shortcutDialog).toBeHidden();

      // Shortcuts ignored while typing in an input
      await page.goto("/improve", { waitUntil: "networkidle" });
      const search = page.getByTestId("logged-weakness-search");
      await search.click();
      await search.type("z");
      expect(await search.inputValue()).toBe("z");
      await page.goto("/simulate", { waitUntil: "networkidle" });
      await page.waitForSelector("[data-testid^='lane-pill-']", { timeout: 15_000 });
    }

    // 5. Viewport sweep (desktop 1366x768, mobile 393x852 and 360x640):
    //    overflow check, lane tooltip content & bounds, and primary tap targets >= 44x44
    const viewports = isMobile
      ? [
          { width: 393, height: 852 },
          { width: 360, height: 640 },
        ]
      : [{ width: 1366, height: 768 }];

    let smallestTarget: { route: string; vp: string; label: string; w: number; h: number } | null = null;

    for (const vp of viewports) {
      await page.setViewportSize(vp);

      for (const route of ["/", "/squad", "/simulate", "/training", "/improve"]) {
        await page.goto(route, { waitUntil: "networkidle" });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        );
        expect(overflow, `Overflow on ${route} at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(0);
      }

      // Measure lane tooltips inside viewport (on focus and on tap)
      await page.goto("/simulate", { waitUntil: "networkidle" });
      await page.waitForSelector("[data-testid^='lane-pill-']", { timeout: 15_000 });

      const firstLane = page.locator("g[data-testid^='lane-']:not([data-testid^='lane-pill-'])").first();
      const tooltip = page.getByTestId("lane-tooltip");
      if (!isMobile) {
        await firstLane.hover({ force: true });
        await expect(tooltip).toBeVisible();
        await page.getByTestId("sim-pitch").click({ position: { x: 4, y: 4 } });
      }
      await firstLane.focus();
      await expect(tooltip).toBeVisible();
      await expect(page.getByTestId("lane-tooltip-tier")).toContainText(/Tier:\s*(Defensive|Fair|Risky|Super Risky)/i);
      await expect(page.getByTestId("lane-tooltip-prob")).toContainText(/%/);
      const reasonItems = tooltip.locator("ul li");
      const reasonCount = await reasonItems.count();
      expect(reasonCount).toBeGreaterThanOrEqual(1);
      expect(reasonCount).toBeLessThanOrEqual(3);
      await expect(tooltip).toContainText(/[+-]\d+\.\d{2}/);
      await page.getByTestId("sim-pitch").click({ position: { x: 4, y: 4 } });

      const pillCount = await page.locator("[data-testid^='lane-pill-']").count();
      for (let i = 0; i < pillCount; i++) {
        const pill = page.locator("[data-testid^='lane-pill-']").nth(i);
        await pill.dispatchEvent("click");
        await expect(tooltip).toBeVisible();
        const box = await tooltip.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.y).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width);
        expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height);
        await pill.dispatchEvent("click");
      }

      if (isMobile) {
        const checkLocators = async (route: string, items: Array<{ label: string; loc: ReturnType<Page["locator"]> }>) => {
          for (const item of items) {
            await expect(item.loc).toBeVisible();
            const box = await item.loc.boundingBox();
            expect(box, `${item.label} box at ${vp.width}x${vp.height}`).not.toBeNull();
            const w = Math.round(box!.width * 10) / 10;
            const h = Math.round(box!.height * 10) / 10;
            expect(w, `${item.label} width at ${vp.width}x${vp.height}`).toBeGreaterThanOrEqual(44);
            expect(h, `${item.label} height at ${vp.width}x${vp.height}`).toBeGreaterThanOrEqual(44);
            if (!smallestTarget || Math.min(w, h) < Math.min(smallestTarget.w, smallestTarget.h)) {
              smallestTarget = { route, vp: `${vp.width}x${vp.height}`, label: item.label, w, h };
            }
          }
        };

        await checkLocators("/simulate", [
          { label: "sim-play", loc: page.getByRole("button", { name: /^Play$/i }).first() },
          { label: "sim-replay", loc: page.getByRole("button", { name: /^Replay$/i }).first() },
          { label: "sim-new-seed", loc: page.getByTestId("new-seed-btn") },
          { label: "sim-shortcuts-help", loc: page.getByTestId("shortcuts-help-btn") },
          { label: "sim-controls", loc: page.getByTestId("mobile-controls-btn") },
          { label: "sim-show-zones", loc: page.getByTestId("show-zones-toggle") },
        ]);

        await page.goto("/squad", { waitUntil: "networkidle" });
        const seedBtnDirect = page.getByTestId("seed-xi-btn");
        if (!(await seedBtnDirect.isVisible().catch(() => false))) {
          await page.getByTestId("squad-more-actions-btn").click();
          const gooeySeedBtn = page.getByTestId("squad-seed-xi-btn");
          await expect
            .poll(async () => (await gooeySeedBtn.boundingBox())?.height ?? 0, { timeout: 2_000 })
            .toBeGreaterThanOrEqual(44);
          await checkLocators("/squad", [
            { label: "squad-seed-xi", loc: page.getByTestId("squad-seed-xi-btn") },
            { label: "squad-bench-all", loc: page.getByRole("button", { name: /^Bench All$/i }).first() },
            { label: "squad-clear", loc: page.getByRole("button", { name: /^Clear$/i }).first() },
          ]);
        } else {
          await checkLocators("/squad", [
            { label: "squad-seed-xi", loc: seedBtnDirect },
            { label: "squad-bench-all", loc: page.getByRole("button", { name: /^Bench All$/i }).first() },
            { label: "squad-clear", loc: page.getByRole("button", { name: /^Clear$/i }).first() },
          ]);
        }
      }
    }

    if (smallestTarget) {
      console.log(`[D12a SMALLEST_TAP_TARGET] ${JSON.stringify(smallestTarget)}`);
    }

    // 6. Leave team Undo toast via Settings modal
    await page.goto("/squad", { waitUntil: "networkidle" });
    if (isMobile) {
      await page.getByLabel("Open menu").click();
      await page.getByTestId("mobile-menu-sheet").getByRole("button", { name: /Settings/i }).click();
    } else {
      await page.getByLabel("Open settings").click();
    }
    await page.getByTestId("settings-leave-team-btn").click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId("leave-team-toast")).toBeVisible();
    await page.getByTestId("leave-team-undo-btn").click();
    await expect(page).toHaveURL(/\/squad/);

    expect(errors).toEqual([]);
  });
});
