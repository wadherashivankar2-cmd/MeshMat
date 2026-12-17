import { expect, test } from "@playwright/test";
import fs from "node:fs";

test.describe("D21a Light-switch cord, button hover/active colours, receipt print", () => {
  test("cord toggles theme without overlap, primary button hover/active differ, Print squad downloads PNG when seeded and toasts when empty", async ({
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
    await page.reload({ waitUntil: "networkidle" });

    // 1. Light-switch cord on Home
    const cord = page.getByTestId("light-switch-cord");
    await expect(cord).toBeVisible({ timeout: 10_000 });
    await expect(cord).toHaveAttribute("role", "switch");
    await expect(cord).toHaveAttribute("aria-label", "Toggle dark/light mode");

    const cordBox = await cord.boundingBox();
    expect(cordBox).not.toBeNull();
    expect(cordBox!.width).toBeGreaterThanOrEqual(44);
    expect(cordBox!.height).toBeGreaterThanOrEqual(44);

    // Must not overlap any other visible header control
    const headerOverlaps = await page.evaluate(() => {
      const cordEl = document.querySelector('[data-testid="light-switch-cord"]');
      const header = document.querySelector("header");
      if (!cordEl || !header) return ["missing cord or header"];
      const cRect = cordEl.getBoundingClientRect();
      const overlaps: string[] = [];
      const controls = header.querySelectorAll("button, a, select, input");
      for (const el of Array.from(controls)) {
        if (el === cordEl || cordEl.contains(el) || el.contains(cordEl)) continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const xOverlap = Math.min(cRect.right, r.right) - Math.max(cRect.left, r.left);
        const yOverlap = Math.min(cRect.bottom, r.bottom) - Math.max(cRect.top, r.top);
        if (xOverlap > 1 && yOverlap > 1) {
          overlaps.push(`${el.tagName}:${el.getAttribute("aria-label") || el.textContent?.trim()}`);
        }
      }
      return overlaps;
    });
    expect(headerOverlaps).toEqual([]);

    // Toggle theme via click & keyboard Space
    const initialTheme = await page.evaluate(() =>
      document.documentElement.getAttribute("data-theme")
    );
    const initialChecked = await cord.getAttribute("aria-checked");
    expect(initialTheme).toBe("dark");
    expect(initialChecked).toBe("false");

    await cord.click();
    await expect(cord).toHaveAttribute("aria-checked", "true");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    await cord.focus();
    await cord.press("Space");
    await expect(cord).toHaveAttribute("aria-checked", "false");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // 2. Primary button hover and :active computed styles differ
    const launchBtn = page.getByRole("button", { name: /Launch Demo XI/i });
    await expect(launchBtn).toBeVisible();
    const defaultStyle = await launchBtn.evaluate((el) => {
      const s = window.getComputedStyle(el);
      return { bg: s.backgroundColor, img: s.backgroundImage, filter: s.filter, shadow: s.boxShadow };
    });

    await launchBtn.hover();
    await page.waitForTimeout(250);
    const hoverStyle = await launchBtn.evaluate((el) => {
      const s = window.getComputedStyle(el);
      return { bg: s.backgroundColor, img: s.backgroundImage, filter: s.filter, shadow: s.boxShadow };
    });
    expect(hoverStyle).not.toEqual(defaultStyle);

    const btnBox = await launchBtn.boundingBox();
    expect(btnBox).not.toBeNull();
    await page.mouse.move(btnBox!.x + btnBox!.width / 2, btnBox!.y + btnBox!.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(100);
    const activeStyle = await launchBtn.evaluate((el) => {
      const s = window.getComputedStyle(el);
      return { bg: s.backgroundColor, img: s.backgroundImage, filter: s.filter, shadow: s.boxShadow };
    });
    await page.mouse.up();
    expect(activeStyle).not.toEqual(hoverStyle);
    expect(activeStyle).not.toEqual(defaultStyle);

    // Check no horizontal overflow on Home
    const homeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(homeOverflow).toBeLessThanOrEqual(0);

    // 3. Navigate to /squad via Launch Demo XI
    await expect(page).toHaveURL(/\/squad/);
    await expect(page.getByText(/11\/11\s+Fielded/i)).toBeVisible({ timeout: 15_000 });

    // Cord still visible on /squad without overlap
    await expect(cord).toBeVisible();

    // Download Card inside SquadGooeyMoreMenu triggers PNG download with size > 0
    const moreBtn = page.getByTestId("squad-more-actions-btn");
    await expect(moreBtn).toBeVisible();
    await moreBtn.click();
    await page.waitForTimeout(350);

    const downloadCardBtn = page.getByTestId("squad-download-card-btn");
    await expect(downloadCardBtn).toBeVisible();
    const downloadBox = await downloadCardBtn.boundingBox();
    expect(downloadBox).not.toBeNull();
    expect(downloadBox!.height).toBeGreaterThanOrEqual(40);

    const downloadPromise = page.waitForEvent("download");
    await downloadCardBtn.click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^meshmat-lineup-.*\.png$/);
    const downloadPath = await download.path();
    expect(downloadPath).not.toBeNull();
    const stat = fs.statSync(downloadPath!);
    expect(stat.size).toBeGreaterThan(0);

    // Clear squad -> Download Card shows toast and triggers NO download
    const clearBtn = page.getByRole("button", { name: /^Clear$/i });
    await clearBtn.dispatchEvent("pointerdown");
    await page.waitForTimeout(1900);
    await clearBtn.dispatchEvent("pointerup");
    await expect(page.getByText(/0\/11\s+Fielded/i)).toBeVisible({ timeout: 5_000 });

    let unexpectedDownload = false;
    const onDownload = () => {
      unexpectedDownload = true;
    };
    page.on("download", onDownload);
    await moreBtn.click();
    await page.waitForTimeout(350);
    await page.getByTestId("squad-download-card-btn").click();
    await expect(page.getByTestId("print-squad-toast")).toBeVisible({ timeout: 5_000 });
    await page.waitForTimeout(300);
    page.off("download", onDownload);
    expect(unexpectedDownload).toBe(false);

    // No horizontal overflow on /squad
    const squadOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(squadOverflow).toBeLessThanOrEqual(0);

    expect(errors).toEqual([]);
  });
});
