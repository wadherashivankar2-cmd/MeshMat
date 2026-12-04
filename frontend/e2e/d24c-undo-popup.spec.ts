import { test, expect, type Page } from "@playwright/test";

async function dragBallTo(page: Page, targetTestId: string) {
  const ball = page.getByTestId("sim-ball");
  const target = page.getByTestId(targetTestId);
  await expect(ball).toBeVisible({ timeout: 15_000 });
  await expect(target).toBeVisible({ timeout: 15_000 });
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

async function setupDemoWithSeed12759(page: Page) {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  await page.goto("/simulate?demo=1", { waitUntil: "networkidle" });
  await expect(page.getByTestId("demo-mode-badge")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("user-player-ply_09")).toBeVisible({ timeout: 15_000 });

  // Deterministic scenario computed via resolvePassAttempt:
  // Seed 12759, stepIndex 0, Demo preset (Pep, tiki_taka, balanced, Strong, 4_4_2, 4-3-3):
  //   ply_06 -> ply_09: p=69.57%, roll=0.9074 -> intercepted by ST
  //   ply_06 -> ply_10: p=96.67%, roll=0.9074 -> completed
  await page.evaluate(() => {
    const raw = localStorage.getItem("meshmat:v2:store");
    const store = raw ? JSON.parse(raw) : {};
    store.simulate = { ...(store.simulate || {}), playSeed: 12759 };
    localStorage.setItem("meshmat:v2:store", JSON.stringify(store));
  });

  await page.goto("/simulate", { waitUntil: "networkidle" });
  await expect(page.getByTestId("user-player-ply_06")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("new-seed-btn")).toHaveAttribute("title", "Seed: 12759");

  const dismiss = page.getByTestId("dismiss-simulate-hint");
  if (await dismiss.isVisible().catch(() => false)) {
    await dismiss.click();
  }
}

test.describe("D24c Undo Last Pass & Lost-Possession Popup", () => {
  test("toolbar Undo disabled at start, popup shows on interception, X closes, Undo restores holder, alternate pass succeeds, Replay clears stack", async ({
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

    await setupDemoWithSeed12759(page);

    const undoBtn = page.getByTestId("undo-pass");
    await expect(undoBtn).toBeVisible();
    await expect(undoBtn).toBeDisabled();

    const initialHolder = page.locator("[data-testid^='user-player-'][data-ball-holder='true']").first();
    await expect(initialHolder).toBeVisible();
    const initialHolderTestId = await initialHolder.getAttribute("data-testid");
    expect(initialHolderTestId).toBeTruthy();

    // Trigger intercepted pass to ply_09
    await dragBallTo(page, "user-player-ply_09");
    await page.waitForTimeout(700);

    const popup = page.getByTestId("possession-lost-popup");
    await expect(popup).toBeVisible({ timeout: 5_000 });
    await expect(popup).toContainText("You lost possession");
    await expect(popup).toContainText("ST");
    await expect(popup).toContainText("%");

    const popupBox = await popup.boundingBox();
    expect(popupBox).not.toBeNull();
    if (isMobile) {
      expect(popupBox!.width).toBeGreaterThan(240);
      expect(popupBox!.width).toBeLessThanOrEqual(393);
    } else {
      expect(popupBox!.width).toBeGreaterThanOrEqual(320);
      expect(popupBox!.width).toBeLessThanOrEqual(420);
    }

    await expect(undoBtn).toBeEnabled();

    // Close popup with X
    await page.getByTestId("possession-lost-close").click();
    await expect(popup).toBeHidden();

    // Undo restores previous holder and clears interception state
    await undoBtn.click();
    await expect(page.getByTestId(initialHolderTestId!)).toHaveAttribute("data-ball-holder", "true");
    await expect(page.getByTestId("interception-banner")).toBeHidden();
    await expect(undoBtn).toBeDisabled();

    // Pick another target (ply_03) and succeed
    await dragBallTo(page, "user-player-ply_03");
    await page.waitForTimeout(700);

    await expect(popup).toBeHidden();
    await expect(page.getByTestId("user-player-ply_03")).toHaveAttribute("data-ball-holder", "true");
    await expect(undoBtn).toBeEnabled();

    // Replay clears the undo stack
    await page.getByRole("button", { name: "Replay", exact: true }).click();
    await expect(undoBtn).toBeDisabled();
    await expect(page.getByTestId(initialHolderTestId!)).toHaveAttribute("data-ball-holder", "true");

    expect(errors).toEqual([]);
  });

  test("popup Undo pass button closes popup and restores holder", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    await setupDemoWithSeed12759(page);

    const initialHolder = page.locator("[data-testid^='user-player-'][data-ball-holder='true']").first();
    await expect(initialHolder).toBeVisible();
    const initialHolderTestId = await initialHolder.getAttribute("data-testid");
    expect(initialHolderTestId).toBeTruthy();

    await dragBallTo(page, "user-player-ply_09");
    await page.waitForTimeout(700);

    const popup = page.getByTestId("possession-lost-popup");
    await expect(popup).toBeVisible({ timeout: 5_000 });

    await page.getByTestId("possession-lost-undo").click();
    await expect(popup).toBeHidden();
    await expect(page.getByTestId(initialHolderTestId!)).toHaveAttribute("data-ball-holder", "true");
    await expect(page.getByTestId("undo-pass")).toBeDisabled();

    expect(errors).toEqual([]);
  });
});
