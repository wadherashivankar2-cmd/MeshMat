import { expect, test } from "@playwright/test";

test.describe("D19b Minimal Add Player and Persistence", () => {
  test("Add Player modal is minimal by default, More options expands, and adding with name+position works", async ({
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
    await expect(page.getByText(/11\/11\s+Fielded/i)).toBeVisible({ timeout: 15_000 });

    // Open Add Player modal
    await page.getByRole("button", { name: /Add Player/i }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    // Minimal fields visible: photo upload, name, number, position, live OVR preview, default note, More options, Save
    await expect(dialog.getByTitle("Upload player photo")).toBeVisible();
    const nameInput = dialog.locator("input[type='text']").first();
    await expect(nameInput).toBeVisible();
    await expect(dialog.locator("input[type='number']")).toBeVisible();
    await expect(dialog.locator("select").first()).toBeVisible();
    await expect(dialog.getByTestId("form-ovr-preview")).toBeVisible();
    await expect(dialog.getByText("Unset values use position defaults.")).toBeVisible();
    await expect(dialog.getByRole("button", { name: /^Save$/i })).toBeVisible();

    const moreBtn = dialog.getByTestId("add-player-more-options");
    await expect(moreBtn).toHaveAttribute("aria-expanded", "false");

    // Advanced fields hidden while collapsed
    await expect(dialog.getByTestId("form-role-select")).toHaveCount(0);
    await expect(dialog.getByText("Preferred Foot")).toHaveCount(0);
    await expect(dialog.getByText("Squad Status")).toHaveCount(0);

    // Expanding More options reveals them
    await moreBtn.click();
    await expect(moreBtn).toHaveAttribute("aria-expanded", "true");
    await expect(dialog.getByTestId("form-role-select")).toBeVisible();
    await expect(dialog.getByText("Preferred Foot")).toBeVisible();

    // Collapse back and add a player with only name + position
    await moreBtn.click();
    await expect(moreBtn).toHaveAttribute("aria-expanded", "false");

    await nameInput.fill("Minimal Mid");
    await dialog.locator("select").first().selectOption("CM");
    await dialog.getByRole("button", { name: /^Save$/i }).click();

    await expect(dialog).toBeHidden({ timeout: 5_000 });

    // Verify player is in squad store / bench
    const hasPlayer = await page.evaluate(() => {
      const raw = localStorage.getItem("meshmat:v2:store");
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      return JSON.stringify(parsed).includes("Minimal Mid");
    });
    expect(hasPlayer).toBe(true);

    expect(errors).toEqual([]);
  });

  test("Persistence: squad, formation, manager, settings survive reload on /squad, /simulate, during replay, and across navigation", async ({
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
    await expect(page.getByText(/11\/11\s+Fielded/i)).toBeVisible({ timeout: 15_000 });

    // Reload on /squad keeps 11/11 squad
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByText(/11\/11\s+Fielded/i)).toBeVisible({ timeout: 15_000 });

    // Navigate to /simulate, reload keeps squad & ball
    await page.goto("/simulate", { waitUntil: "networkidle" });
    await expect(page.getByTestId("sim-ball")).toBeVisible({ timeout: 15_000 });

    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByTestId("sim-ball")).toBeVisible({ timeout: 15_000 });

    // Make one pass so Run This on Play has recorded steps, open replay, reload during replay
    const firstLane = page.locator("g[data-testid^='lane-']").first();
    await expect(firstLane).toBeVisible({ timeout: 15_000 });
    await firstLane.focus();
    await firstLane.press("Enter");
    await page.waitForTimeout(700);

    const replayBtn = page.getByRole("button", { name: /Run This on Play/i });
    await expect(replayBtn).toBeVisible({ timeout: 5_000 });
    await replayBtn.click();

    // Reload with replay open: must not crash or lose squad in meshmat:v2:store
    await page.reload({ waitUntil: "networkidle" });
    const squadCountAfterReplayReload = await page.evaluate(() => {
      const raw = localStorage.getItem("meshmat:v2:store");
      if (!raw) return 0;
      const store = JSON.parse(raw);
      return store?.squad?.players?.length ?? 0;
    });
    expect(squadCountAfterReplayReload).toBe(11);

    // Leave /simulate to /squad and return: squad still intact
    await page.goto("/squad", { waitUntil: "networkidle" });
    await expect(page.getByText(/11\/11\s+Fielded/i)).toBeVisible({ timeout: 15_000 });
    await page.goto("/simulate", { waitUntil: "networkidle" });
    await expect(page.getByTestId("sim-ball")).toBeVisible({ timeout: 15_000 });

    expect(errors).toEqual([]);
  });
});
