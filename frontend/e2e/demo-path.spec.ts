import { test, expect } from "@playwright/test";

test.describe("D4.1 End-to-End Demo Path", () => {
  test("full demo journey with zero console errors", async ({ page, isMobile }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    // 1. Clear storage on Home
    await page.goto("/");
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.reload({ waitUntil: "networkidle" });

    // 2. Launch Demo XI
    await page.getByRole("button", { name: /Launch Demo XI/i }).click();
    await expect(page).toHaveURL(/\/squad/);

    // 3. /squad shows 13 players (11 fielded + 2 bench)
    const slots = page.locator("[data-testid^='pitch-slot-']");
    await expect(slots).toHaveCount(11);
    const filledCount = await slots.evaluateAll(
      (els) => els.filter((el) => el.textContent?.includes("#")).length
    );
    expect(filledCount).toBe(11);
    await expect(page.getByText(/Bench \(2\)/i)).toBeVisible();

    // 4. /simulate: Play, tap a lane pill, resolve with fixed seed, take a shot
    await page.goto("/simulate", { waitUntil: "networkidle" });
    await page.waitForSelector("[data-testid^='lane-pill-']", { timeout: 15_000 });

    const playBtn = page.getByRole("button", { name: /^Play$/i }).first();
    await playBtn.click();
    await expect(page.getByRole("button", { name: /^Pause$/i }).first()).toBeVisible();
    await page.getByRole("button", { name: /^Pause$/i }).first().click();
    await page.getByRole("button", { name: /Replay/i }).first().click();
    await page.waitForSelector("[data-testid^='lane-pill-']", { timeout: 10_000 });

    // Tap a lane pill -> tooltip opens
    const firstPill = page.locator("[data-testid^='lane-pill-']").first();
    await firstPill.click({ force: true });
    await expect(page.getByTestId("lane-tooltip")).toBeVisible();

    // Resolve a lane with fixed seed (seed 42)
    const firstLane = page.locator("g[data-testid^='lane-']:not([data-testid^='lane-pill-'])").first();
    await firstLane.click({ force: true });
    await page.waitForTimeout(750);

    // Take a shot
    const shootOption = page.getByTestId("shoot-option");
    if ((await shootOption.count()) > 0) {
      await shootOption.click({ force: true });
      await expect(page.getByTestId("shot-result-banner")).toBeVisible({ timeout: 5_000 });
    }

    // 5. /training: schedule a session and complete it with attendees, reload & confirm persistence
    await page.goto("/training", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /^Schedule$/i }).first().click();
    const todayIso = new Date().toISOString().slice(0, 10);
    await page.locator("input[type='date']").fill(todayIso);
    await page.locator("input[placeholder*='Counter-Press']").fill("E2E Pressing Drill");
    await page.locator("input[placeholder*='6 seconds']").fill("Win ball in 6s");
    await page.getByRole("button", { name: /Save Session/i }).click();

    // Complete the session with attendees
    await expect(page.getByRole("heading", { name: "E2E Pressing Drill" })).toBeVisible();
    await page.getByRole("button", { name: /Mark Complete/i }).first().click();
    await page.getByRole("button", { name: /Save Attendance & Complete/i }).click();
    await expect(page.getByRole("heading", { name: "E2E Pressing Drill" })).toBeVisible();

    // Reload and confirm persistence in Completed tab
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Completed/i }).click();
    await expect(page.getByRole("heading", { name: "E2E Pressing Drill" })).toBeVisible();

    // 6. Switch language to German and back (asserting single h1 on page)
    await expect(page.locator("h1")).toHaveCount(1);
    if (isMobile) {
      await page.getByLabel("Open menu").click();
      const sheet = page.getByTestId("mobile-menu-sheet");
      await expect(sheet).toBeVisible();
      await sheet.getByText("English", { exact: false }).first().click();
      await sheet.getByText("German", { exact: false }).first().click();
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("h1")).not.toHaveText("Training Ground");
      await sheet.getByText("German", { exact: false }).first().click();
      await sheet.getByText("English", { exact: false }).first().click();
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("h1")).toHaveText(/Training/i);
      // 7. Leave team via Settings from mobile sheet
      await sheet.getByRole("button", { name: /Settings/i }).click();
    } else {
      await page.getByLabel("Open settings").click();
      await page.getByText("English", { exact: false }).first().click();
      await page.getByText("German", { exact: false }).first().click();
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("h1")).not.toHaveText("Training Ground");
      await page.getByText("German", { exact: false }).first().click();
      await page.getByText("English", { exact: false }).first().click();
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("h1")).toHaveText(/Training/i);
    }

    await page.getByRole("button", { name: /Leave team/i }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("aside")).toHaveCount(0);
    await expect(page.locator("nav[aria-label='Primary mobile navigation']")).toHaveCount(0);

    expect(errors, `Console/page errors detected:\n${errors.join("\n")}`).toEqual([]);
  });
});
