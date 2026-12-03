import { expect, test } from "@playwright/test";

test.describe("D22 Goalkeeper kickoff, opponent strength label, and style override reset", () => {
  test("non-demo kickoff starts with GK in 4-3-3, 5-4-1, 3-5-2; demo keeps ply_06; opponent strength hint updates live; style override resets", async ({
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
    await page.reload({ waitUntil: "networkidle" });

    // Launch Demo XI -> /squad
    await page.getByRole("button", { name: /Launch Demo XI/i }).click();
    await expect(page).toHaveURL(/\/squad/);
    await expect(page.locator("[data-testid^='pitch-slot-']").first()).toBeVisible({
      timeout: 15_000,
    });

    // Check GK kickoff across 4-3-3, 5-4-1, 3-5-2 on non-demo /simulate
    for (const formation of ["4-3-3", "5-4-1", "3-5-2"] as const) {
      await page.goto("/squad", { waitUntil: "networkidle" });
      const formSelect = page.getByLabel("Formation").last();
      await expect(formSelect).toBeVisible({ timeout: 15_000 });
      await formSelect.selectOption(formation);

      await page.goto("/simulate", { waitUntil: "networkidle" });
      const gkToken = page.locator("[data-testid='user-player-ply_01']");
      await expect(gkToken).toBeVisible({ timeout: 15_000 });
      await expect(gkToken).toHaveAttribute("data-position", "GK");
      await expect(gkToken).toHaveAttribute("data-ball-holder", "true");

      // First lanes come from the GK
      const lanes = page.locator("g[data-testid^='lane-']:not([data-testid^='lane-pill-'])");
      await expect(lanes.first()).toBeVisible({ timeout: 15_000 });
      const fromIds = await lanes.evaluateAll((els) =>
        els.map((el) => el.getAttribute("data-from-id"))
      );
      expect(fromIds.length).toBeGreaterThan(0);
      for (const id of fromIds) {
        expect(id).toBe("ply_01");
      }
    }

    // Check Opponent strength hint & Tactical Style override on /simulate
    if (isMobile) {
      await page.getByTestId("mobile-controls-btn").click();
    }

    const hint = page.getByTestId("opponent-strength-hint");
    await expect(hint).toBeVisible();
    await expect(hint).toHaveText("Opponent strength 74 (rates fitted to StatsBomb data)");
    await expect(page.getByText(/Calibrated to Professional/i)).toHaveCount(0);

    const oppLevelSelect = page.getByLabel("Opponent level");
    await oppLevelSelect.selectOption("Weak");
    await expect(hint).toHaveText("Opponent strength 50 (rates fitted to StatsBomb data)");
    await oppLevelSelect.selectOption("Average");
    await expect(hint).toHaveText("Opponent strength 62 (rates fitted to StatsBomb data)");
    await oppLevelSelect.selectOption("Elite");
    await expect(hint).toHaveText("Opponent strength 85 (rates fitted to StatsBomb data)");
    await oppLevelSelect.selectOption("Strong");
    await expect(hint).toHaveText("Opponent strength 74 (rates fitted to StatsBomb data)");

    // Style override & Reset to manager style
    await page.getByLabel("Manager Mindset").selectOption("Pep Guardiola");
    await expect(page.getByTestId("style-override-note")).toHaveCount(0);

    await page.getByLabel("Tactical Style").selectOption("gegenpressing");
    const overrideNote = page.getByTestId("style-override-note");
    await expect(overrideNote).toBeVisible();
    await expect(overrideNote).toHaveText("Style override (manager: Pep Guardiola)");
    const fontSize = await overrideNote.evaluate((el) =>
      parseFloat(window.getComputedStyle(el).fontSize)
    );
    expect(fontSize).toBeGreaterThanOrEqual(12);

    await page.getByTestId("reset-manager-style-btn").click();
    await expect(page.getByLabel("Tactical Style")).toHaveValue("tiki_taka");
    await expect(page.getByTestId("style-override-note")).toHaveCount(0);

    if (isMobile) {
      await page.getByLabel("Close controls").click();
    }

    // ?demo=1 keeps ply_06 (Stiller) as kickoff holder
    await page.goto("/simulate?demo=1", { waitUntil: "networkidle" });
    const confirmDemo = page.getByRole("button", { name: /Switch to demo/i });
    if (await confirmDemo.isVisible({ timeout: 2000 }).catch(() => false)) {
      await confirmDemo.click();
    }
    const demoHolder = page.locator("[data-testid='user-player-ply_06']");
    await expect(demoHolder).toBeVisible({ timeout: 15_000 });
    await expect(demoHolder).toHaveAttribute("data-ball-holder", "true");

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
});
