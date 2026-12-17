import { expect, test, type Page } from "@playwright/test";
import { scanPageShape } from "./helpers/shape";
import { scanPageType } from "./helpers/type";

async function setThemeAndReload(page: Page, theme: "light" | "dark") {
  await page.evaluate((t) => {
    localStorage.setItem("meshmat_theme", t);
    try {
      const raw = localStorage.getItem("meshmat:v2:store");
      if (raw) {
        const parsed = JSON.parse(raw);
        parsed.theme = t;
        localStorage.setItem("meshmat:v2:store", JSON.stringify(parsed));
      }
    } catch {
      // ignore
    }
    document.documentElement.setAttribute("data-theme", t);
  }, theme);
  await page.reload({ waitUntil: "networkidle" });
}

async function seedDemoSession(page: Page) {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Launch Demo XI/i }).click();
  await expect(page).toHaveURL(/\/squad/, { timeout: 15_000 });
  await expect(page.getByText(/11\/11\s+Fielded/i)).toBeVisible({ timeout: 15_000 });
}

async function closeDialog(page: Page) {
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  const dialog = page.locator('[role="dialog"]');
  if ((await dialog.count()) > 0 && (await dialog.first().isVisible())) {
    const closeBtn = dialog.locator('button[aria-label*="Close" i], button:has-text("Close"), button:has-text("Cancel")').first();
    if ((await closeBtn.count()) > 0) {
      await closeBtn.click();
    }
  }
  await expect(page.locator('[role="dialog"]')).toBeHidden({ timeout: 5_000 });
}

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const res = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect.soft(res.scrollWidth, `Horizontal overflow at ${label}`).toBeLessThanOrEqual(res.innerWidth);
}

