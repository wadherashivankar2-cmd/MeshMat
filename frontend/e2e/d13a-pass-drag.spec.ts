import { test, expect, type Page } from "@playwright/test";

async function dragBallTo(page: Page, targetTestId: string) {
  const pitch = page.getByTestId("sim-pitch");
  const ball = page.getByTestId("sim-ball");
  const target = page.getByTestId(targetTestId);
  await expect(ball).toBeVisible({ timeout: 15_000 });
  await expect(target).toBeVisible({ timeout: 15_000 });
  await pitch.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await pitch.scrollIntoViewIfNeeded();
  await target.scrollIntoViewIfNeeded();
  await ball.scrollIntoViewIfNeeded();

  const ballBox = await ball.boundingBox();
  const targetBox = await target.boundingBox();
  if (!ballBox || !targetBox) {
    throw new Error(`Missing boundingBox for sim-ball or ${targetTestId}`);
  }

  const sx = ballBox.x + ballBox.width / 2;
  const sy = ballBox.y + ballBox.height / 2;
  const dx = targetBox.x + targetBox.width / 2;
  const dy = targetBox.y + targetBox.height / 2;

  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(dx, dy, { steps: 10 });
  await page.mouse.up();
}

test.describe("D13a Ball Drag & Interception Feedback", () => {
  test("seeded completed pass (seed 16) moves the ball and possession to the receiver", async ({
    page,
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
    await expect(page.getByTestId("user-player-ply_09")).toBeVisible({ timeout: 15_000 });

    const dismiss = page.getByTestId("dismiss-simulate-hint");
    if (await dismiss.isVisible().catch(() => false)) {
      await dismiss.click();
    }

    await dragBallTo(page, "user-player-ply_09");
    await page.waitForTimeout(700);

    await expect(page.getByTestId("interception-banner")).toBeHidden();
    await expect(page.getByTestId("sim-pitch")).toHaveAttribute("data-last-pass-target", "ply_09");

    const receiverHasBall = await page
      .getByTestId("user-player-ply_09")
      .evaluate((el) => Boolean(el.querySelector(".bg-amber-400")));
    expect(receiverHasBall).toBe(true);

    const ballAtReceiver = await page.evaluate(() => {
      const ball = document.querySelector('[data-testid="sim-ball"]') as HTMLElement | null;
      const recv = document.querySelector('[data-testid="user-player-ply_09"]') as HTMLElement | null;
      if (!ball || !recv) return false;
      const bRect = ball.getBoundingClientRect();
      const rRect = recv.getBoundingClientRect();
      const dist = Math.hypot(
        bRect.x + bRect.width / 2 - (rRect.x + rRect.width / 2),
        bRect.y + bRect.height / 2 - (rRect.y + rRect.height / 2)
      );
      return dist < 40;
    });
    expect(ballAtReceiver).toBe(true);
    expect(errors).toEqual([]);
  });

  test("seeded failed pass (seed 12759) animates to interception point, shows chance banner, and clears passer possession", async ({
    page,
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
    await expect(page.getByTestId("user-player-ply_09")).toBeVisible({ timeout: 15_000 });

    // Switch to fixed failing seed 12759 and reload /simulate
    await page.evaluate(() => {
      const raw = localStorage.getItem("meshmat:v2:store");
      const store = raw ? JSON.parse(raw) : {};
      store.simulate = { ...(store.simulate || {}), playSeed: 12759 };
      localStorage.setItem("meshmat:v2:store", JSON.stringify(store));
    });

    await page.goto("/simulate", { waitUntil: "networkidle" });
    await expect(page.getByTestId("user-player-ply_09")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("new-seed-btn")).toHaveAttribute("title", "Seed: 12759");

    const dismiss = page.getByTestId("dismiss-simulate-hint");
    if (await dismiss.isVisible().catch(() => false)) {
      await dismiss.click();
    }

    const startBallPos = await page.evaluate(() => {
      const b = document.querySelector('[data-testid="sim-ball"]') as HTMLElement | null;
      return { left: b?.style.left, top: b?.style.top };
    });

    await dragBallTo(page, "user-player-ply_09");
    await page.waitForTimeout(700);

    const banner = page.getByTestId("interception-banner");
    await expect(banner).toBeVisible({ timeout: 5_000 });
    await expect(banner).toContainText(/Intercepted by .+, \d+% chance/);

    await expect(page.getByTestId("interception-point")).toBeVisible();

    const passerStillHasBall = await page
      .getByTestId("user-player-ply_06")
      .evaluate((el) => Boolean(el.querySelector(".bg-amber-400")));
    expect(passerStillHasBall).toBe(false);

    const endBallPos = await page.evaluate(() => {
      const b = document.querySelector('[data-testid="sim-ball"]') as HTMLElement | null;
      return { left: b?.style.left, top: b?.style.top };
    });
    expect(endBallPos).not.toEqual(startBallPos);
    expect(errors).toEqual([]);
  });

  test("drop-target hit testing resolves on every teammate (no silent snap-back to passer)", async ({
    page,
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

    const dismiss = page.getByTestId("dismiss-simulate-hint");
    if (await dismiss.isVisible().catch(() => false)) {
      await dismiss.click();
    }

    const teammates = [
      "ply_01",
      "ply_05",
      "ply_03",
      "ply_04",
      "ply_02",
      "ply_10",
      "ply_08",
      "ply_11",
      "ply_07",
      "ply_09",
    ];

    for (const tm of teammates) {
      await page.getByTestId("reset-demo-btn").click();
      await page.waitForTimeout(700);

      await dragBallTo(page, `user-player-${tm}`);
      await page.waitForTimeout(700);

      const outcome = await page.evaluate((tmId) => {
        const pitch = document.querySelector('[data-testid="sim-pitch"]');
        const banner = document.querySelector('[data-testid="interception-banner"]');
        const targetHolder = document.querySelector(`[data-testid="user-player-${tmId}"] .bg-amber-400`);
        return {
          lastTarget: pitch?.getAttribute("data-last-pass-target") || "",
          hasBanner: Boolean(banner),
          targetHoldsBall: Boolean(targetHolder),
        };
      }, tm);

      const resolvedCleanly =
        outcome.hasBanner || (outcome.lastTarget === tm && outcome.targetHoldsBall);
      expect(resolvedCleanly, `Teammate ${tm} drop did not resolve cleanly: ${JSON.stringify(outcome)}`).toBe(
        true
      );
    }

    expect(errors).toEqual([]);
  });
});
