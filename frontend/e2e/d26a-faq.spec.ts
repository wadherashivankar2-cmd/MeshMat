import { test, expect, type Page } from "@playwright/test";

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

async function selectPlayerByPosition(page: Page, pos: string) {
  const select = page.getByLabel("Select player");
  await expect(select).toBeVisible({ timeout: 15_000 });
  const value = await select.evaluate((el, targetPos) => {
    const sel = el as HTMLSelectElement;
    const opt = Array.from(sel.options).find((o) =>
      o.text.includes(`(${targetPos})`)
    );
    return opt ? opt.value : "";
  }, pos);
  expect(value, `Option for position (${pos})`).not.toBe("");
  await select.selectOption(value);
}

async function switchLanguage(
  page: Page,
  isMobile: boolean,
  searchTerm: string,
  matchText: string
) {
  if (isMobile) {
    await page.getByLabel("Open menu").click();
    const sheet = page.getByTestId("mobile-menu-sheet");
    await expect(sheet).toBeVisible();
    await sheet
      .locator("button")
      .filter({ hasText: /English|اردو/ })
      .first()
      .click();
    const input = sheet.getByPlaceholder(/Search by English/i);
    await input.fill(searchTerm);
    await sheet.getByRole("button", { name: new RegExp(matchText, "i") }).first().click();
    await page.getByLabel("Close menu").click();
    await expect(sheet).toBeHidden({ timeout: 5_000 });
  } else {
    await page.getByLabel("Open settings").click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog
      .locator("button")
      .filter({ hasText: /English|اردو/ })
      .first()
      .click();
    const input = dialog.getByPlaceholder(/Search by English/i);
    await input.fill(searchTerm);
    await dialog.getByRole("button", { name: new RegExp(matchText, "i") }).first().click();
    await dialog.getByLabel("Close settings").click();
    await expect(dialog).toBeHidden({ timeout: 5_000 });
  }
}

