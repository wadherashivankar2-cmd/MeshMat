import { test, expect } from "@playwright/test";

test.describe("D5 Demo Mode (?demo=1)", () => {
  test("scripted path is deterministic twice in a row, Reset demo restores start state, zero console errors", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    // Clear storage first so no prior team interferes
    await page.goto("/");
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });

    // Open /simulate?demo=1
    await page.goto("/simulate?demo=1", { waitUntil: "networkidle" });

    // Demo mode badge and Reset demo button must be visible
    await expect(page.getByTestId("demo-mode-badge")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("reset-demo-btn")).toBeVisible();

    const runScriptedPath = async () => {
      // Wait for the deterministic pass lane from ply_06 -> ply_09 (Edinson Cavani)
      const targetLane = page.locator("g[data-testid='lane-ply_09']").first();
      await expect(targetLane).toBeVisible({ timeout: 15_000 });
      await targetLane.focus();
      await targetLane.press("Enter");

      // Pass completes -> shoot-option becomes available
      await page.waitForTimeout(700);
      const shootOption = page.getByTestId("shoot-option");
      await expect(shootOption).toBeVisible({ timeout: 10_000 });
      await shootOption.dispatchEvent("click");

      // Shot resolves to GOAL with seed 16
      const banner = page.getByTestId("shot-result-banner");
      await expect(banner).toBeVisible({ timeout: 5_000 });
      const bannerText = (await banner.textContent()) || "";
      expect(bannerText.toUpperCase()).toContain("GOAL");
      await expect(page.getByTestId("score-counter")).toContainText("1");
      return bannerText.trim();
    };

    // Run 1
    const outcome1 = await runScriptedPath();

    // Reset demo restores exact starting state
    await page.getByTestId("reset-demo-btn").click();
    await expect(page.getByTestId("shot-result-banner")).toBeHidden({ timeout: 5_000 });
    await expect(page.getByTestId("score-counter")).toContainText("0");
    await expect(page.locator("g[data-testid='lane-ply_09']").first()).toBeVisible({
      timeout: 10_000,
    });

    // Run 2 (determinism check)
    const outcome2 = await runScriptedPath();
    expect(outcome2).toBe(outcome1);

    expect(errors).toEqual([]);
  });
});
