import { test, expect } from "@playwright/test";

test.describe("D6e Player Attributes Persistence & Shot Context Tooltip", () => {
  test("set aerial (aerialDuels) and offBallMovement on a player, save, reload, values persist; zero console errors", async ({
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

    const stSlot = page.locator("[data-testid^='pitch-slot-']").last();
    await expect(stSlot).toBeVisible({ timeout: 15_000 });
    await stSlot.click();
    await stSlot.click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    await dialog.getByRole("button", { name: /Edit Profile/i }).click();

    await dialog.getByTestId("advanced-attrs-toggle").click();
    const aerialSlider = dialog.getByTestId("attr-slider-aerial");
    const offBallSlider = dialog.getByTestId("attr-slider-offBallMovement");
    await expect(aerialSlider).toBeVisible();
    await expect(offBallSlider).toBeVisible();

    await aerialSlider.fill("92");
    await offBallSlider.fill("88");
    await expect(dialog.getByTestId("attr-value-aerial")).toHaveText("92");
    await expect(dialog.getByTestId("attr-value-offBallMovement")).toHaveText("88");

    await dialog.getByRole("button", { name: /Save Profile/i }).click();
    await expect(dialog.getByRole("button", { name: /Edit Profile/i })).toBeVisible({
      timeout: 5_000,
    });

    // Reload and verify persisted values on the same slot
    await page.reload({ waitUntil: "networkidle" });
    const stSlotAfter = page.locator("[data-testid^='pitch-slot-']").last();
    await expect(stSlotAfter).toBeVisible({ timeout: 15_000 });
    await stSlotAfter.click();
    await stSlotAfter.click();

    const dialogAfter = page.getByRole("dialog");
    await expect(dialogAfter).toBeVisible({ timeout: 10_000 });
    await dialogAfter.getByRole("button", { name: /Edit Profile/i }).click();
    await dialogAfter.getByTestId("advanced-attrs-toggle").click();

    await expect(dialogAfter.getByTestId("attr-value-aerial")).toHaveText("92");
    await expect(dialogAfter.getByTestId("attr-slider-aerial")).toHaveValue("92");
    await expect(dialogAfter.getByTestId("attr-value-offBallMovement")).toHaveText("88");
    await expect(dialogAfter.getByTestId("attr-slider-offBallMovement")).toHaveValue("88");

    // Verify shot-context reason appears in shot tooltip on /simulate?demo=1
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.goto("/simulate?demo=1", { waitUntil: "networkidle" });
    const targetLane = page.locator("g[data-testid='lane-ply_09']").first();
    await expect(targetLane).toBeVisible({ timeout: 15_000 });
    await targetLane.focus();
    await targetLane.press("Enter");
    await page.waitForTimeout(700);

    const shootOption = page.getByTestId("shoot-option");
    await expect(shootOption).toBeVisible({ timeout: 10_000 });
    await shootOption.dispatchEvent("mouseover");
    const shotTooltip = page.getByTestId("shot-tooltip");
    await expect(shotTooltip).toBeVisible({ timeout: 5_000 });
    await expect(shotTooltip).toContainText(/Tactics/i);

    expect(errors).toEqual([]);
  });
});
