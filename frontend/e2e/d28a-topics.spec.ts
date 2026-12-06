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

async function switchLanguageToUrdu(page: Page, isMobile: boolean) {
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
    await input.fill("Urdu");
    await sheet.getByRole("button", { name: /Urdu/i }).first().click();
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
    await input.fill("Urdu");
    await dialog.getByRole("button", { name: /Urdu/i }).first().click();
    await dialog.getByLabel("Close settings").click();
    await expect(dialog).toBeHidden({ timeout: 5_000 });
  }
}

test.describe("D28a Others Topic Browser & Search", () => {
  test("browse topics, focus management, search, empty prefill, suggestions, gated coach + 4th-request local block, RTL, and 320px overflow", async ({
    page,
    isMobile,
  }) => {
    const errors: string[] = [];
    const unexpectedHosts: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
    page.on("request", (req) => {
      const url = new URL(req.url());
      if (url.hostname !== "127.0.0.1" && url.hostname !== "localhost") {
        unexpectedHosts.push(req.url());
      }
    });

    let coachRequestCount = 0;
    await page.route("**/simulate/coach", async (route) => {
      coachRequestCount += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          headline: "Time your leap",
          fullResponse: "Take one short step back before jumping.",
          quota: { remaining: 2, dailyLimit: 5, mode: "deterministic" },
        }),
      });
    });

    await seedDemoSession(page);
    await page.goto("/improve", { waitUntil: "networkidle" });

    // 1. Others opens Topic Browser with zero coach requests
    const othersBtn = page.getByTestId("faq-others-button");
    await othersBtn.click();
    const browser = page.getByTestId("faq-topic-browser");
    await expect(browser).toBeVisible({ timeout: 10_000 });
    expect(coachRequestCount).toBe(0);

    // 2. Open Aerial topic, verify focus moves to heading, open an answer, Back returns focus to card
    const aerialCard = page.getByTestId("faq-topic-card-aerial");
    await aerialCard.click();
    const heading = page.getByTestId("faq-topic-heading");
    await expect(heading).toBeVisible();
    await expect(heading).toBeFocused();

    const firstQuestion = page.getByTestId("faq-topic-q-aerial-timing-jump");
    await firstQuestion.click();
    await expect(firstQuestion).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByTestId("faq-topic-a-aerial-timing-jump")).toBeVisible();

    await page.getByTestId("faq-topics-back").click();
    await expect(browser).toBeVisible();
    await expect(aerialCard).toBeFocused();
    expect(coachRequestCount).toBe(0);

    // 3. Search "header" finds aerial results offline
    const searchInput = page.getByTestId("faq-topics-search");
    await searchInput.fill("header");
    await expect(page.getByTestId("faq-topics-search-results")).toBeVisible();
    await expect(page.getByTestId("faq-search-result-aerial-timing-jump")).toBeVisible();
    expect(coachRequestCount).toBe(0);

    // 4. Nonsense string shows empty state and flows typed text into Something else
    await searchInput.fill("zzqwxnotfound123");
    await expect(page.getByTestId("faq-topics-empty")).toBeVisible();
    await page.getByTestId("faq-topics-empty-ask-coach").click();
    const textarea = page.getByTestId("faq-coach-textarea");
    await expect(textarea).toHaveValue("zzqwxnotfound123");
    expect(coachRequestCount).toBe(0);

    // 5. "Is it one of these?" shows matches before "No, ask the coach"
    await textarea.fill("How do I time my jump for a header?");
    await page.getByTestId("faq-topics-continue").click();
    await expect(page.getByTestId("faq-topics-suggestions")).toBeVisible();
    expect(coachRequestCount).toBe(0);

    // 6. Coach request goes out ONLY after "No, ask the coach"
    await page.getByTestId("faq-coach-send").click();
    await expect.poll(() => coachRequestCount).toBe(1);
    await expect(page.getByTestId("faq-coach-response")).toContainText("Time your leap");

    // 7. 4th request in a day is blocked locally (seed count=3 for today)
    await page.evaluate(() => {
      const now = new Date();
      const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
        now.getDate()
      ).padStart(2, "0")}`;
      localStorage.setItem("meshmat_faq_coach_daily", JSON.stringify({ day, count: 3 }));
    });
    await page.reload({ waitUntil: "networkidle" });
    await page.getByTestId("faq-others-button").click();
    await page.getByTestId("faq-topic-card-something-else").click();
    await page.getByTestId("faq-coach-textarea").fill("How can I improve my weak foot pass?");
    await page.getByTestId("faq-topics-continue").click();
    await page.getByTestId("faq-coach-send").click();
    await expect(page.getByTestId("faq-coach-error")).toContainText("local coach limit");
    expect(coachRequestCount).toBe(1);

    // 8. Urdu RTL layout check + zero horizontal overflow
    await switchLanguageToUrdu(page, isMobile);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.getAttribute("dir")))
      .toBe("rtl");
    const overflowCurrent = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflowCurrent).toBeLessThanOrEqual(0);

    // 9. 320px narrow mobile check
    await page.setViewportSize({ width: 320, height: 640 });
    const overflow320 = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow320).toBeLessThanOrEqual(0);

    expect(unexpectedHosts).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("aborted topic chunk shows retry message, then succeeds on retry", async ({ page }) => {
    await seedDemoSession(page);
    await page.goto("/improve", { waitUntil: "networkidle" });
    await page.getByTestId("faq-others-button").click();
    await expect(page.getByTestId("faq-topic-browser")).toBeVisible({ timeout: 10_000 });

    let shouldAbort = true;
    await page.route("**/_next/static/chunks/**", async (route) => {
      if (shouldAbort && route.request().resourceType() === "script") {
        await route.abort();
      } else {
        await route.continue();
      }
    });

    await page.getByTestId("faq-topic-card-aerial").click();
    await expect(page.getByTestId("faq-topics-load-error")).toContainText(
      "Could not load this topic. Try again."
    );

    shouldAbort = false;
    await page.getByTestId("faq-topics-retry").click();
    await expect(page.getByTestId("faq-topic-q-aerial-timing-jump")).toBeVisible({
      timeout: 10_000,
    });
  });
});
