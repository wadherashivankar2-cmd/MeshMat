import { test, expect } from "@playwright/test";

test.describe("D6d Dynamic Home Zones Overlay", () => {
  test("Show zones toggle is off by default, toggles 11 own-team zones and tooltip on/off cleanly with zero console errors", async ({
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

    await page.goto("/simulate?demo=1", { waitUntil: "networkidle" });
    await expect(page.getByTestId("demo-mode-badge")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("lane-ply_09").first()).toBeVisible({ timeout: 15_000 });

    const toggle = page.getByTestId("show-zones-toggle");
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByTestId("dynamic-zones-overlay")).toHaveCount(0);

    // Toggle ON -> shows 11 own-team zone circles & anchors
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("dynamic-zones-overlay")).toBeVisible();
    await expect(page.locator("[data-testid^='zone-circle-']")).toHaveCount(11);
    await expect(page.locator("[data-testid^='zone-anchor-']")).toHaveCount(11);
    await expect(page.locator("[data-testid^='zone-circle-opp']")).toHaveCount(0);

    // Click an anchor -> zone tooltip opens
    const anchor = page.getByTestId("zone-anchor-ply_06");
    await anchor.dispatchEvent("click");
    const tooltip = page.getByTestId("zone-tooltip");
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toContainText(/Angelo Stiller/i);

    // Toggle OFF -> hides overlay and tooltip
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByTestId("dynamic-zones-overlay")).toHaveCount(0);
    await expect(page.getByTestId("zone-tooltip")).toHaveCount(0);

    expect(errors).toEqual([]);
  });
});
