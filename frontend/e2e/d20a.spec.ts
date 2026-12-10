import { test, expect } from "@playwright/test";

test.describe("D20a Simulate Controls, Formation Lock & ?demo=1", () => {
  test("Tactical Style selector active, Formation selector removed from /simulate, unchanged in ?demo=1, zero console errors, no overflow", async ({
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

    // Launch Demo XI -> /squad, then navigate to /simulate
    await page.getByRole("button", { name: /Launch Demo XI/i }).click();
    await expect(page).toHaveURL(/\/squad/);
    await page.goto("/simulate", { waitUntil: "networkidle" });
    await page.getByTestId("sim-pitch").waitFor({ state: "visible", timeout: 15_000 });

    const dismiss = page.getByTestId("dismiss-simulate-hint");
    if (await dismiss.isVisible().catch(() => false)) {
      await dismiss.click();
    }

    // 1. Manager guide & Manager Mindset removed from /simulate; Tactical Style drives simulation
    await expect(page.getByTestId("manager-guide-toggle")).toHaveCount(0);
    await expect(page.getByTestId("sim-manager-fit")).toHaveCount(0);

    if (isMobile) {
      await page.getByTestId("mobile-controls-btn").click();
    }
    await expect(page.getByLabel("Manager Mindset")).toHaveCount(0);
    await expect(page.getByTestId("sim-formation-select")).toHaveCount(0);

    const styleSelect = page.getByLabel("Tactical Style");
    await expect(styleSelect).toBeVisible();
    await styleSelect.selectOption("tiki_taka");
    await expect(styleSelect).toHaveValue("tiki_taka");
    await styleSelect.selectOption("low_block");
    await expect(styleSelect).toHaveValue("low_block");
    await styleSelect.selectOption("gegenpressing");
    await expect(styleSelect).toHaveValue("gegenpressing");

    if (isMobile) {
      await page.getByLabel("Close controls").click();
    }

    // 4. ?demo=1 loads cleanly with no Formation selector
    await page.goto("/simulate?demo=1", { waitUntil: "networkidle" });
    await expect(page.getByTestId("demo-mode-badge")).toBeVisible({ timeout: 15_000 });
    if (isMobile) {
      await page.getByTestId("mobile-controls-btn").click();
    }
    await expect(page.getByTestId("sim-formation-select")).toHaveCount(0);
    if (isMobile) {
      await page.getByLabel("Close controls").click();
    }

    const overflowFinal = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflowFinal).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
});