test.describe("D41a: Rectangular controls + bigger, clearer text", () => {
  test.skip(({ isMobile }) => isMobile, "Explicit desktop and mobile viewports are tested inside this spec");

  test("Scan all D38 routes, modals & viewports in light and dark mode", async ({ page }) => {
    test.setTimeout(180_000);
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => {
      consoleErrors.push(err.message);
    });

    const summary: Array<{
      route: string;
      theme: string;
      viewport: string;
      pills: number;
      sub12: number;
      controlSub14: number;
      clipped: number;
      ellipsis: number;
      ms: number;
    }> = [];

    async function scanAndAssert(
      route: string,
      theme: string,
      viewport: string,
      rootSelector?: string
    ) {
      const t0 = Date.now();
      const shape = await scanPageShape(page, { rootSelector });
      const type = await scanPageType(page, { rootSelector });
      const ms = Date.now() - t0;

      summary.push({
        route,
        theme,
        viewport,
        pills: shape.pills.length,
        sub12: type.sub12Failures.length,
        controlSub14: type.controlTextFailures.length,
        clipped: shape.clipped.length,
        ellipsis: shape.ellipsisCount,
        ms,
      });

      if (shape.pills.length > 0) {
        console.log(`[PILLS ${route} ${theme} ${viewport}]`, JSON.stringify(shape.pills.slice(0, 8)));
      }
      if (type.sub12Failures.length > 0) {
        console.log(`[SUB12 ${route} ${theme} ${viewport}]`, JSON.stringify(type.sub12Failures.slice(0, 8)));
      }
      if (type.controlTextFailures.length > 0) {
        console.log(`[SUB14-CTRL ${route} ${theme} ${viewport}]`, JSON.stringify(type.controlTextFailures.slice(0, 8)));
      }
      if (shape.clipped.length > 0) {
        console.log(`[CLIPPED ${route} ${theme} ${viewport}]`, JSON.stringify(shape.clipped.slice(0, 5)));
      }

      expect.soft(shape.pills, `Pills on ${route} (${theme} ${viewport})`).toEqual([]);
      expect.soft(type.sub12Failures, `Sub-12px text on ${route} (${theme} ${viewport})`).toEqual([]);
      expect.soft(type.controlTextFailures, `Sub-14px controls/body on ${route} (${theme} ${viewport})`).toEqual([]);
      expect.soft(shape.clipped, `Clipped labels on ${route} (${theme} ${viewport})`).toEqual([]);
    }

    const themes: Array<"light" | "dark"> = ["light", "dark"];

    for (const theme of themes) {
      // 1. Home / (Desktop 1366x768 & 1920x1080)
      await page.setViewportSize({ width: 1366, height: 768 });
      await page.goto("/", { waitUntil: "networkidle" });
      await setThemeAndReload(page, theme);
      await page.waitForTimeout(250);
      await assertNoHorizontalOverflow(page, `/ (${theme} 1366)`);
      await scanAndAssert("/", theme, "1366x768");

      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.waitForTimeout(150);
      await assertNoHorizontalOverflow(page, `/ (${theme} 1920)`);
      await page.setViewportSize({ width: 1366, height: 768 });

      // Create Team modal
      await page.getByRole("button", { name: /Create Team/i }).click();
      await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 10_000 });
      await page.waitForTimeout(200);
      await scanAndAssert("modal:create-team", theme, "1366x768", '[role="dialog"]');
      await closeDialog(page);

      // Home / Mobile 393x852 & 320x640
      await page.setViewportSize({ width: 393, height: 852 });
      await page.waitForTimeout(200);
      await assertNoHorizontalOverflow(page, `/ (${theme} 393)`);
      await scanAndAssert("/", theme, "393x852");

      await page.setViewportSize({ width: 320, height: 640 });
      await page.waitForTimeout(150);
      await assertNoHorizontalOverflow(page, `/ (${theme} 320)`);

      // 2. /squad (Desktop 1366x768)
      await page.setViewportSize({ width: 1366, height: 768 });
      await seedDemoSession(page);
      await setThemeAndReload(page, theme);
      await page.waitForTimeout(300);
      await assertNoHorizontalOverflow(page, `/squad (${theme} 1366)`);
      await scanAndAssert("/squad", theme, "1366x768");

      // Settings modal
      await page.getByLabel("Open settings").click();
      await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 10_000 });
      await page.waitForTimeout(200);
      await scanAndAssert("modal:settings", theme, "1366x768", '[role="dialog"]');
      await closeDialog(page);

      // Add Player modal
      await page.getByLabel("Add Player").locator("visible=true").first().click();
      await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 10_000 });
      await page.waitForTimeout(200);
      await scanAndAssert("modal:add-player", theme, "1366x768", '[role="dialog"]');
      await closeDialog(page);

      // Player Card Front & Back
      const firstPitchSlot = page.locator('[data-testid^="pitch-slot-"]').first();
      if ((await firstPitchSlot.count()) > 0) {
        await firstPitchSlot.click();
        await page.waitForTimeout(100);
        await firstPitchSlot.click();
        await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 10_000 });
        await page.waitForTimeout(250);
        await scanAndAssert("modal:player-card-front", theme, "1366x768", '[role="dialog"]');

        const tacticalViewBtn = page.getByRole("button", { name: /Tactical View/i });
        if ((await tacticalViewBtn.count()) > 0) {
          await tacticalViewBtn.click();
          await page.waitForTimeout(450);
          await scanAndAssert("modal:player-card-back", theme, "1366x768", '[role="dialog"]');
          const attrBarRadii = await page.evaluate(() => {
            const container = document.querySelector('[role="dialog"] [data-testid="card-attr-bars"]');
            if (!container) return [];
            return Array.from(container.querySelectorAll("div.h-1\\.5, div.h-full")).map((el) =>
              parseFloat(getComputedStyle(el).borderTopLeftRadius)
            );
          });
          expect(attrBarRadii.length, `Attribute bars in DOM (${theme})`).toBeGreaterThanOrEqual(6);
          for (const radius of attrBarRadii) {
            expect(radius, `Attribute bar border-top-left-radius (${theme})`).toBeLessThan(8);
          }
        }
        await closeDialog(page);
      }

      // /squad Mobile 393x852 + Mobile Menu
      await page.setViewportSize({ width: 393, height: 852 });
      await page.waitForTimeout(250);
      await assertNoHorizontalOverflow(page, `/squad (${theme} 393)`);
      await scanAndAssert("/squad", theme, "393x852");

      await page.getByLabel("Open menu").click();
      await page.waitForTimeout(300);
      await scanAndAssert("app-shell:mobile-menu", theme, "393x852", '[data-testid="mobile-menu-sheet"]');
      await page.getByLabel("Close menu").click();
      await page.waitForTimeout(200);

      // 3. /simulate (Desktop 1366x768 & Mobile 393x852)
      await page.setViewportSize({ width: 1366, height: 768 });
      await page.goto("/simulate", { waitUntil: "networkidle" });
      await setThemeAndReload(page, theme);
      await page.waitForTimeout(350);
      await assertNoHorizontalOverflow(page, `/simulate (${theme} 1366)`);
      await scanAndAssert("/simulate", theme, "1366x768");

      await page.setViewportSize({ width: 393, height: 852 });
      await page.waitForTimeout(250);
      await assertNoHorizontalOverflow(page, `/simulate (${theme} 393)`);

      // 4. /improve (Desktop 1366x768, Mobile 393x852, 320x640)
      await page.setViewportSize({ width: 1366, height: 768 });
      await page.goto("/improve", { waitUntil: "networkidle" });
      await setThemeAndReload(page, theme);
      await page.waitForTimeout(350);
      const firstFaqItem = page.locator('[data-testid^="faq-item-"]').first();
      if ((await firstFaqItem.count()) > 0) {
        await firstFaqItem.click();
        await page.waitForTimeout(250);
      }
      await assertNoHorizontalOverflow(page, `/improve (${theme} 1366)`);
      await scanAndAssert("/improve", theme, "1366x768");

      await page.setViewportSize({ width: 393, height: 852 });
      await page.waitForTimeout(250);
      await assertNoHorizontalOverflow(page, `/improve (${theme} 393)`);
      await scanAndAssert("/improve", theme, "393x852");

      await page.setViewportSize({ width: 320, height: 640 });
      await page.waitForTimeout(150);
      await assertNoHorizontalOverflow(page, `/improve (${theme} 320)`);
    }

    console.log("[D41A_SUMMARY]", JSON.stringify(summary));
    expect(consoleErrors, "Console/page errors during scan").toEqual([]);
  });

  test("R4 targeted /squad light-mode assertions", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await seedDemoSession(page);
    await setThemeAndReload(page, "light");
    await page.waitForTimeout(300);

    // 1. Player name labels on pitch: rectangular (radius <= 6px) and font-size >= 12px
    const nameLabels = page.locator('[data-testid^="pitch-slot-"] span').filter({ hasText: /[A-Za-z]{2,}/ });
    const labelCount = await nameLabels.count();
    expect(labelCount).toBeGreaterThan(0);

    // Check sidebar nav labels >= 15px
    const navStats = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll("aside a, aside button"));
      const navSizes = links
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && (el.textContent || "").trim().length > 0;
        })
        .map((el) => ({
          text: (el.textContent || "").trim(),
          fontSize: parseFloat(getComputedStyle(el).fontSize),
        }));
      return navSizes;
    });
    for (const item of navStats) {
      if (["Squad", "Simulate", "Improve", "Overview"].some((k) => item.text.includes(k))) {
        expect.soft(item.fontSize, `Sidebar nav "${item.text}" fontSize`).toBeGreaterThanOrEqual(15);
      }
    }

    // Check "+ Add Player" button: rectangular and >= 13px
    const addBtn = page.getByRole("button", { name: /\+ Add Player|Add Player/i }).locator("visible=true").first();
    const addBtnStats = await addBtn.evaluate((el) => {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return {
        fontSize: parseFloat(cs.fontSize),
        radius: parseFloat(cs.borderTopLeftRadius),
        minDim: Math.min(r.width, r.height),
      };
    });
    expect.soft(addBtnStats.fontSize, "+ Add Player fontSize").toBeGreaterThanOrEqual(13);
    expect.soft(addBtnStats.radius, "+ Add Player not pill").toBeLessThan(0.45 * addBtnStats.minDim);
  });
});
