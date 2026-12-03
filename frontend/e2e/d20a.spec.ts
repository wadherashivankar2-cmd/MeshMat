import { test, expect } from "@playwright/test";

test.describe("D20a Manager Default Formation, Manager Fit & Guide", () => {
  test("default formation per manager, locked after user picks formation, unchanged in ?demo=1, guide toggles & switches, zero console errors, no overflow", async ({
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

    // 1. Guide starts collapsed, toggles open, and 4 chips switch text (>= 12px)
    const guideBtn = page.getByTestId("manager-guide-toggle");
    await expect(guideBtn).toBeVisible();
    await expect(guideBtn).toHaveAttribute("aria-expanded", "false");

    await guideBtn.click();
    await expect(guideBtn).toHaveAttribute("aria-expanded", "true");
    const guidePanel = page.getByTestId("manager-guide-panel");
    await expect(guidePanel).toBeVisible();

    const details = page.getByTestId("manager-guide-details");
    await page.getByTestId("manager-guide-chip-pep").click();
    await expect(details).toContainText("4-3-3");
    await page.getByTestId("manager-guide-chip-mourinho").click();
    await expect(details).toContainText("4-2-3-1");
    await page.getByTestId("manager-guide-chip-rangnick").click();
    await expect(details).toContainText("4-4-2");
    await page.getByTestId("manager-guide-chip-clough").click();
    await expect(details).toContainText("4-4-2");

    const fontSizePx = await details.evaluate((el) =>
      parseFloat(window.getComputedStyle(el).fontSize)
    );
    expect(fontSizePx).toBeGreaterThanOrEqual(12);

    // Check no horizontal overflow with guide open
    const overflowGuide = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflowGuide).toBeLessThanOrEqual(0);

    // Collapse guide again
    await guideBtn.click();
    await expect(guideBtn).toHaveAttribute("aria-expanded", "false");

    // 2. Manager fit label visible in team comparison
    const fitLabel = page.getByTestId("sim-manager-fit").locator("visible=true").first();
    await expect(fitLabel).toBeVisible();
    await expect(fitLabel).toContainText("Manager fit (design assumption)");

    // 3. Default formation per manager before any action
    if (isMobile) {
      await page.getByTestId("mobile-controls-btn").click();
    }
    const managerSelect = page.getByLabel("Manager Mindset");
    const formationSelect = page.getByTestId("sim-formation-select");

    await expect(managerSelect).toHaveValue("Brian Clough");
    await expect(formationSelect).toHaveValue("4-4-2");

    await managerSelect.selectOption("Pep Guardiola");
    await expect(formationSelect).toHaveValue("4-3-3");

    await managerSelect.selectOption("José Mourinho");
    await expect(formationSelect).toHaveValue("4-2-3-1");

    await managerSelect.selectOption("Ralf Rangnick");
    await expect(formationSelect).toHaveValue("4-4-2");

    // 4. Once the user picks a formation, changing manager never overrides it
    await formationSelect.selectOption("3-5-2");
    await expect(formationSelect).toHaveValue("3-5-2");

    await managerSelect.selectOption("Pep Guardiola");
    await expect(formationSelect).toHaveValue("3-5-2");

    await managerSelect.selectOption("José Mourinho");
    await expect(formationSelect).toHaveValue("3-5-2");

    if (isMobile) {
      await page.getByLabel("Close controls").click();
    }

    // 5. ?demo=1 never applies manager default override (stays 4-3-3)
    await page.goto("/simulate?demo=1", { waitUntil: "networkidle" });
    await expect(page.getByTestId("demo-mode-badge")).toBeVisible({ timeout: 15_000 });
    if (isMobile) {
      await page.getByTestId("mobile-controls-btn").click();
    }
    await expect(page.getByTestId("sim-formation-select")).toHaveValue("4-3-3");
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
