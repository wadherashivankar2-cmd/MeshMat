import { expect, test } from "@playwright/test";

test.describe("D19a Squad Visuals, FX, Home, Language Modal, Seed XI", () => {
  test("Home has no sidebar/nav, Create Team modal has no example placeholders and readable language list", async ({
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
    await page.reload({ waitUntil: "networkidle" });

    // 4. Home has no sidebar (desktop) and no bottom nav (mobile) when there is no team
    await expect(page.locator("aside")).toHaveCount(0);
    await expect(page.locator('nav[aria-label="Primary mobile navigation"]')).toHaveCount(0);

    // Open Create Team modal
    await page.getByRole("button", { name: /Create Team/i }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    // 5. No placeholder examples
    const inputs = dialog.locator("input[type='text']");
    const count = await inputs.count();
    for (let i = 0; i < count; i++) {
      const ph = (await inputs.nth(i).getAttribute("placeholder")) || "";
      expect(ph).not.toMatch(/Manchester Red XI|Alex Ferguson/i);
    }

    // 6. Language selector in modal: "Languages" label, portaled list inside viewport, searchable
    await expect(dialog.getByText(/^Languages$/i)).toBeVisible();
    await dialog.getByRole("button", { name: /English/i }).click();

    const menu = page.getByTestId("language-selector-menu");
    await expect(menu).toBeVisible();

    const viewport = page.viewportSize()!;
    const menuBox = await menu.boundingBox();
    expect(menuBox).not.toBeNull();
    expect(menuBox!.x).toBeGreaterThanOrEqual(0);
    expect(menuBox!.y).toBeGreaterThanOrEqual(0);
    expect(menuBox!.x + menuBox!.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(menuBox!.y + menuBox!.height).toBeLessThanOrEqual(viewport.height + 1);

    const searchInput = menu.locator("input[type='text']");
    await searchInput.fill("Español");
    const spanishOption = menu.getByRole("button", { name: /Español/i }).first();
    await expect(spanishOption).toBeVisible();

    // Close modal before checking overflow
    await page.keyboard.press("Escape");

    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflowX).toBe(0);
    expect(errors).toEqual([]);
    void isMobile;
  });

  test("/squad has sidebar/nav, larger photo tokens without position badge, no overlap, flip works, Clear+undo works, Seed XI keeps custom player", async ({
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
    await page.reload({ waitUntil: "networkidle" });

    // Launch Demo XI
    await page.getByRole("button", { name: /Launch Demo XI/i }).click();
    await expect(page).toHaveURL(/\/squad/);
    await expect(page.getByText(/11\/11\s+Fielded/i)).toBeVisible({ timeout: 15_000 });

    // 4. Sidebar / mobile nav appears after launching team
    if (isMobile) {
      await expect(page.locator('nav[aria-label="Primary mobile navigation"]')).toBeVisible();
    } else {
      await expect(page.locator("aside").first()).toBeVisible();
    }

    // 1. Token photo box >= 36px, no position text in token badge, no overlap between neighbouring tokens
    const photoBoxes = page.locator("[data-testid^='token-photo-box-']");
    const photoCount = await photoBoxes.count();
    expect(photoCount).toBe(11);

    const boxes: Array<{ x: number; y: number; width: number; height: number }> = [];
    for (let i = 0; i < photoCount; i++) {
      const box = await photoBoxes.nth(i).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(36);
      expect(box!.height).toBeGreaterThanOrEqual(36);
      boxes.push(box!);
    }

    // Check no overlap between any two photo circles
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        const overlapX = a.x < b.x + b.width && a.x + a.width > b.x;
        const overlapY = a.y < b.y + b.height && a.y + a.height > b.y;
        if (overlapX && overlapY) {
          throw new Error(
            `Token ${i} (${JSON.stringify(a)}) overlaps token ${j} (${JSON.stringify(b)})`
          );
        }
      }
    }

    // Verify front of pitch token has no position text badge (GK, LB, CB, etc.)
    const firstSlotFront = page
      .locator("[data-testid^='pitch-slot-'] [role='button']")
      .first();
    const frontText = (await firstSlotFront.textContent()) || "";
    expect(frontText).not.toMatch(/\b(GK|LB|RB|LCB|RCB|CB|CM|LCM|RCM|LW|RW|ST)\b/);

    // 2. Flip works on a pitch token
    const flipTokenBtn = page.locator("[data-testid^='flip-token-btn-']").nth(5);
    await expect(flipTokenBtn).toBeVisible();
    const flipBox = await flipTokenBtn.boundingBox();
    expect(flipBox).not.toBeNull();
    expect(flipBox!.width).toBeGreaterThanOrEqual(44);
    expect(flipBox!.height).toBeGreaterThanOrEqual(44);

    await expect(flipTokenBtn).toHaveAttribute("aria-pressed", "false");
    await flipTokenBtn.click();
    await expect(flipTokenBtn).toHaveAttribute("aria-pressed", "true");

    const backFace = page.locator("[data-testid^='flip-token-back-']").nth(5);
    await expect(backFace).toHaveAttribute("aria-hidden", "false");
    const backText = (await backFace.textContent()) || "";
    expect(backText).toMatch(/Also plays:|No extra positions set/);

    // Flip back
    await flipTokenBtn.click();
    await expect(flipTokenBtn).toHaveAttribute("aria-pressed", "false");

    // 3. Clear leaves squad empty and Undo restores (1800ms hold)
    const clearBtn = page.getByRole("button", { name: /^Clear$/i });
    await clearBtn.dispatchEvent("pointerdown");
    await page.waitForTimeout(1900);
    await clearBtn.dispatchEvent("pointerup");
    await expect(page.getByText(/0\/11\s+Fielded/i)).toBeVisible({ timeout: 2_000 });
    const undoBtn = page.getByTestId("squad-undo-btn");
    await expect(undoBtn).toBeVisible({ timeout: 2_000 });
    await undoBtn.click();
    await expect(page.getByText(/11\/11\s+Fielded/i)).toBeVisible({ timeout: 2_000 });

    // 7. Seed XI keeps a custom player placed in a slot
    await clearBtn.dispatchEvent("pointerdown");
    await page.waitForTimeout(1900);
    await clearBtn.dispatchEvent("pointerup");
    await expect(page.getByText(/0\/11\s+Fielded/i)).toBeVisible({ timeout: 2_000 });

    // Click an empty slot to add a custom player
    const emptySlot = page.locator("[data-testid^='pitch-slot-'] [role='button']").nth(5);
    await emptySlot.click();

    const assignDialog = page.getByRole("dialog");
    await expect(assignDialog).toBeVisible();
    await assignDialog.getByPlaceholder(/Kiro, Dax/i).fill("Custom Striker");
    await assignDialog.getByRole("button", { name: /Create & Field into/i }).click();

    await expect(page.getByText(/1\/11\s+Fielded/i)).toBeVisible({ timeout: 5_000 });
    await expect(
      page.locator("[data-testid^='pitch-slot-']").getByText("Custom", { exact: true })
    ).toBeVisible();

    // Press Seed XI — custom player must still be there and slots filled to 11/11
    await page.getByRole("button", { name: /Seed XI/i }).click();
    await expect(page.getByText(/11\/11\s+Fielded/i)).toBeVisible({ timeout: 5_000 });
    await expect(
      page.locator("[data-testid^='pitch-slot-']").getByText("Custom", { exact: true })
    ).toBeVisible();

    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflowX).toBe(0);
    expect(errors).toEqual([]);
  });
});
