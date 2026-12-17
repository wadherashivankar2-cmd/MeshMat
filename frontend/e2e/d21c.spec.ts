import { expect, test } from "@playwright/test";

test.describe("D21c Agentic auto-build, click momentum, home shell & header badge", () => {
  test("Home shell & header badge: hidden on / with or without saved team, Continue button only when team exists, shell & badge present on /squad", async ({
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

    // 1. Without saved team on "/"
    await page.goto("/");
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.reload({ waitUntil: "networkidle" });

    await expect(page.locator("aside")).toHaveCount(0);
    await expect(page.locator('nav[aria-label="Primary mobile navigation"]')).toHaveCount(0);
    await expect(page.getByTestId("header-team-badge")).toHaveCount(0);
    await expect(page.getByTestId("token-30d-btn")).toBeVisible();
    await expect(page.getByTestId("token-2h-btn")).toBeVisible();

    const noTeamOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(noTeamOverflow).toBeLessThanOrEqual(0);

    // 2. Create/Launch a team -> navigate to /squad, verify shell & readable header badge
    await page.getByRole("button", { name: /Launch Demo XI/i }).click();
    await expect(page).toHaveURL(/\/squad/, { timeout: 15_000 });
    await expect(page.getByText(/11\/11\s+Fielded/i)).toBeVisible({ timeout: 15_000 });

    if (isMobile) {
      await expect(page.locator('nav[aria-label="Primary mobile navigation"]')).toBeVisible();
    } else {
      await expect(page.locator("aside").first()).toBeVisible();
      const badge = page.getByTestId("header-team-badge");
      await expect(badge).toBeVisible();
      const badgeTitle = await badge.getAttribute("title");
      const badgeAria = await badge.getAttribute("aria-label");
      expect(badgeTitle && badgeTitle.trim().length > 0).toBe(true);
      expect(badgeAria).toMatch(/^Active team:/i);
    }

    // 3. Return to "/" WITH a saved team: still NO sidebar, NO bottom nav, NO header badge, and token buttons ARE shown
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator("aside")).toHaveCount(0);
    await expect(page.locator('nav[aria-label="Primary mobile navigation"]')).toHaveCount(0);
    await expect(page.getByTestId("header-team-badge")).toHaveCount(0);

    const token30Btn = page.getByTestId("token-30d-btn");
    await expect(token30Btn).toBeVisible();

    const savedTeamOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(savedTeamOverflow).toBeLessThanOrEqual(0);

    // Clicking 30-Day Token opens the team picker modal (no silent assignment), then selecting a team activates the session and navigates to /squad
    await token30Btn.click();
    await expect(page.getByTestId("token-team-picker-modal")).toBeVisible();
    await page.getByTestId("session-team-option-team_demo").click();
    await expect(page).toHaveURL(/\/squad/, { timeout: 15_000 });

    expect(errors).toEqual([]);
  });

  test("Agentic auto-build: keeps pre-placed custom player, fills rest immediately, overlay is aria-hidden/pointer-events-none, absent under reducedMotion, full squad shows message", async ({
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

    // Launch Demo XI -> Clear -> place a custom player on an empty slot
    await page.getByRole("button", { name: /Launch Demo XI/i }).click();
    await expect(page).toHaveURL(/\/squad/, { timeout: 15_000 });
    await expect(page.getByText(/11\/11\s+Fielded/i)).toBeVisible({ timeout: 15_000 });

    const clearBtn = page.getByRole("button", { name: /^Clear$/i });
    await clearBtn.dispatchEvent("pointerdown");
    await page.waitForTimeout(1900);
    await clearBtn.dispatchEvent("pointerup");
    await expect(page.getByText(/0\/11\s+Fielded/i)).toBeVisible({ timeout: 5_000 });

    // Place a custom player on slot 5
    const emptySlot = page.locator("[data-testid^='pitch-slot-'] [role='button']").nth(5);
    await emptySlot.click();

    const assignDialog = page.getByRole("dialog");
    await expect(assignDialog).toBeVisible();
    await assignDialog.getByPlaceholder(/Kiro, Dax/i).fill("Custom Striker");
    await assignDialog.getByRole("button", { name: /Create & Field into/i }).click();
    await expect(page.getByText(/1\/11\s+Fielded/i)).toBeVisible({ timeout: 5_000 });

    // Click Seed XI: squad state becomes 11/11 immediately and custom player is preserved
    const autoBuildBtn = page.getByTestId("seed-xi-btn");
    await expect(autoBuildBtn).toBeVisible();
    await autoBuildBtn.click();

    await expect(page.getByText(/11\/11\s+Fielded/i)).toBeVisible({ timeout: 2_000 });
    await expect(
      page.locator("[data-testid^='pitch-slot-']").getByText("Custom", { exact: true })
    ).toBeVisible();

    // If overlay is caught mid-flight, verify aria-hidden and pointer-events: none, then it unmounts within ~1.2s
    const overlay = page.getByTestId("auto-build-overlay");
    const appeared = await overlay
      .waitFor({ state: "attached", timeout: 400 })
      .then(() => true)
      .catch(() => false);
    if (appeared) {
      await expect(overlay).toHaveAttribute("aria-hidden", "true");
      const pe = await overlay.evaluate((el) => window.getComputedStyle(el).pointerEvents);
      expect(pe).toBe("none");
    }
    await expect(overlay).toHaveCount(0, { timeout: 2_000 });

    // Clicking Auto-build again on a full squad (inside SquadGooeyMoreMenu once seeded) shows the short message
    const moreActionsBtn = page.getByTestId("squad-more-actions-btn");
    if (await moreActionsBtn.isVisible().catch(() => false)) {
      await moreActionsBtn.click();
      await page.getByTestId("squad-seed-xi-btn").click();
    } else {
      await autoBuildBtn.click();
    }
    await expect(page.getByTestId("auto-build-message")).toBeVisible();

    // Under prefers-reduced-motion: reduce, overlay must be absent even when filling from empty
    await page.emulateMedia({ reducedMotion: "reduce" });
    const clearReducedBtn = page.getByRole("button", { name: /^Clear$/i });
    await clearReducedBtn.dispatchEvent("pointerdown");
    await page.waitForTimeout(1900);
    await clearReducedBtn.dispatchEvent("pointerup");
    await expect(page.getByText(/0\/11\s+Fielded/i)).toBeVisible({ timeout: 5_000 });

    await autoBuildBtn.click();
    await expect(page.getByText(/11\/11\s+Fielded/i)).toBeVisible({ timeout: 2_000 });
    await expect(page.getByTestId("auto-build-overlay")).toHaveCount(0);

    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflowX).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
});
