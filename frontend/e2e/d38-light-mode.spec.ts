import { test, expect, type Page } from "@playwright/test";
import { scanPageContrast, type ContrastScanResult } from "./helpers/contrast";

type ThemeName = "light" | "dark" | "vibrant";

async function setThemeAndReload(page: Page, theme: ThemeName) {
  await page.evaluate((th) => {
    const raw = localStorage.getItem("meshmat:v2:store");
    let store: Record<string, unknown> = {};
    try {
      store = raw ? JSON.parse(raw) : {};
    } catch {
      store = {};
    }
    store.theme = th;
    localStorage.setItem("meshmat:v2:store", JSON.stringify(store));
    localStorage.setItem("meshmat_theme", th);
    document.documentElement.setAttribute("data-theme", th);
  }, theme);
  await page.reload({ waitUntil: "networkidle" });
}

async function seedDemoSession(page: Page) {
  await page.goto("/", { waitUntil: "networkidle" });
  const launchBtn = page.getByRole("button", { name: /Launch Demo XI/i });
  await expect(launchBtn).toBeVisible({ timeout: 15_000 });
  await launchBtn.click();
  await page.waitForURL("**/squad**", { timeout: 20_000 });
  await page.waitForLoadState("networkidle");
}

async function closeDialog(page: Page) {
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  if ((await page.locator('[role="dialog"]').count()) > 0) {
    const closeBtn = page.locator('[role="dialog"] button[aria-label^="Close"]').first();
    if ((await closeBtn.count()) > 0 && (await closeBtn.isVisible())) {
      await closeBtn.click();
    }
  }
  await expect(page.locator('[role="dialog"]')).toHaveCount(0, { timeout: 5000 });
}

function logScan(
  state: string,
  theme: ThemeName,
  viewport: string,
  res: ContrastScanResult
) {
  console.log(
    `[D38_SCAN] state=${state} theme=${theme} viewport=${viewport} measured=${res.measuredCount} failures=${res.failures.length} unmeasured=${res.unmeasured.length} disabled=${res.disabledCount} allowlisted=${res.allowlistedCount}`
  );
  if (res.failures.length > 0 && theme !== "vibrant") {
    for (const f of res.failures.slice(0, 15)) {
      console.log(
        `  FAIL [${state}/${theme}/${viewport}] ${f.selector} "${f.text}" ratio=${f.ratio} (<${f.threshold}) fg=${f.color} bg=${f.background}`
      );
    }
    if (res.failures.length > 15) {
      console.log(`  ... and ${res.failures.length - 15} more failures`);
    }
  }
}

async function assertNoHorizontalOverflow(page: Page, contextLabel: string) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth - window.innerWidth;
  });
  expect(overflow, `Horizontal overflow on ${contextLabel}`).toBeLessThanOrEqual(1);
}

