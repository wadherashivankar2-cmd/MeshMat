import { test, expect } from "@playwright/test";

test.describe("D10 Locale Batch 1 (ur RTL and th LTR)", () => {
  test("switching to ur sets dir=rtl, translates hero, keeps 0 horizontal overflow, zero console errors, and switching to th and back to en works", async ({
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

    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.reload({ waitUntil: "networkidle" });

    const hero = page.locator("h1").first();
    await expect(hero).toBeVisible({ timeout: 15_000 });
    const initialHero = (await hero.innerText()).trim();
    expect(initialHero.toLowerCase()).toContain("football tactics");

    const openSelectorAndPick = async (searchTerm: string, matchText: string) => {
      if (isMobile) {
        await page.getByLabel("Open menu").click();
        const sheet = page.getByTestId("mobile-menu-sheet");
        await expect(sheet).toBeVisible();
        // Click the inline LanguageSelector toggle inside mobile sheet
        await sheet.locator("button").filter({ hasText: /English|اردو|ไทย/ }).first().click();
        const input = sheet.getByPlaceholder(/Search by English/i);
        await input.fill(searchTerm);
        await sheet.getByRole("button", { name: new RegExp(matchText, "i") }).first().click();
        await expect(sheet.getByTestId("machine-translated-note")).toBeVisible({ timeout: 5_000 });
        await page.getByLabel("Close menu").click();
        await expect(sheet).toBeHidden({ timeout: 5_000 });
      } else {
        await page.getByLabel("Open settings").click();
        const dialog = page.getByRole("dialog");
        await expect(dialog).toBeVisible();
        await dialog.locator("button").filter({ hasText: /English|اردو|ไทย/ }).first().click();
        const input = dialog.getByPlaceholder(/Search by English/i);
        await input.fill(searchTerm);
        await dialog.getByRole("button", { name: new RegExp(matchText, "i") }).first().click();
        await expect(dialog.getByTestId("machine-translated-note")).toBeVisible({ timeout: 5_000 });
        await dialog.getByLabel("Close settings").click();
        await expect(dialog).toBeHidden({ timeout: 5_000 });
      }
    };

    const switchBackToEn = async (currentNativeHint: RegExp) => {
      if (isMobile) {
        await page.getByLabel("Open menu").click();
        const sheet = page.getByTestId("mobile-menu-sheet");
        await expect(sheet).toBeVisible();
        await sheet.locator("button").filter({ hasText: currentNativeHint }).first().click();
        const input = sheet.getByPlaceholder(/Search by English/i);
        await input.fill("English");
        await sheet.getByRole("button", { name: /English.*\(English\)/i }).first().click();
        await expect(sheet.getByTestId("machine-translated-note")).toBeHidden({ timeout: 5_000 });
        await page.getByLabel("Close menu").click();
        await expect(sheet).toBeHidden({ timeout: 5_000 });
      } else {
        await page.getByLabel("Open settings").click();
        const dialog = page.getByRole("dialog");
        await expect(dialog).toBeVisible();
        await dialog.locator("button").filter({ hasText: currentNativeHint }).first().click();
        const input = dialog.getByPlaceholder(/Search by English/i);
        await input.fill("English");
        await dialog.getByRole("button", { name: /English.*\(English\)/i }).first().click();
        await expect(dialog.getByTestId("machine-translated-note")).toBeHidden({ timeout: 5_000 });
        await dialog.getByLabel("Close settings").click();
        await expect(dialog).toBeHidden({ timeout: 5_000 });
      }
    };

    // 1. Switch to Urdu (ur, RTL)
    await openSelectorAndPick("Urdu", "Urdu");
    await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute("dir"))).toBe("rtl");
    await expect(hero).not.toHaveText(initialHero);
    const urHero = (await hero.innerText()).trim();
    expect(urHero).not.toBe(initialHero);
    expect(urHero.toLowerCase()).not.toContain("simplified");

    const urOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(urOverflow).toBeLessThanOrEqual(0);

    // 2. Switch to Thai (th, LTR)
    await openSelectorAndPick("Thai", "Thai");
    await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute("dir"))).toBe("ltr");
    await expect(hero).not.toHaveText(initialHero);
    await expect(hero).not.toHaveText(urHero);
    const thHero = (await hero.innerText()).trim();
    expect(thHero.toLowerCase()).not.toContain("simplified");

    const thOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(thOverflow).toBeLessThanOrEqual(0);

    // 3. Switch back to English (en, LTR)
    await switchBackToEn(/ไทย|Thai/);
    await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute("dir"))).toBe("ltr");
    await expect.poll(async () => (await hero.innerText()).trim()).toBe(initialHero);

    expect(errors).toEqual([]);
  });
});
