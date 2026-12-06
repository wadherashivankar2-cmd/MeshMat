import { test, expect } from "@playwright/test";

test.describe("D26ar Arabic FAQ strings & RTL layout", () => {
  test("switching to Arabic shows logical FAQ heading on /improve with dir=rtl, zero overflow, zero console errors, and zero coach requests", async ({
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

    let coachRequestCount = 0;
    await page.route("**/simulate/coach", async (route) => {
      coachRequestCount += 1;
      await route.abort();
    });

    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.reload({ waitUntil: "networkidle" });

    // Switch to Arabic using the exact LanguageSelector flow from locale-batch1.spec.ts
    if (isMobile) {
      await page.getByLabel("Open menu").click();
      const sheet = page.getByTestId("mobile-menu-sheet");
      await expect(sheet).toBeVisible();
      await sheet.locator("button").filter({ hasText: /English|العربية/ }).first().click();
      const input = sheet.getByPlaceholder(/Search by English/i);
      await input.fill("Arabic");
      await sheet.getByRole("button", { name: /Arabic/i }).first().click();
      await page.getByLabel("Close menu").click();
      await expect(sheet).toBeHidden({ timeout: 5_000 });
    } else {
      await page.getByLabel("Open settings").click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await dialog.locator("button").filter({ hasText: /English|العربية/ }).first().click();
      const input = dialog.getByPlaceholder(/Search by English/i);
      await input.fill("Arabic");
      await dialog.getByRole("button", { name: /Arabic/i }).first().click();
      await dialog.getByLabel("Close settings").click();
      await expect(dialog).toBeHidden({ timeout: 5_000 });
    }

    await expect
      .poll(() => page.evaluate(() => document.documentElement.getAttribute("dir")))
      .toBe("rtl");

    // Seed demo session so /improve has a squad to select from
    await page.locator("button").filter({ hasText: /Demo XI|تجريبية|Launch/i }).first().click();
    await expect(page).toHaveURL(/\/squad/, { timeout: 15_000 });

    await page.goto("/improve", { waitUntil: "networkidle" });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.getAttribute("dir")))
      .toBe("rtl");

    // Select a player on /improve
    const playerSelect = page.locator("select").first();
    await expect(playerSelect).toBeVisible({ timeout: 15_000 });
    const playerValue = await playerSelect.evaluate((el) => {
      const sel = el as HTMLSelectElement;
      const opt = Array.from(sel.options).find((o) => o.value !== "");
      return opt ? opt.value : "";
    });
    expect(playerValue).not.toBe("");
    await playerSelect.selectOption(playerValue);

    const faqHeading = page.getByTestId("faq-heading");
    await expect(faqHeading).toBeVisible({ timeout: 15_000 });

    const actualHeading = (await faqHeading.innerText()).trim();
    const expectedHeading = "الأسئلة الشائعة";
    const actualCodePoints = Array.from(actualHeading).map((c) => c.codePointAt(0));
    const expectedCodePoints = Array.from(expectedHeading).map((c) => c.codePointAt(0));
    expect(actualCodePoints).toEqual(expectedCodePoints);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(coachRequestCount).toBe(0);
    expect(errors).toEqual([]);
  });
});
