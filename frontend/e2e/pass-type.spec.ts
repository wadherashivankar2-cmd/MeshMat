import { test, expect } from "@playwright/test";

test.describe("D6b Simulate Pass Type & Legend", () => {
  test("auto tap uses engine choice, drag respects explicit mode, legend has 4 distinct tier colours, zero console errors", async ({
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

    await page.goto("/");
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });

    await page.goto("/simulate?demo=1", { waitUntil: "networkidle" });
    await expect(page.getByTestId("demo-mode-badge")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("lane-ply_09").first()).toBeVisible({ timeout: 15_000 });

    // 1. Legend displays all 4 tiers with 4 distinct colours
    const tierKeys = ["defensive", "fair", "risky", "super_risky"] as const;
    const tierColors = new Set<string>();
    for (const key of tierKeys) {
      const item = page.getByTestId(`legend-tier-${key}`);
      await expect(item).toBeVisible();
      const color = await item.evaluate((el) => getComputedStyle(el).borderTopColor);
      tierColors.add(color);
    }
    expect(tierColors.size).toBe(4);

    // 2. Auto mode: tapping ply_06 then far-upfield ply_09 (dx > 8.0) chooses engine option ("pass", since throughBall is offside)
    const engineDelivery = await page.getByTestId("lane-ply_09").first().getAttribute("data-delivery");
    expect(engineDelivery).toBe("pass");

    const passerToken = page.getByTestId("user-player-ply_06");
    const targetToken = page.getByTestId("user-player-ply_09");
    await passerToken.click({ position: { x: 4, y: 4 } });
    await targetToken.click();

    const pitch = page.getByTestId("sim-pitch");
    await expect(pitch).toHaveAttribute("data-last-pass-target", "ply_09", { timeout: 5_000 });
    await expect(pitch).toHaveAttribute("data-last-pass-mode", "pass");

    // 3. Reset demo (seed 16), force Pass Delivery = "through", drag ball to ply_11 -> must use "through_ball"
    await page.getByTestId("reset-demo-btn").click();
    await expect(pitch).toHaveAttribute("data-last-pass-mode", "");
    await expect(page.getByTestId("lane-ply_09").first()).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(750);

    if (isMobile) {
      await page.getByTestId("mobile-controls-btn").click();
    }
    const deliverySelect = page.getByLabel("Pass Delivery");
    await expect(deliverySelect).toBeVisible();
    await deliverySelect.selectOption("through");
    if (isMobile) {
      await page.getByLabel("Close controls").click();
    }

    const ball = page.getByTestId("sim-ball");
    const dragTarget = page.getByTestId("user-player-ply_11");
    await pitch.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await pitch.scrollIntoViewIfNeeded();
    await dragTarget.scrollIntoViewIfNeeded();
    await ball.scrollIntoViewIfNeeded();
    await ball.dragTo(dragTarget, {
      targetPosition: { x: 22, y: 22 },
      force: true,
    });

    await expect(pitch).toHaveAttribute("data-last-pass-target", "ply_11", { timeout: 5_000 });
    await expect(pitch).toHaveAttribute("data-last-pass-mode", "through_ball");

    expect(errors).toEqual([]);
  });
});
