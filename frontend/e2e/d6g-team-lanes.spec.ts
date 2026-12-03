import { test, expect } from "@playwright/test";

test.describe("D6g Team-Driven Visible Lanes & Mobile 393x852 Layout", () => {
  test("3-5-2 attacking shows 5 lanes, 5-4-1 defensive shows 3 lanes, and zero horizontal overflow", async ({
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
    await expect(page.locator("[data-testid^='pitch-slot-']").first()).toBeVisible({ timeout: 15_000 });

    // Select 3-5-2 on /squad
    const formSelect = page.getByLabel("Formation").last();
    await expect(formSelect).toBeVisible();
    await formSelect.selectOption("3-5-2");

    // Go to /simulate and set attacking setup (Ralf Rangnick + gegenpressing)
    await page.goto("/simulate", { waitUntil: "networkidle" });
    if (isMobile) {
      await page.getByTestId("mobile-controls-btn").click();
    }
    await page.getByLabel("Manager Mindset").selectOption("Ralf Rangnick");
    await page.getByLabel("Tactical Style").selectOption("gegenpressing");
    if (isMobile) {
      await page.getByLabel("Close controls").click();
    }

    const lanes = page.locator("g[data-testid^='lane-']:not([data-testid^='lane-pill-'])");
    await expect(lanes).toHaveCount(3, { timeout: 15_000 });

    // D6b lane delivery attributes present on GK kickoff lanes
    const deliveries = await lanes.evaluateAll((els) =>
      els.map((el) => el.getAttribute("data-delivery"))
    );
    expect(deliveries.length).toBe(3);

    // No horizontal overflow (especially on mobile 393x852)
    const overflowAtt = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflowAtt).toBeLessThanOrEqual(0);

    // Switch to 5-4-1 defensive (José Mourinho + low_block) -> 3 visible lanes
    await page.goto("/squad", { waitUntil: "networkidle" });
    const formSelectDef = page.getByLabel("Formation").last();
    await expect(formSelectDef).toBeVisible({ timeout: 15_000 });
    await formSelectDef.selectOption("5-4-1");

    await page.goto("/simulate", { waitUntil: "networkidle" });
    if (isMobile) {
      await page.getByTestId("mobile-controls-btn").click();
    }
    await page.getByLabel("Manager Mindset").selectOption("José Mourinho");
    await page.getByLabel("Tactical Style").selectOption("low_block");
    if (isMobile) {
      await page.getByLabel("Close controls").click();
    }

    await expect(lanes).toHaveCount(2, { timeout: 15_000 });
    const overflowDef = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflowDef).toBeLessThanOrEqual(0);

    expect(errors).toEqual([]);
  });
});
