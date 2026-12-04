import { test, expect } from "@playwright/test";

test.describe("D23-fix: flip hint and first-visit hint independence", () => {
  test("dismissing squad-first-visit-hint succeeds immediately and persists across reload without interference from FlipCard/flip-hint", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));

    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.getByRole("button", { name: /Launch Demo XI/i }).click();
    await expect(page).toHaveURL(/\/squad/);
    await expect(page.locator("[data-testid^='pitch-slot-']").first()).toBeVisible({
      timeout: 15_000,
    });

    // Flip hint uses its own testid and storage key
    const flipHint = page.getByTestId("flip-hint-tooltip");
    await expect(flipHint).toBeVisible({ timeout: 5_000 });
    expect(
      await page.evaluate(() => localStorage.getItem("meshmat:fx:flip-hint-seen"))
    ).toBe("1");
    expect(
      await page.evaluate(() => localStorage.getItem("meshmat:squad-hint-dismissed"))
    ).toBeNull();

    // Dismissing squad-first-visit-hint works immediately and persists across reload
    const squadHint = page.getByTestId("squad-first-visit-hint");
    await expect(squadHint).toBeVisible();
    await page.getByTestId("dismiss-squad-hint").click();
    await expect(squadHint).toHaveCount(0);
    expect(
      await page.evaluate(() => localStorage.getItem("meshmat:squad-hint-dismissed"))
    ).toBe("1");

    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByTestId("squad-first-visit-hint")).toHaveCount(0);
    await expect(page.getByTestId("flip-hint-tooltip")).toHaveCount(0);

    expect(errors).toEqual([]);
  });
});
