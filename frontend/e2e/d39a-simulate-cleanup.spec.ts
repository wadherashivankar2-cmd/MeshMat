import { test, expect } from "@playwright/test";

test.describe("D39a Simulate Cleanup & Thin Sharp Arrows", () => {
  test("removes Formation selector & throw-in/free-kick scenarios, keeps Manager Mindset, uses squad formation, renders thin sharp arrows, and passes ?demo=1", async ({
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

    // 1. Establish demo team session via Launch Demo XI, then seed 4-2-3-1 & removed scenario via addInitScript
    await page.goto("/");
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Launch Demo XI/i }).click();
    await expect(page).toHaveURL(/\/squad/);
    await expect(page.locator("[data-testid^='pitch-slot-']").first()).toBeVisible({ timeout: 15_000 });

    await page.addInitScript(() => {
      if (sessionStorage.getItem("d39a_seeded")) return;
      sessionStorage.setItem("d39a_seeded", "1");
      const raw = localStorage.getItem("meshmat:v2:store");
      const store = raw ? JSON.parse(raw) : {};
      const slots4231 = [
        { x: 12, y: 50 },
        { x: 28, y: 16 },
        { x: 28, y: 38 },
        { x: 28, y: 62 },
        { x: 28, y: 84 },
        { x: 44, y: 36 },
        { x: 44, y: 64 },
        { x: 64, y: 22 },
        { x: 66, y: 50 },
        { x: 64, y: 78 },
        { x: 84, y: 50 },
      ];
      const existingPlayers = Array.isArray(store.squad?.players) ? store.squad.players : [];
      const updatedPlayers = existingPlayers.map((p: any, idx: number) =>
        slots4231[idx] ? { ...p, x: slots4231[idx].x, y: slots4231[idx].y } : p
      );
      store.squad = {
        ...(store.squad || {}),
        formationId: "4-2-3-1",
        formationName: "4-2-3-1",
        ...(updatedPlayers.length > 0 ? { players: updatedPlayers } : {}),
      };
      store.simulate = {
        ...(store.simulate || {}),
        scenarioMode: "throw_in",
        playstyle: "possession",
        opponentShape: "4_4_2",
        selectedManager: "Brian Clough",
        playSeed: 16,
      };
      localStorage.setItem("meshmat:v2:store", JSON.stringify(store));
      localStorage.setItem("meshmat:simulate-hint-dismissed", "1");
    });

    await page.goto("/simulate", { waitUntil: "networkidle" });
    await expect(page.getByTestId("sim-pitch")).toBeVisible({ timeout: 15_000 });

    if (isMobile) {
      await page.getByTestId("mobile-controls-btn").click();
    }

    // Sidebar has no Formation control
    await expect(page.getByTestId("sim-formation-select")).toHaveCount(0);
    await expect(page.getByLabel("Formation")).toHaveCount(0);

    // Scenario selector lists open_play, no throw_in or free_kick
    const scenarioSelect = page.getByLabel("Match Scenario");
    await expect(scenarioSelect).toBeVisible();
    const scenarioValues = await scenarioSelect
      .locator("option")
      .evaluateAll((opts) => opts.map((o) => (o as HTMLOptionElement).value));
    expect(scenarioValues).toContain("open_play");
    expect(scenarioValues).not.toContain("throw_in");
    expect(scenarioValues).not.toContain("free_kick");

    // Removed scenario in localStorage loaded as open_play
    await expect(scenarioSelect).toHaveValue("open_play");

    // Manager Mindset is still present
    const managerSelect = page.getByLabel("Manager Mindset");
    await expect(managerSelect).toBeVisible();

    if (isMobile) {
      await page.getByLabel("Close controls").click();
    }

    // 4-2-3-1 formation renders 1 GK, 4 defenders, 5 midfielders, 1 striker (line counts)
    const playerCoords4231 = await page
      .locator("[data-testid^='user-player-']")
      .evaluateAll((els) =>
        els.map((el) => ({
          id: el.getAttribute("data-testid") || "",
          left: parseFloat((el as HTMLElement).style.left),
          top: parseFloat((el as HTMLElement).style.top),
        }))
      );
    expect(playerCoords4231.length).toBe(11);
    // In 4-2-3-1, only 1 forward sits at the furthest attacking line (x > 70 in landscape, y < 30 in portrait)
    const attackers4231 = playerCoords4231.filter((p) => (isMobile ? p.top < 30 : p.left > 70));
    expect(attackers4231.length).toBe(1);

    // 2. Measure primary arrow geometry from DOM
    const firstLane = page
      .locator("g[data-testid^='lane-']:not([data-testid^='lane-pill-'])")
      .first();
    await expect(firstLane).toBeVisible({ timeout: 15_000 });

    const primaryGeom = await firstLane.evaluate((g) => {
      const targetId = (g.getAttribute("data-testid") || "").replace("lane-", "");
      const lines = Array.from(g.querySelectorAll("line"));
      const visibleLine = lines.find((l) => l.getAttribute("stroke") !== "transparent")!;
      const head = g.querySelector("polygon")!;
      const svg = g.closest("svg")!;
      const svgRect = svg.getBoundingClientRect();
      const headRect = head.getBoundingClientRect();
      const targetEl = document.querySelector(`[data-testid="user-player-${targetId}"] .rounded-full.border-\\[3px\\]`)!;
      const targetRect = targetEl.getBoundingClientRect();
      const targetCenter = {
        x: targetRect.left + targetRect.width / 2,
        y: targetRect.top + targetRect.height / 2,
      };
      const tokenRadiusPx = targetRect.width / 2;

      const x2 = parseFloat(visibleLine.getAttribute("x2") || "0");
      const y2 = parseFloat(visibleLine.getAttribute("y2") || "0");
      const isPortrait = Boolean(g.closest("g[transform*='rotate(-90)']"));
      const lineEndScreen = isPortrait
        ? {
            x: svgRect.left + (y2 / 100) * svgRect.width,
            y: svgRect.top + (1 - x2 / 100) * svgRect.height,
          }
        : {
            x: svgRect.left + (x2 / 100) * svgRect.width,
            y: svgRect.top + (y2 / 100) * svgRect.height,
          };
      const lineEndDistToTarget = Math.hypot(
        lineEndScreen.x - targetCenter.x,
        lineEndScreen.y - targetCenter.y
      );

      return {
        strokeWidth: parseFloat(visibleLine.getAttribute("stroke-width") || "0"),
        headWidthPx: headRect.width,
        headHeightPx: headRect.height,
        lineEndDistToTarget,
        tokenRadiusPx,
      };
    });

    expect(primaryGeom.strokeWidth).toBeLessThanOrEqual(2);
    expect(Math.max(primaryGeom.headWidthPx, primaryGeom.headHeightPx)).toBeLessThanOrEqual(12);
    expect(Math.min(primaryGeom.headWidthPx, primaryGeom.headHeightPx)).toBeLessThanOrEqual(8);
    expect(primaryGeom.lineEndDistToTarget).toBeGreaterThanOrEqual(primaryGeom.tokenRadiusPx - 0.5);

    // Trigger secondary lanes via More options toggle or pass to check secondary stroke < primary
    const moreBtn = page.getByRole("button", { name: /More options/i });
    if (await moreBtn.isVisible().catch(() => false)) {
      await moreBtn.click();
      const secLane = page
        .locator("g[data-testid^='secondary-lane-']:not([data-testid^='secondary-lane-pill-'])")
        .first();
      if (await secLane.isVisible({ timeout: 3000 }).catch(() => false)) {
        const secStroke = await secLane.evaluate((g) => {
          const lines = Array.from(g.querySelectorAll("line"));
          const visibleLine = lines.find((l) => l.getAttribute("stroke") !== "transparent")!;
          return parseFloat(visibleLine.getAttribute("stroke-width") || "0");
        });
        expect(secStroke).toBeLessThan(primaryGeom.strokeWidth);
      }
    }

    // 3. Stored 4-3-3 stays 4-3-3 for every manager
    await page.evaluate(() => {
      const raw = localStorage.getItem("meshmat:v2:store");
      const store = raw ? JSON.parse(raw) : {};
      store.squad = { ...(store.squad || {}), formationId: "4-3-3", formationName: "4-3-3" };
      if (store.simulate) {
        delete store.simulate.formationLocked;
      }
      localStorage.setItem("meshmat:v2:store", JSON.stringify(store));
    });
    await page.goto("/simulate", { waitUntil: "networkidle" });
    await expect(page.getByTestId("sim-pitch")).toBeVisible({ timeout: 15_000 });

    const getPositions = () =>
      page.locator("[data-testid^='user-player-']").evaluateAll((els) =>
        els.map((el) => ({
          id: el.getAttribute("data-testid"),
          left: (el as HTMLElement).style.left,
          top: (el as HTMLElement).style.top,
        }))
      );

    const basePositions = await getPositions();
    for (const mgr of ["Brian Clough", "Pep Guardiola", "José Mourinho", "Ralf Rangnick"]) {
      if (isMobile) {
        await page.getByTestId("mobile-controls-btn").click();
      }
      await page.getByLabel("Manager Mindset").selectOption(mgr);
      if (isMobile) {
        await page.getByLabel("Close controls").click();
      }
      await expect(page.getByTestId("sim-pitch")).toBeVisible();
      const currentPositions = await getPositions();
      expect(currentPositions).toEqual(basePositions);
    }

    // 4. ?demo=1 still starts with Stiller (ply_06)
    await page.goto("/simulate?demo=1", { waitUntil: "networkidle" });
    await expect(page.getByTestId("demo-mode-badge")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("user-player-ply_06")).toHaveAttribute("data-ball-holder", "true");

    // 5. No horizontal overflow & no console errors
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
});