test.describe("D38: Light mode correctness & contrast scan", () => {
  test.skip(({ isMobile }) => isMobile, "Explicit desktop and mobile viewports are tested inside this spec");
  test("Scan all required routes, modals & viewports across light, dark, vibrant", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => {
      consoleErrors.push(err.message);
    });

    const themes: ThemeName[] = ["light", "dark", "vibrant"];

    for (const theme of themes) {
      // 1. Home / (Desktop 1366x768)
      await page.setViewportSize({ width: 1366, height: 768 });
      await page.goto("/", { waitUntil: "networkidle" });
      await setThemeAndReload(page, theme);
      await page.waitForTimeout(250);
      await assertNoHorizontalOverflow(page, `/ (${theme} desktop)`);
      const homeDesktop = await scanPageContrast(page);
      logScan("/", theme, "1366x768", homeDesktop);
      if (theme !== "vibrant") {
        expect.soft(homeDesktop.failures, `/ desktop failures in ${theme}`).toEqual([]);
      }

      // Create Team modal (Desktop 1366x768)
      await page.getByRole("button", { name: /Create Team/i }).click();
      await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 10_000 });
      await page.waitForTimeout(200);
      const createModal = await scanPageContrast(page, {
        rootSelector: '[role="dialog"]',
      });
      logScan("modal:create-team", theme, "1366x768", createModal);
      if (theme !== "vibrant") {
        expect.soft(createModal.failures, `Create Team modal failures in ${theme}`).toEqual([]);
      }
      await closeDialog(page);

      // 2. Home / (Mobile 393x852)
      await page.setViewportSize({ width: 393, height: 852 });
      await page.waitForTimeout(200);
      await assertNoHorizontalOverflow(page, `/ (${theme} mobile)`);
      const homeMobile = await scanPageContrast(page);
      logScan("/", theme, "393x852", homeMobile);
      if (theme !== "vibrant") {
        expect.soft(homeMobile.failures, `/ mobile failures in ${theme}`).toEqual([]);
      }

      // 3. Seed Demo XI -> /squad (Desktop 1366x768)
      await page.setViewportSize({ width: 1366, height: 768 });
      await seedDemoSession(page);
      await setThemeAndReload(page, theme);
      await page.waitForTimeout(300);
      await assertNoHorizontalOverflow(page, `/squad (${theme} desktop)`);
      const squadDesktop = await scanPageContrast(page);
      logScan("/squad", theme, "1366x768", squadDesktop);
      if (theme !== "vibrant") {
        expect.soft(squadDesktop.failures, `/squad desktop failures in ${theme}`).toEqual([]);
      }

      // Settings modal on /squad
      await page.getByLabel("Open settings").click();
      await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 10_000 });
      await page.waitForTimeout(200);
      const settingsModal = await scanPageContrast(page, {
        rootSelector: '[role="dialog"]',
      });
      logScan("modal:settings", theme, "1366x768", settingsModal);
      if (theme !== "vibrant") {
        expect.soft(settingsModal.failures, `Settings modal failures in ${theme}`).toEqual([]);
      }
      await closeDialog(page);

      // Add Player modal on /squad
      await page.getByLabel("Add Player").locator("visible=true").first().click();
      await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 10_000 });
      await page.waitForTimeout(200);
      const addPlayerModal = await scanPageContrast(page, {
        rootSelector: '[role="dialog"]',
      });
      logScan("modal:add-player", theme, "1366x768", addPlayerModal);
      if (theme !== "vibrant") {
        expect.soft(addPlayerModal.failures, `Add Player modal failures in ${theme}`).toEqual([]);
      }
      await closeDialog(page);

      // Player Card Front & Back on /squad (1st click selects slot, 2nd click opens card)
      const firstPitchSlot = page.locator('[data-testid^="pitch-slot-"]').first();
      if ((await firstPitchSlot.count()) > 0) {
        await firstPitchSlot.click();
        await page.waitForTimeout(100);
        await firstPitchSlot.click();
        await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 10_000 });
        await page.waitForTimeout(250);
        const cardFront = await scanPageContrast(page, {
          rootSelector: '[role="dialog"]',
        });
        logScan("modal:player-card-front", theme, "1366x768", cardFront);
        if (theme !== "vibrant") {
          expect.soft(cardFront.failures, `Player card front failures in ${theme}`).toEqual([]);
        }

        const tacticalViewBtn = page.getByRole("button", { name: /Tactical View/i });
        if ((await tacticalViewBtn.count()) > 0) {
          await tacticalViewBtn.click();
          await page.waitForTimeout(450);
          const cardBack = await scanPageContrast(page, {
            rootSelector: '[role="dialog"]',
          });
          logScan("modal:player-card-back", theme, "1366x768", cardBack);
          if (theme !== "vibrant") {
            expect.soft(cardBack.failures, `Player card back failures in ${theme}`).toEqual([]);
          }
        }
        await closeDialog(page);
      }

      // 4. /squad (Mobile 393x852) + Mobile Menu open
      await page.setViewportSize({ width: 393, height: 852 });
      await page.waitForTimeout(250);
      await assertNoHorizontalOverflow(page, `/squad (${theme} mobile)`);
      const squadMobile = await scanPageContrast(page);
      logScan("/squad", theme, "393x852", squadMobile);
      if (theme !== "vibrant") {
        expect.soft(squadMobile.failures, `/squad mobile failures in ${theme}`).toEqual([]);
      }

      await page.getByLabel("Open menu").click();
      await page.waitForTimeout(300);
      const mobileMenu = await scanPageContrast(page, {
        rootSelector: '[data-testid="mobile-menu-sheet"]',
      });
      logScan("app-shell:mobile-menu", theme, "393x852", mobileMenu);
      if (theme !== "vibrant") {
        expect.soft(mobileMenu.failures, `Mobile menu failures in ${theme}`).toEqual([]);
      }
      await page.getByLabel("Close menu").click();
      await page.waitForTimeout(200);

      // 5. /simulate (non-demo, Desktop 1366x768)
      await page.setViewportSize({ width: 1366, height: 768 });
      await page.goto("/simulate", { waitUntil: "networkidle" });
      await setThemeAndReload(page, theme);
      await page.waitForTimeout(350);
      await assertNoHorizontalOverflow(page, `/simulate (${theme} desktop)`);
      const simulateDesktop = await scanPageContrast(page);
      logScan("/simulate", theme, "1366x768", simulateDesktop);
      if (theme !== "vibrant") {
        expect.soft(simulateDesktop.failures, `/simulate failures in ${theme}`).toEqual([]);
      }

      // 6. /improve (FAQ open, Desktop 1366x768)
      await page.goto("/improve", { waitUntil: "networkidle" });
      await setThemeAndReload(page, theme);
      await page.waitForTimeout(350);
      const firstFaqItem = page.locator('[data-testid^="faq-item-"]').first();
      if ((await firstFaqItem.count()) > 0) {
        await firstFaqItem.click();
        await page.waitForTimeout(250);
      }
      await assertNoHorizontalOverflow(page, `/improve (${theme} desktop)`);
      const improveDesktop = await scanPageContrast(page);
      logScan("/improve", theme, "1366x768", improveDesktop);
      if (theme !== "vibrant") {
        expect.soft(improveDesktop.failures, `/improve failures in ${theme}`).toEqual([]);
      }
    }

    expect(consoleErrors, "Console/page errors during scan").toEqual([]);
  });

  test("L6 targeted light-mode assertions, theme cord & reload persistence", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/", { waitUntil: "networkidle" });

    // Switch to light mode using the light-switch cord
    const cord = page.getByTestId("light-switch-cord");
    await expect(cord).toBeVisible();
    await cord.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    // Reload keeps the chosen theme
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    // Check L6: Join input text >= 4.5:1, placeholder >= 3:1, active Join button >= 4.5:1
    const joinInput = page.getByLabel("Team join code");
    await expect(joinInput).toBeVisible();
    const placeholderContrast = await joinInput.evaluate((el) => {
      function parse(s: string) {
        const m = s.match(/[\d.]+/g) || [];
        return { r: +(m[0] ?? 0), g: +(m[1] ?? 0), b: +(m[2] ?? 0), a: m[3] !== undefined ? +m[3] : 1 };
      }
      function lum(c: { r: number; g: number; b: number }) {
        const [r = 0, g = 0, b = 0] = [c.r, c.g, c.b].map((v) => {
          const x = v / 255;
          return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      }
      const bg = parse(getComputedStyle(el).backgroundColor);
      const ph = parse(getComputedStyle(el, "::placeholder").color);
      const l1 = lum(ph);
      const l2 = lum(bg);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    });
    expect(placeholderContrast, "Join input placeholder contrast").toBeGreaterThanOrEqual(3.0);

    await joinInput.fill("ABCD");
    const inputTextAndBtn = await page.evaluate(() => {
      function parse(s: string) {
        const m = s.match(/[\d.]+/g) || [];
        return { r: +(m[0] ?? 0), g: +(m[1] ?? 0), b: +(m[2] ?? 0), a: m[3] !== undefined ? +m[3] : 1 };
      }
      function lum(c: { r: number; g: number; b: number }) {
        const [r = 0, g = 0, b = 0] = [c.r, c.g, c.b].map((v) => {
          const x = v / 255;
          return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      }
      function ratio(c1: { r: number; g: number; b: number }, c2: { r: number; g: number; b: number }) {
        const l1 = lum(c1);
        const l2 = lum(c2);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      }
      const inp = document.querySelector('input[aria-label="Team join code"]')!;
      const btn = inp.closest("form")!.querySelector('button[type="submit"]')!;
      const inpBg = parse(getComputedStyle(inp).backgroundColor);
      const inpFg = parse(getComputedStyle(inp).color);
      const btnBgRaw = parse(getComputedStyle(btn).backgroundColor);
      const baseBg = { r: 248, g: 250, b: 252 };
      const btnBg = {
        r: btnBgRaw.r * btnBgRaw.a + baseBg.r * (1 - btnBgRaw.a),
        g: btnBgRaw.g * btnBgRaw.a + baseBg.g * (1 - btnBgRaw.a),
        b: btnBgRaw.b * btnBgRaw.a + baseBg.b * (1 - btnBgRaw.a),
      };
      const btnFg = parse(getComputedStyle(btn).color);
      return {
        inputRatio: ratio(inpFg, inpBg),
        buttonRatio: ratio(btnFg, btnBg),
      };
    });
    expect(inputTextAndBtn.inputRatio, "Join input text contrast").toBeGreaterThanOrEqual(4.5);
    expect(inputTextAndBtn.buttonRatio, "Active Join button contrast").toBeGreaterThanOrEqual(4.5);

    // Check L6: Steps bar & Footer contrast in light mode
    const stepsAndFooter = await scanPageContrast(page, { rootSelector: "body" });
    expect(stepsAndFooter.failures, "Home light-mode failures").toEqual([]);

    // Switch back to dark via cord -> 0 failures
    await cord.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.waitForTimeout(200);
    const darkScan = await scanPageContrast(page);
    expect(darkScan.failures, "Home dark-mode failures after switch").toEqual([]);

    // Check L6: Header is opaque in light mode on /squad even when scrolled
    await seedDemoSession(page);
    await cord.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.evaluate(() => window.scrollTo(0, 300));
    await page.waitForTimeout(100);
    const headerAlpha = await page.evaluate(() => {
      const header = document.querySelector("header");
      if (!header) return 0;
      const bg = getComputedStyle(header).backgroundColor;
      const parts = bg.match(/[\d.]+/g) || [];
      return parts.length >= 4 ? parseFloat(parts[3]) : 1;
    });
    expect(headerAlpha, "Header background alpha in light mode").toBeGreaterThanOrEqual(0.99);
  });
});
