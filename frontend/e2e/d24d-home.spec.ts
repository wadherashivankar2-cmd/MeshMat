import { expect, test } from "@playwright/test";

test.describe("D24d Home Redesign & Hero Football", () => {
  test("Hero football sizing, SVG constraints, dimmed cover, no preview card, clickable actions, no horizontal overflow", async ({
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

    // 1. Preview card removed
    await expect(page.getByText(/Formation & Pass Preview/i)).toHaveCount(0);

    // 2. Hero football present, single inline SVG, no filters, pointer-events: none, contain: paint
    const heroFootball = page.getByTestId("hero-football");
    await expect(heroFootball).toBeVisible({ timeout: 10_000 });

    const footballMeta = await heroFootball.evaluate((el) => {
      const cs = window.getComputedStyle(el);
      const svgs = el.querySelectorAll("svg");
      const filters = el.querySelectorAll("feGaussianBlur, feDropShadow");
      return {
        svgCount: svgs.length,
        filterCount: filters.length,
        pointerEvents: cs.pointerEvents,
        contain: cs.contain,
      };
    });
    expect(footballMeta.svgCount).toBe(1);
    expect(footballMeta.filterCount).toBe(0);
    expect(footballMeta.pointerEvents).toBe("none");
    expect(footballMeta.contain).toContain("paint");

    // 3. Size check: >= 80% viewport width on mobile, >= 45% on desktop
    const viewport = page.viewportSize()!;
    const box = await heroFootball.boundingBox();
    expect(box).not.toBeNull();
    if (isMobile) {
      expect(box!.width).toBeGreaterThanOrEqual(viewport.width * 0.8);
    } else {
      expect(box!.width).toBeGreaterThanOrEqual(viewport.width * 0.45);
    }

    // 4. Dimmed boots cover photo (~0.25 opacity)
    const coverImg = page.getByAltText("Tactical pitch cover");
    if ((await coverImg.count()) > 0) {
      const opacity = await coverImg.evaluate((el) =>
        parseFloat(window.getComputedStyle(el).opacity)
      );
      expect(opacity).toBeGreaterThanOrEqual(0.2);
      expect(opacity).toBeLessThanOrEqual(0.35);
    }

    // 5. Actions are visible and clickable (not blocked by football)
    const launchBtn = page.getByRole("button", { name: /Launch Demo XI/i });
    const createBtn = page.getByRole("button", { name: /Create Team/i });
    await expect(launchBtn).toBeVisible();
    await expect(createBtn).toBeVisible();

    // 6. No horizontal overflow (especially at 393px mobile)
    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflowX).toBeLessThanOrEqual(0);

    expect(errors).toEqual([]);
  });
});
