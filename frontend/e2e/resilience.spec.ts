import { test, expect } from "@playwright/test";

test.describe("D4.2 Resilience: not-found and corrupted/old-schema localStorage", () => {
  test("not-found route renders 404 fallback with reset button", async ({ page }) => {
    await page.goto("/this-route-does-not-exist", { waitUntil: "networkidle" });
    await expect(page.getByTestId("route-not-found-fallback")).toBeVisible();
    await expect(page.getByRole("button", { name: /Reset/i })).toBeVisible();
    await page.getByRole("button", { name: /Reset/i }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("corrupted localStorage recovers gracefully with a notice", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/");
    await page.evaluate(() => {
      localStorage.setItem("meshmat:v2:store", "{corrupted_json_here!!!");
    });
    await page.reload({ waitUntil: "networkidle" });

    await expect(page.getByTestId("storage-recovery-notice")).toBeVisible();
    await expect(page.getByTestId("storage-recovery-notice")).toContainText(/reset/i);
    expect(pageErrors).toEqual([]);
  });

  test("old-schema localStorage migrates gracefully with a notice", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/");
    await page.evaluate(() => {
      localStorage.setItem(
        "meshmat:v2:store",
        JSON.stringify({
          schemaVersion: 1,
          version: 1,
          language: "English",
          region: "England",
          squad: { formationId: "4-3-3", players: [] },
        })
      );
    });
    await page.reload({ waitUntil: "networkidle" });

    await expect(page.getByTestId("storage-recovery-notice")).toBeVisible();
    await expect(page.getByTestId("storage-recovery-notice")).toContainText(/migrated|updated/i);
    const upgraded = await page.evaluate(() => {
      const raw = localStorage.getItem("meshmat:v2:store");
      return raw ? JSON.parse(raw) : null;
    });
    expect(upgraded?.schemaVersion).toBe(2);
    expect(pageErrors).toEqual([]);
  });
});
