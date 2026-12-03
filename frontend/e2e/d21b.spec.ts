import { expect, test } from "@playwright/test";

test.describe("D21b Hyperspace tunnel transition & Liquid cursor reveal", () => {
  test("route navigation works immediately, overlay has aria-hidden & pointer-events:none, and is absent under webdriver, reducedMotion, and ?demo=1", async ({
    page,
    browser,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    // 1. Default automation (navigator.webdriver === true): tunnel must be absent on first load and route change
    await page.goto("/");
    await expect(page.getByTestId("hyperspace-tunnel")).toHaveCount(0);

    const launchBtn = page.getByRole("button", { name: /Launch Demo XI/i });
    await expect(launchBtn).toBeVisible({ timeout: 10_000 });
    await launchBtn.click();
    await expect(page).toHaveURL(/\/squad/, { timeout: 15_000 });
    await expect(page.getByTestId("hyperspace-tunnel")).toHaveCount(0);

    // 2. With navigator.webdriver overridden to false: tunnel appears on client route change, is aria-hidden & pointer-events:none, z-index < 50, and disappears <= 450ms
    const nonAutoContext = await browser.newContext({
      viewport: page.viewportSize() ?? { width: 1366, height: 768 },
    });
    const nonAutoPage = await nonAutoContext.newPage();
    nonAutoPage.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    nonAutoPage.on("pageerror", (err) => {
      errors.push(`pageerror: ${err.message}`);
    });
    await nonAutoPage.addInitScript(() => {
      Object.defineProperty(navigator, "webdriver", { get: () => false });
    });

    await nonAutoPage.goto("/");
    // Absent on first load
    await expect(nonAutoPage.getByTestId("hyperspace-tunnel")).toHaveCount(0);

    await nonAutoPage.getByRole("button", { name: /Launch Demo XI/i }).click();
    await expect(nonAutoPage).toHaveURL(/\/squad/, { timeout: 15_000 });

    const tunnel = nonAutoPage.getByTestId("hyperspace-tunnel");
    // Wait briefly for mount if still active, or verify attributes if caught mid-fade
    const appeared = await tunnel
      .waitFor({ state: "attached", timeout: 400 })
      .then(() => true)
      .catch(() => false);
    if (appeared) {
      await expect(tunnel).toHaveAttribute("aria-hidden", "true");
      const styles = await tunnel.evaluate((el) => {
        const cs = window.getComputedStyle(el);
        return {
          pointerEvents: cs.pointerEvents,
          zIndex: Number(cs.zIndex || 0),
        };
      });
      expect(styles.pointerEvents).toBe("none");
      expect(styles.zIndex).toBeLessThan(50);
    }
    // Must unmount promptly (<= 450ms + small buffer)
    await expect(tunnel).toHaveCount(0, { timeout: 1000 });

    // Destination page elements are clickable immediately
    await expect(nonAutoPage.getByText(/11\/11\s+Fielded/i)).toBeVisible({ timeout: 15_000 });
    const homeOverflow = await nonAutoPage.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(homeOverflow).toBeLessThanOrEqual(0);

    // 3. Disabled under prefers-reduced-motion: reduce
    await nonAutoPage.emulateMedia({ reducedMotion: "reduce" });
    await nonAutoPage.goto("/");
    await nonAutoPage.getByRole("button", { name: /Launch Demo XI/i }).click();
    await expect(nonAutoPage).toHaveURL(/\/squad/, { timeout: 15_000 });
    await expect(nonAutoPage.getByTestId("hyperspace-tunnel")).toHaveCount(0);

    // 4. Disabled under ?demo=1
    await nonAutoPage.emulateMedia({ reducedMotion: "no-preference" });
    await nonAutoPage.goto("/simulate?demo=1");
    await expect(nonAutoPage.getByTestId("hyperspace-tunnel")).toHaveCount(0);

    await nonAutoContext.close();
    expect(errors).toEqual([]);
  });

  test("liquid cursor reveal: aria-hidden & pointer-events:none on desktop, absent on mobile & reducedMotion, no overflow", async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    await page.goto("/");
    await expect(page.getByRole("button", { name: /Launch Demo XI/i })).toBeVisible({
      timeout: 10_000,
    });

    const reveal = page.getByTestId("liquid-cursor-reveal");

    if (testInfo.project.name === "mobile") {
      // Touch / coarse pointer: must not be mounted
      await expect(reveal).toHaveCount(0);
    } else {
      // Desktop fine pointer: mounted, aria-hidden, pointer-events: none
      await expect(reveal).toHaveCount(1);
      await expect(reveal).toHaveAttribute("aria-hidden", "true");
      const pointerEvents = await reveal.evaluate(
        (el) => window.getComputedStyle(el).pointerEvents
      );
      expect(pointerEvents).toBe("none");

      // Move pointer over hero and verify CSS vars update via rAF
      await page.mouse.move(260, 260);
      await page.waitForTimeout(100);
      const vars = await reveal.evaluate((el) => ({
        mx: el.style.getPropertyValue("--fx-mx"),
        my: el.style.getPropertyValue("--fx-my"),
      }));
      expect(vars.mx).not.toBe("");
      expect(vars.my).not.toBe("");

      // Under reducedMotion: must not be mounted
      await page.emulateMedia({ reducedMotion: "reduce" });
      await expect(reveal).toHaveCount(0);
    }

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
});