test.describe("D26a Position FAQ Accordion & Coach Panel", () => {
  test("CB/ST/GK structure, click & keyboard accordion, RTL Urdu fallback, zero requests until Send, and mocked success", async ({
    page,
    isMobile,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));

    let coachRequestCount = 0;
    let lastCoachBody: { query?: string } | undefined;
    await page.route("**/simulate/coach", async (route) => {
      coachRequestCount += 1;
      try {
        lastCoachBody = route.request().postDataJSON() as { query?: string };
      } catch {
        lastCoachBody = undefined;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          coach: "AI Coach",
          title: "Position Note",
          headline: "Hold your line",
          directives: ["<b>Stay compact</b> and angle your body side-on."],
          fullResponse: "<b>Stay compact</b> and angle your body side-on.",
          quota: { remaining: 4, dailyLimit: 5, mode: "deterministic" },
          tacticalParameters: {
            playstyle: "possession",
            opponentShape: "5_4_1",
            recommendedBallHolder: "Jaap Stam",
          },
          context: {
            country: "England",
            formation: "4-3-3",
            captain: "Jaap Stam",
            viceCaptain: "Thiago Silva",
            opponentShape: "5_4_1",
          },
        }),
      });
    });

    await seedDemoSession(page);
    await page.goto("/improve", { waitUntil: "networkidle" });

    // 1. Select CB and verify 9 openers + Others button
    await selectPlayerByPosition(page, "CB");
    const faq = page.getByTestId("position-faq");
    await expect(faq).toBeVisible();
    await expect(faq).toHaveAttribute("data-faq-group", "CB");
    await expect(page.getByTestId("faq-heading")).toHaveText("Frequently asked questions");

    const openers = faq.locator("[data-testid^='faq-item-']");
    await expect(openers).toHaveCount(9);
    const othersBtn = page.getByTestId("faq-others-button");
    await expect(othersBtn).toBeVisible();

    const firstCbText = await openers.first().innerText();

    // 2. Click open & close, aria-expanded, and single-open behaviour
    await openers.first().click();
    await expect(openers.first()).toHaveAttribute("aria-expanded", "true");
    await expect(faq.locator("[role='region']")).toHaveCount(1);

    await openers.nth(1).click();
    await expect(openers.first()).toHaveAttribute("aria-expanded", "false");
    await expect(openers.nth(1)).toHaveAttribute("aria-expanded", "true");
    await expect(faq.locator("[role='region']")).toHaveCount(1);

    // Close by click
    await openers.nth(1).click();
    await expect(openers.nth(1)).toHaveAttribute("aria-expanded", "false");
    await expect(faq.locator("[role='region']")).toHaveCount(0);

    // 3. Keyboard open (Enter) & close (Space)
    await openers.first().focus();
    await page.keyboard.press("Enter");
    await expect(openers.first()).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Space");
    await expect(openers.first()).toHaveAttribute("aria-expanded", "false");

    // 4. Select ST: different position questions & open panel resets
    await openers.first().click();
    await expect(openers.first()).toHaveAttribute("aria-expanded", "true");
    await selectPlayerByPosition(page, "ST");
    await expect(faq).toHaveAttribute("data-faq-group", "ST");
    await expect(faq.locator("[role='region']")).toHaveCount(0);
    const firstStText = await openers.first().innerText();
    expect(firstStText).not.toBe(firstCbText);

    // 5. Select GK and AM (filled): real answers (> 25 words) and intact 9 + 1 structure
    await selectPlayerByPosition(page, "GK");
    await expect(faq).toHaveAttribute("data-faq-group", "GK");
    await expect(openers).toHaveCount(9);
    await expect(othersBtn).toBeVisible();
    await openers.first().click();
    const gkText = await faq.locator("[role='region']").first().innerText();
    expect(gkText).not.toContain("Coming soon.");
    expect(gkText.trim().split(/\s+/).length).toBeGreaterThan(25);

    await selectPlayerByPosition(page, "AM");
    await expect(faq).toHaveAttribute("data-faq-group", "AM");
    await expect(openers).toHaveCount(9);
    await openers.first().click();
    const amText = await faq.locator("[role='region']").first().innerText();
    expect(amText).not.toContain("Coming soon.");
    expect(amText.trim().split(/\s+/).length).toBeGreaterThan(25);

    // Zero coach requests so far
    expect(coachRequestCount).toBe(0);

    // 6. Click Others -> topic browser opens with zero requests sent; choose Something else -> Continue -> No, ask the coach
    await othersBtn.click();
    await expect(othersBtn).toHaveAttribute("aria-expanded", "true");
    await page.getByTestId("faq-topic-card-something-else").click();
    const coachPanel = page.getByTestId("faq-coach-panel");
    await expect(coachPanel).toBeVisible();
    expect(coachRequestCount).toBe(0);

    // Type question, verify live counter, press Continue then No, ask the coach -> 1 request, plain text response, cooldown
    const textarea = page.getByTestId("faq-coach-textarea");
    await textarea.fill("How should I angle my body?");
    await expect(page.getByTestId("faq-coach-counter")).toContainText("27/300");
    expect(coachRequestCount).toBe(0);

    await page.getByTestId("faq-topics-continue").click();
    expect(coachRequestCount).toBe(0);

    const sendBtn = page.getByTestId("faq-coach-send");
    await sendBtn.click();

    await expect.poll(() => coachRequestCount).toBe(1);
    expect(lastCoachBody?.query).toBe("How should I angle my body?");

    const responseBox = page.getByTestId("faq-coach-response");
    await expect(responseBox).toBeVisible();
    // Plain text: literal <b> tags rendered as text, not HTML bold element
    await expect(responseBox).toContainText("Hold your line");
    await expect(responseBox).toContainText("<b>Stay compact</b>");
    expect(await responseBox.locator("b").count()).toBe(0);
    await expect(page.getByTestId("faq-coach-remaining")).toContainText(
      "4 questions left today"
    );

    // 5s cooldown keeps Send disabled immediately after response
    await expect(sendBtn).toBeDisabled();

    // 7. Switch language to Urdu (ur, RTL): heading & group labels change, CB answers fall back to English
    await selectPlayerByPosition(page, "CB");
    await switchLanguage(page, isMobile, "Urdu", "Urdu");
    await expect
      .poll(() => page.evaluate(() => document.documentElement.getAttribute("dir")))
      .toBe("rtl");

    await expect(page.getByTestId("faq-heading")).toHaveText("اکثر پوچھے گئے سوالات");
    await expect(page.getByTestId("faq-section-label-position")).toHaveText("آپ کی پوزیشن");
    await openers.first().click();
    await expect(faq.locator("[role='region']").first()).toContainText(
      "Turn side-on so you see both the ball and the striker."
    );

    // Open Others in Urdu RTL and verify zero horizontal overflow
    await othersBtn.click();
    await page.getByTestId("faq-topic-card-something-else").click();
    await expect(coachPanel).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);

    expect(errors).toEqual([]);
  });

  test("mocked 429 shows daily limit message and mocked 503 shows busy message", async ({
    page,
  }) => {
    let statusToReturn = 429;
    await page.route("**/simulate/coach", async (route) => {
      await route.fulfill({
        status: statusToReturn,
        contentType: "application/json",
        body: JSON.stringify({ detail: "Error" }),
      });
    });

    await seedDemoSession(page);
    await page.goto("/improve", { waitUntil: "networkidle" });
    await page.getByTestId("faq-others-button").click();
    await page.getByTestId("faq-topic-card-something-else").click();

    const textarea = page.getByTestId("faq-coach-textarea");
    await textarea.fill("Test daily limit message");
    await page.getByTestId("faq-topics-continue").click();
    const sendBtn = page.getByTestId("faq-coach-send");
    await sendBtn.click();

    await expect(page.getByTestId("faq-coach-error")).toHaveText(
      "Daily limit reached. Come back tomorrow."
    );

    // Reload to reset 5s client cooldown, then test 503
    statusToReturn = 503;
    await page.reload({ waitUntil: "networkidle" });
    await page.getByTestId("faq-others-button").click();
    await page.getByTestId("faq-topic-card-something-else").click();
    await page.getByTestId("faq-coach-textarea").fill("Test coach busy message");
    await page.getByTestId("faq-topics-continue").click();
    await page.getByTestId("faq-coach-send").click();

    await expect(page.getByTestId("faq-coach-error")).toHaveText(
      "The coach is busy. Please try again later."
    );
  });
});
