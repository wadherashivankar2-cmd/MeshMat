import { test, expect, type Page } from "@playwright/test";

function contrastRatio(rgbA: string, rgbB: string): number {
  const parse = (s: string) => {
    const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (!m) return [0, 0, 0];
    return [Number(m[1]), Number(m[2]), Number(m[3])];
  };
  const lum = ([r, g, b]: number[]) => {
    const f = (c: number) => {
      const v = c / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const l1 = lum(parse(rgbA));
  const l2 = lum(parse(rgbB));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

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

test.describe("D8c UI/UX Hardening & Polish", () => {
  test("Item 1 & 4: empty states, first-visit hint persistence, lane tooltip tier text, zero console errors", async ({
    page,
    isMobile,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));

    await seedDemoSession(page);

    // 1a. /squad bench empty state after clearing pitch
    const clearBtn = page.getByRole("button", { name: /^Clear$/i }).first();
    await clearBtn.dispatchEvent("pointerdown");
    await page.waitForTimeout(1900);
    await clearBtn.dispatchEvent("pointerup");
    if (isMobile) {
      const benchToggle = page.getByRole("button", { name: /Bench \(/i });
      const expanded = await benchToggle.getAttribute("aria-expanded");
      if (expanded !== "true") await benchToggle.click();
    }
    await expect(page.getByTestId("bench-empty-state")).toBeVisible();
    // Restore with Undo
    await page.getByRole("button", { name: /Undo/i }).click();

    // 1b. /training empty states across Today, Upcoming, Completed
    await page.goto("/training", { waitUntil: "networkidle" });
    await expect(page.getByTestId("training-empty-today")).toBeVisible();
    await page.getByRole("button", { name: /Upcoming/i }).click();
    await expect(page.getByTestId("training-empty-upcoming")).toBeVisible();
    await page.getByRole("button", { name: /Completed/i }).click();
    await expect(page.getByTestId("training-empty-completed")).toBeVisible();

    // 1c. /improve empty state + filter reset
    await page.goto("/improve", { waitUntil: "networkidle" });
    await expect(page.getByTestId("logged-weaknesses-empty")).toBeVisible();
    await page.getByTestId("improve-weakness-input").fill("Hesitates under press");
    await page.getByRole("button", { name: /Log Weakness/i }).click();
    await expect(page.getByTestId("logged-weaknesses-empty")).toHaveCount(0);
    const searchInput = page.getByTestId("logged-weakness-search");
    await searchInput.fill("zzzz_no_matching_weakness");
    await expect(page.getByTestId("logged-weaknesses-empty")).toBeVisible();
    await page.getByRole("button", { name: /Reset filter/i }).click();
    await expect(page.getByTestId("logged-weaknesses-empty")).toHaveCount(0);

    // 4a. /simulate?demo=1: clear prior state so demo preset loads cleanly; hint appears, dismisses, stays dismissed on reload
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.goto("/simulate?demo=1", { waitUntil: "networkidle" });
    const hint = page.getByTestId("simulate-first-visit-hint");
    await expect(hint).toBeVisible({ timeout: 15_000 });
    await expect(hint).toContainText(/Defensive/i);
    await expect(hint).toContainText(/Super Risky/i);
    await page.getByTestId("dismiss-simulate-hint").click();
    await expect(hint).toHaveCount(0);

    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByTestId("demo-mode-badge")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("simulate-first-visit-hint")).toHaveCount(0);
    await page.waitForTimeout(750);

    // 4b. Lane tooltip displays explicit Tier text, not colour only
    const firstPill = page.locator("[data-testid^='lane-pill-']").first();
    await expect(firstPill).toBeVisible({ timeout: 15_000 });
    await firstPill.dispatchEvent("click");
    const tooltip = page.getByTestId("lane-tooltip");
    await expect(tooltip).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId("lane-tooltip-tier")).toContainText(
      /Tier:\s*(Defensive|Fair|Risky|Super Risky)/i
    );

    expect(errors).toEqual([]);
  });

  test("Item 2 & 4b: mobile 393x852 and 360x640 zero overflow, >=44px tap targets, no bottom-bar or demo-badge overlap", async ({
    page,
    isMobile,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));

    await seedDemoSession(page);

    const viewports = isMobile
      ? [
          { width: 393, height: 852 },
          { width: 360, height: 640 },
        ]
      : [{ width: 1366, height: 768 }];

    for (const vp of viewports) {
      await page.setViewportSize(vp);

      for (const route of ["/", "/squad", "/simulate?demo=1", "/training", "/improve"]) {
        await page.goto(route, { waitUntil: "networkidle" });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        );
        expect(overflow, `Overflow on ${route} at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(0);
      }

      if (isMobile) {
        // Primary controls tap target >= 44px on /simulate?demo=1
        await page.goto("/simulate?demo=1", { waitUntil: "networkidle" });
        await expect(page.getByTestId("demo-mode-badge")).toBeVisible({ timeout: 15_000 });

        for (const locator of [
          page.getByRole("button", { name: /^Play$/i }).first(),
          page.getByTestId("mobile-controls-btn"),
          page.getByTestId("reset-demo-btn"),
          page.getByTestId("show-zones-toggle"),
        ]) {
          const box = await locator.boundingBox();
          expect(box).not.toBeNull();
          expect(box!.height).toBeGreaterThanOrEqual(44);
          expect(box!.width).toBeGreaterThanOrEqual(44);
        }

        // Demo badge & Show zones toggle must not overlap each other or sibling controls
        const badgeBox = await page.getByTestId("demo-mode-badge").boundingBox();
        const zonesBox = await page.getByTestId("show-zones-toggle").boundingBox();
        const resetDemoBox = await page.getByTestId("reset-demo-btn").boundingBox();
        expect(badgeBox).not.toBeNull();
        expect(zonesBox).not.toBeNull();
        expect(resetDemoBox).not.toBeNull();

        const overlaps = (a: NonNullable<typeof badgeBox>, b: NonNullable<typeof badgeBox>) =>
          a.x < b.x + b.width &&
          a.x + a.width > b.x &&
          a.y < b.y + b.height &&
          a.y + a.height > b.y;

        expect(overlaps(badgeBox!, zonesBox!)).toBe(false);
        expect(overlaps(badgeBox!, resetDemoBox!)).toBe(false);

        // Bottom tab bar never covers main content when scrolled to bottom
        const mainBottomClear = await page.evaluate(() => {
          window.scrollTo(0, document.body.scrollHeight);
          const nav = document.querySelector('nav[aria-label="Primary mobile navigation"]');
          const main = document.querySelector("main");
          if (!nav || !main) return true;
          const navRect = nav.getBoundingClientRect();
          const mainStyle = getComputedStyle(main);
          return parseFloat(mainStyle.paddingBottom) >= navRect.height;
        });
        expect(mainBottomClear).toBe(true);
      }
    }

    expect(errors).toEqual([]);
  });

  test("Item 3: dialog focus trap & Escape, contrast >= 4.5:1 on Risky/Super Risky, reduced-motion & keyboard lane", async ({
    page,
    isMobile,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));

    await seedDemoSession(page);

    // 3a. Settings modal focus trap + Escape close
    if (isMobile) {
      await page.getByLabel("Open menu").click();
      await page.getByTestId("mobile-menu-sheet").getByRole("button", { name: /Settings/i }).click();
    } else {
      await page.getByLabel("Open settings").click();
    }
    const dialog = page.getByRole("dialog", { name: /Settings/i });
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      const inside = await dialog.evaluate((el) => el.contains(document.activeElement));
      expect(inside).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    // 3b. Simulate Risky vs Super Risky contrast >= 4.5:1 + keyboard Enter pass + reduced-motion
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.goto("/simulate?demo=1", { waitUntil: "networkidle" });
    const lane = page.locator("g[data-testid^='lane-']:not([data-testid^='lane-pill-'])").first();
    await expect(lane).toBeVisible({ timeout: 15_000 });
    const laneTarget = (await lane.getAttribute("data-testid"))!.replace("lane-", "");

    for (const tier of ["risky", "super_risky"] as const) {
      const pill = page.getByTestId(`legend-tier-${tier}`);
      const colors = await pill.evaluate((el) => {
        const textEl = el.querySelector("span:last-child") || el;
        return {
          fg: getComputedStyle(textEl).color,
          bg: getComputedStyle(el).backgroundColor,
        };
      });
      expect(contrastRatio(colors.fg, colors.bg)).toBeGreaterThanOrEqual(4.5);
    }

    // Keyboard lane activation (drag alternative)
    await lane.focus();
    await lane.press("Enter");
    await expect(page.getByTestId("sim-pitch")).toHaveAttribute("data-last-pass-target", laneTarget, {
      timeout: 5_000,
    });

    expect(errors).toEqual([]);
  });
});
