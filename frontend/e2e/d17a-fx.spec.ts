import { expect, test } from "@playwright/test";

test.describe("D17a Cosmetic FX", () => {
  test("/squad flip card, Clear + undo, zero console errors, no overflow", async ({
    page,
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

    await page.getByRole("button", { name: /Launch Demo XI/i }).click();
    await expect(page).toHaveURL(/\/squad/);

    // Ensure bench drawer is expanded (collapsed by default on mobile)
    const benchToggle = page.locator("button[aria-expanded]").filter({ hasText: /Bench \(/i }).first();
    await expect(benchToggle).toBeVisible({ timeout: 15_000 });
    if ((await benchToggle.getAttribute("aria-expanded")) === "false") {
      await benchToggle.click();
    }

    // Flip card button toggles aria-pressed and shows canAlsoPlay or fallback text
    const flipBtn = page.locator("[data-testid^='flip-card-btn-']").first();
    await expect(flipBtn).toBeVisible({ timeout: 10_000 });
    const flipBox = await flipBtn.boundingBox();
    expect(flipBox).not.toBeNull();
    expect(flipBox!.width).toBeGreaterThanOrEqual(44);
    expect(flipBox!.height).toBeGreaterThanOrEqual(44);

    await expect(flipBtn).toHaveAttribute("aria-pressed", "false");
    await flipBtn.click();
    await expect(flipBtn).toHaveAttribute("aria-pressed", "true");

    const backFace = page.locator("[data-testid^='flip-card-back-']").first();
    await expect(backFace).toHaveAttribute("aria-hidden", "false");
    const backText = (await backFace.textContent()) || "";
    expect(backText.length).toBeGreaterThan(0);
    expect(
      backText.includes("Also plays:") || backText.includes("No extra positions set")
    ).toBe(true);

    // Keyboard Space toggles back
    await flipBtn.focus();
    await flipBtn.press("Space");
    await expect(flipBtn).toHaveAttribute("aria-pressed", "false");

    // Clear empties squad immediately and Undo restores it (1800ms hold)
    const clearBtn = page.getByRole("button", { name: /^Clear$/i });
    await expect(clearBtn).toBeEnabled();
    await clearBtn.dispatchEvent("pointerdown");
    await page.waitForTimeout(1900);
    await clearBtn.dispatchEvent("pointerup");

    await expect(page.getByText(/0\/11\s+Fielded/i)).toBeVisible({ timeout: 5_000 });
    const undoBtn = page.getByTestId("squad-undo-btn");
    await expect(undoBtn).toBeVisible({ timeout: 5_000 });
    await undoBtn.click();
    await expect(page.getByText(/11\/11\s+Fielded/i)).toBeVisible({ timeout: 5_000 });

    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflowX).toBe(0);

    expect(errors).toEqual([]);
  });

  test("/intelligence exploded view toggle & node selection, zero console errors, no overflow", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    await page.goto("/intelligence", { waitUntil: "networkidle" });

    const toggle = page.getByTestId("exploded-view-toggle");
    await expect(toggle).toBeVisible({ timeout: 10_000 });
    const toggleBox = await toggle.boundingBox();
    expect(toggleBox).not.toBeNull();
    expect(toggleBox!.height).toBeGreaterThanOrEqual(44);

    const svg = page.getByTestId("relate-graph-svg");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(svg).toHaveAttribute("data-exploded", "false");

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(svg).toHaveAttribute("data-exploded", "true");
    await expect(page.getByTestId("exploded-layer-rail")).toBeVisible();

    // Clicking a node in exploded view still shows edges and evidence
    const firstNode = page.locator("[data-testid^='graph-node-']").first();
    await firstNode.click();
    await expect(page.getByTestId("selected-node-edges")).toBeVisible();
    await expect(page.getByTestId("selected-node-evidence")).toBeVisible();

    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflowX).toBe(0);

    expect(errors).toEqual([]);
  });

  test("prefers-reduced-motion: reduce leaves no animation classes", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });

    await page.goto("/");
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.reload({ waitUntil: "networkidle" });

    await page.getByRole("button", { name: /Launch Demo XI/i }).click();
    await expect(page).toHaveURL(/\/squad/);

    const benchToggle = page.locator("button[aria-expanded]").filter({ hasText: /Bench \(/i }).first();
    await expect(benchToggle).toBeVisible({ timeout: 15_000 });
    if ((await benchToggle.getAttribute("aria-expanded")) === "false") {
      await benchToggle.click();
    }

    // Flip a card and clear squad under reduced motion
    await page.locator("[data-testid^='flip-card-btn-']").first().click();
    const clearReducedBtn = page.getByRole("button", { name: /^Clear$/i });
    await clearReducedBtn.dispatchEvent("pointerdown");
    await page.waitForTimeout(1900);
    await clearReducedBtn.dispatchEvent("pointerup");

    const fxAnimCount = await page.evaluate(() => {
      return document.querySelectorAll(
        ".fx-blueprint-active, .fx-flip-scene, .fx-flip-inner, .fx-gravity-token"
      ).length;
    });
    expect(fxAnimCount).toBe(0);
  });
});
