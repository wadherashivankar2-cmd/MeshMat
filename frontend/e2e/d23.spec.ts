import { expect, test } from "@playwright/test";

test.describe("D23 Effects Visible and Proven", () => {
  test("Home particle football, ?fx=1 hyperspace tunnel, /squad blueprint, flip hint, gravity, auto-build cursors, and /intelligence exploded view", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    // 1. Home (/): Hero football is visible, has non-zero size & painted SVG content
    await page.goto("/?fx=1");
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.reload({ waitUntil: "networkidle" });

    const heroFootball = page.getByTestId("hero-football");
    await expect(heroFootball).toBeVisible({ timeout: 10_000 });
    const heroBox = await heroFootball.boundingBox();
    expect(heroBox).not.toBeNull();
    expect(heroBox!.width).toBeGreaterThan(0);
    expect(heroBox!.height).toBeGreaterThan(0);

    const hasPaintedSvg = await heroFootball.evaluate((el) => {
      const shapes = Array.from(el.querySelectorAll("svg path, svg circle"));
      for (const s of shapes) {
        const fill = window.getComputedStyle(s).fill;
        if (fill && fill !== "none" && fill !== "transparent" && fill !== "rgba(0, 0, 0, 0)") {
          return true;
        }
      }
      return false;
    });
    expect(hasPaintedSvg).toBe(true);

    // Move pointer over hero football
    await page.mouse.move(heroBox!.x + heroBox!.width / 2, heroBox!.y + heroBox!.height / 2);

    const homeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(homeOverflow).toBeLessThanOrEqual(0);

    // 2. Route change with ?fx=1 triggers Hyperspace tunnel overlay and removes it after ~600ms
    await page.getByRole("button", { name: /Launch Demo XI/i }).click();
    await expect(page).toHaveURL(/\/squad/, { timeout: 15_000 });

    const tunnel = page.getByTestId("hyperspace-tunnel");
    const tunnelSeen = await tunnel
      .waitFor({ state: "attached", timeout: 550 })
      .then(() => true)
      .catch(() => false);
    expect(tunnelSeen).toBe(true);
    await expect(tunnel).toHaveCount(0, { timeout: 1500 });

    // 3. Blueprint reveal plays on /squad entry AND on full page reload
    const blueprintLines = page.getByTestId("pitch-blueprint-lines");
    await expect(blueprintLines).toBeVisible({ timeout: 10_000 });
    await expect(blueprintLines).toHaveClass(/fx-blueprint-active/, { timeout: 2_000 });

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("pitch-blueprint-lines")).toHaveClass(/fx-blueprint-active/, {
      timeout: 3_000,
    });

    // 4. Flip button is visible (>= 44px) and one-time "Flip for details" tooltip appears once
    await page.evaluate(() => {
      localStorage.removeItem("meshmat:fx:flip-hint-seen");
    });
    await page.reload({ waitUntil: "networkidle" });

    const flipHint = page.getByTestId("flip-hint-tooltip");
    await expect(flipHint).toBeVisible({ timeout: 5_000 });
    await expect(flipHint).toHaveText("Flip for details");

    const flipTokenBtn = page.locator("[data-testid^='flip-token-btn-']").first();
    await expect(flipTokenBtn).toBeVisible({ timeout: 5_000 });
    const flipBox = await flipTokenBtn.boundingBox();
    expect(flipBox).not.toBeNull();
    expect(flipBox!.width).toBeGreaterThanOrEqual(44);
    expect(flipBox!.height).toBeGreaterThanOrEqual(44);

    // Clicking flip dismisses hint, and reload does not show it again
    await flipTokenBtn.click();
    await expect(flipHint).toHaveCount(0);
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByTestId("flip-hint-tooltip")).toHaveCount(0);

    // 5. Gravity on Clear (hold 1.8s) & Auto-build cursors on Auto-build
    const clearBtn = page.getByRole("button", { name: /^Clear$/i });
    await clearBtn.dispatchEvent("pointerdown");
    await page.waitForTimeout(1900);
    await clearBtn.dispatchEvent("pointerup");
    const gravitySeen = await page
      .locator(".fx-gravity-token")
      .first()
      .waitFor({ state: "attached", timeout: 800 })
      .then(() => true)
      .catch(() => false);
    expect(gravitySeen).toBe(true);
    await expect(page.getByText(/0\/11\s+Fielded/i)).toBeVisible({ timeout: 5_000 });

    const autoBuildBtn = page.getByTestId("seed-xi-btn");
    if (await autoBuildBtn.isVisible().catch(() => false)) {
      await autoBuildBtn.click();
    } else {
      await page.getByTestId("squad-more-actions-btn").click();
      await page.getByTestId("squad-seed-xi-btn").click();
    }
    const autoOverlay = page.getByTestId("auto-build-overlay");
    const autoSeen = await autoOverlay
      .waitFor({ state: "attached", timeout: 800 })
      .then(() => true)
      .catch(() => false);
    expect(autoSeen).toBe(true);
    await expect(autoOverlay).toHaveCount(0, { timeout: 2_500 });

    const squadOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(squadOverflow).toBeLessThanOrEqual(0);

    // 6. Exploded view on /intelligence: 1.5s first-visit auto-demo + toggle changes layer transforms
    await page.goto("/intelligence", { waitUntil: "domcontentloaded" });
    const svg = page.getByTestId("relate-graph-svg");
    await expect(svg).toBeVisible({ timeout: 10_000 });

    // Auto-demo should explode then return to collapsed
    await expect(svg).toHaveAttribute("data-exploded", "true", { timeout: 2_000 });
    await expect(svg).toHaveAttribute("data-exploded", "false", { timeout: 3_000 });

    const toggle = page.getByTestId("exploded-view-toggle");
    await expect(toggle).toBeVisible();
    const firstNode = page.locator("[data-testid^='graph-node-']").first();
    const collapsedTransform = await firstNode.evaluate(
      (el) => window.getComputedStyle(el).transform
    );

    await toggle.click();
    await expect(svg).toHaveAttribute("data-exploded", "true");
    await expect(page.getByTestId("exploded-layer-rail")).toBeVisible();
    const explodedTransform = await firstNode.evaluate(
      (el) => window.getComputedStyle(el).transform
    );
    expect(explodedTransform).not.toBe(collapsedTransform);

    const intelOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(intelOverflow).toBeLessThanOrEqual(0);

    expect(errors).toEqual([]);
  });

  test("reducedMotion: none of the effects mount, zero console errors, no overflow", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/?fx=1");
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.reload({ waitUntil: "networkidle" });

    // Hero football stays visible under reducedMotion with animation-name: none
    await page.waitForTimeout(350);
    const reducedHeroFootball = page.getByTestId("hero-football");
    await expect(reducedHeroFootball).toHaveCount(1);
    const reducedAnimName = await reducedHeroFootball.evaluate(
      (el) => window.getComputedStyle(el).animationName
    );
    expect(reducedAnimName).toBe("none");
    await expect(page.getByTestId("liquid-cursor-reveal")).toHaveCount(0);

    // Route change with ?fx=1 under reducedMotion must NOT mount hyperspace tunnel
    await page.getByRole("button", { name: /Launch Demo XI/i }).click();
    await expect(page).toHaveURL(/\/squad/, { timeout: 15_000 });
    await expect(page.getByTestId("hyperspace-tunnel")).toHaveCount(0);

    // Blueprint reveal and flip hint must NOT mount under reducedMotion
    await expect(page.getByTestId("pitch-blueprint-lines")).not.toHaveClass(/fx-blueprint-active/);
    await expect(page.getByTestId("flip-hint-tooltip")).toHaveCount(0);

    // Clear and Auto-build must NOT mount gravity or auto-build cursors
    const reducedClearBtn = page.getByRole("button", { name: /^Clear$/i });
    await reducedClearBtn.dispatchEvent("pointerdown");
    await page.waitForTimeout(1900);
    await reducedClearBtn.dispatchEvent("pointerup");
    await expect(page.locator(".fx-gravity-token")).toHaveCount(0);
    const reducedSeedBtn = page.getByTestId("seed-xi-btn");
    if (await reducedSeedBtn.isVisible().catch(() => false)) {
      await reducedSeedBtn.click();
    } else {
      await page.getByTestId("squad-more-actions-btn").click();
      await page.getByTestId("squad-seed-xi-btn").click();
    }
    await expect(page.getByTestId("auto-build-overlay")).toHaveCount(0);

    // /intelligence must NOT auto-demo exploded view
    await page.goto("/intelligence", { waitUntil: "networkidle" });
    await expect(page.getByTestId("relate-graph-svg")).toHaveAttribute("data-exploded", "false");

    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflowX).toBeLessThanOrEqual(0);

    expect(errors).toEqual([]);
  });
});
