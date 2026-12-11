import { expect, test, type Page } from "@playwright/test";

// Seed XI player-name -> FAQ group mapping used in this spec:
// GK: Lev Yashin (GK), FB: Benjamin Pavard (RB), DM: Angelo Stiller (DM),
// CM: Ji-Sung Park (CM), AM: Santi Cazorla (AM), WIDE: Christian Pulisic (LW),
// CB: Jaap Stam (CB), ST: Edinson Cavani (ST)
const SEED_XI_GROUP_PLAYERS = [
  { name: "Lev Yashin", group: "GK" },
  { name: "Benjamin Pavard", group: "FB" },
  { name: "Angelo Stiller", group: "DM" },
  { name: "Ji-Sung Park", group: "CM" },
  { name: "Santi Cazorla", group: "AM" },
  { name: "Christian Pulisic", group: "WIDE" },
  { name: "Jaap Stam", group: "CB" },
  { name: "Edinson Cavani", group: "ST" },
] as const;

async function seedDemoSession(page: Page) {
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
}

async function selectPlayerByName(page: Page, playerName: string) {
  const select = page.getByLabel("Select player");
  await expect(select).toBeVisible({ timeout: 15_000 });
  const value = await select.evaluate((el, targetName) => {
    const sel = el as HTMLSelectElement;
    const opt = Array.from(sel.options).find((o) => o.text.includes(targetName));
    return opt ? opt.value : "";
  }, playerName);
  expect(value, `Option for ${playerName}`).not.toBe("");
  await select.selectOption(value);
}

test.describe("D35 All 8 FAQ Groups Filled & Unfilled Topics Hidden", () => {
  test("All 8 Seed XI groups show >25 word answers, no Coming soon, 10 topic cards + Something else, zero coach requests", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));

    let coachRequests = 0;
    await page.route("**/simulate/coach", async (route) => {
      coachRequests += 1;
      await route.abort();
    });

    await seedDemoSession(page);
    await page.goto("/improve", { waitUntil: "networkidle" });

    const faq = page.getByTestId("position-faq");
    await expect(faq).toBeVisible({ timeout: 10_000 });

    for (const { name, group } of SEED_XI_GROUP_PLAYERS) {
      await selectPlayerByName(page, name);
      await expect(faq).toHaveAttribute("data-faq-group", group);

      const firstOpener = faq.locator("[data-testid^='faq-item-']").first();
      await firstOpener.click();
      await expect(firstOpener).toHaveAttribute("aria-expanded", "true");

      const answerRegion = faq.locator("[role='region']").first();
      const text = (await answerRegion.innerText()).trim();
      expect(text).not.toContain("Coming soon");
      expect(text.split(/\s+/).length, `${group} first answer word count`).toBeGreaterThan(25);
    }

    // "Coming soon" appears nowhere on /improve
    await expect(page.getByText(/Coming soon/i)).toHaveCount(0);

    // Open Others -> exactly 10 topic cards + Something else, none disabled, no "Coming soon"
    await page.getByTestId("faq-others-button").click();
    const browser = page.getByTestId("faq-topic-browser");
    await expect(browser).toBeVisible({ timeout: 10_000 });

    const topicCards = page.locator("[data-testid^='faq-topic-card-']");
    await expect(topicCards).toHaveCount(11);
    await expect(page.getByTestId("faq-topic-card-something-else")).toBeVisible();

    const count = await topicCards.count();
    for (let i = 0; i < count; i++) {
      await expect(topicCards.nth(i)).toBeEnabled();
    }
    await expect(page.getByText(/Coming soon/i)).toHaveCount(0);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(coachRequests).toBe(0);
    expect(errors).toEqual([]);
  });
});
