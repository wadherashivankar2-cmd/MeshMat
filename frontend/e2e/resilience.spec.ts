import { test, expect } from "@playwright/test";

test.describe("D4.2 Resilience: not-found and corrupted/old-schema localStorage", () => {
  test("not-found route renders 404 fallback and navigates back to pitch", async ({ page }) => {
    await page.goto("/this-route-does-not-exist", { waitUntil: "networkidle" });
    await expect(page.getByTestId("route-not-found-fallback")).toBeVisible();
    await expect(page.getByText(/Error 404/i)).toBeVisible();
    await expect(page.getByText(/You've skied it past the stand\./i)).toBeVisible();
    const backLink = page.getByRole("link", { name: /Back to the pitch/i });
    await expect(backLink).toBeVisible();
    await backLink.click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("(a) valid current-schema store with players survives reload byte-for-byte with no notice", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const validStore = JSON.stringify({
      schemaVersion: 2,
      version: 2,
      language: "English",
      region: "England",
      simulate: { opponentStrength: "strong" },
      squad: {
        formationId: "4-3-3",
        players: [
          { id: "p1", name: "Player One", number: 1, position: "GK", x: 10, y: 50 },
          { id: "p2", name: "Player Two", number: 4, position: "CB", x: 26, y: 40 },
        ],
      },
    });

    await page.goto("/");
    await page.evaluate((raw) => {
      localStorage.setItem("meshmat:v2:store", raw);
    }, validStore);
    await page.reload({ waitUntil: "networkidle" });

    await expect(page.getByTestId("storage-recovery-notice")).toHaveCount(0);
    const afterRaw = await page.evaluate(() => localStorage.getItem("meshmat:v2:store"));
    expect(afterRaw).toBe(validStore);
    expect(pageErrors).toEqual([]);
  });

  test("(b) corrupted localStorage resets with a notice", async ({ page }) => {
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

  test("(c) old-schema localStorage migrates, preserves players, and shows notice", async ({ page }) => {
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
          squad: {
            formationId: "4-3-3",
            players: [
              { id: "p1", name: "Legacy One", number: 1, position: "GK", x: 10, y: 50 },
              { id: "p2", name: "Legacy Two", number: 9, position: "ST", x: 84, y: 50 },
            ],
          },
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
    expect(upgraded?.squad?.players).toHaveLength(2);
    expect(upgraded?.squad?.players?.[0]?.name).toBe("Legacy One");
    expect(pageErrors).toEqual([]);
  });
});
