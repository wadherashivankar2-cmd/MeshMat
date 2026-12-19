import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const PHOTO_PATH = path.resolve(process.cwd(), "public/media/home-hero.webp");

async function scanCanvasPixels(page: Page) {
  return page.evaluate(() => {
    const canvas = document.querySelector(
      '[data-testid="hero-football-canvas"]'
    ) as HTMLCanvasElement | null;
    if (!canvas) return null;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const { width, height } = canvas;
    if (width === 0 || height === 0) return null;
    const rect = canvas.getBoundingClientRect();
    const dpr = rect.width > 0 ? width / rect.width : 1;
    const data = ctx.getImageData(0, 0, width, height).data;

    let minX = width;
    let maxX = -1;
    let minY = height;
    let maxY = -1;
    let nonZero = 0;
    let sumX = 0;
    let sumY = 0;
    let nonGreyCount = 0;
    let maxOpaqueR = -1;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        const a = data[idx + 3];
        if (a > 0) {
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          if (r !== g || g !== b) {
            nonGreyCount++;
          }
          if (a === 255 && r > maxOpaqueR) {
            maxOpaqueR = r;
          }
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          nonZero++;
          sumX += x;
          sumY += y;
        }
      }
    }

    const drawnWidthPx = maxX >= minX ? maxX - minX + 1 : 0;
    const drawnHeightPx = maxY >= minY ? maxY - minY + 1 : 0;
    return {
      canvasWidth: width,
      canvasHeight: height,
      cssWidth: rect.width,
      dpr,
      drawnCssWidth: drawnWidthPx / dpr,
      drawnCssHeight: drawnHeightPx / dpr,
      widthRatio: width > 0 ? drawnWidthPx / width : 0,
      centerXOffsetRatio: width > 0 ? Math.abs((minX + maxX) / 2 - width / 2) / width : 1,
      centerYOffsetRatio: height > 0 ? Math.abs((minY + maxY) / 2 - height / 2) / height : 1,
      nonZero,
      cx: nonZero > 0 ? sumX / nonZero : 0,
      cy: nonZero > 0 ? sumY / nonZero : 0,
      nonGreyCount,
      maxOpaqueR,
    };
  });
}

test.describe("D37 Home Photo Panel & Grey Symmetric Dots Football", () => {
  test("Desktop 1366x768 & 1920x1080: drawn size, D5 grey dots, theme switch, photo panel, scatter & Launch Demo XI", async ({
    page,
  }) => {
    const errors: string[] = [];
    const mediaRequests: string[] = [];
    const imagePhotoRequests: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      errors.push(`pageerror: ${err.message}`);
    });
    page.on("request", (req) => {
      const url = req.url();
      if (url.includes("/media/")) mediaRequests.push(url);
      if (/\/images\/.+\.(jpg|jpeg|webp)(\?|#|$)/i.test(url)) {
        imagePhotoRequests.push(url);
      }
    });

    // 1. Desktop 1366x768
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/", { waitUntil: "networkidle" });

    const heroFootball = page.getByTestId("hero-football");
    const sidePanel = page.getByTestId("hero-side-panel");
    const canvas = page.getByTestId("hero-football-canvas");

    await expect(heroFootball).toBeVisible();
    await expect(sidePanel).toBeVisible();
    await expect(canvas).toBeVisible({ timeout: 10_000 });
    await expect(heroFootball).toHaveAttribute("data-loop", "stopped");

    const scan1366 = await scanCanvasPixels(page);
    expect(scan1366).not.toBeNull();
    console.log(
      `[D37 MEASURE] 1366x768 drawnCssWidth=${scan1366!.drawnCssWidth.toFixed(1)}px cssWidth=${scan1366!.cssWidth.toFixed(1)}px`
    );
    expect(scan1366!.widthRatio).toBeGreaterThanOrEqual(0.9);
    expect(scan1366!.drawnCssWidth).toBeGreaterThanOrEqual(300);
    expect(scan1366!.centerXOffsetRatio).toBeLessThanOrEqual(0.02);
    expect(scan1366!.centerYOffsetRatio).toBeLessThanOrEqual(0.02);
    expect(scan1366!.nonGreyCount).toBe(0);
    expect(Math.abs(scan1366!.maxOpaqueR - 255)).toBeLessThanOrEqual(1); // #ffffff

    const verticalOverflow1366 = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight
    );
    expect(verticalOverflow1366).toBeLessThanOrEqual(0);

    // Photo panel checks if file exists
    const hasPhoto = fs.existsSync(PHOTO_PATH);
    if (hasPhoto) {
      const photo = page.getByTestId("hero-photo");
      await expect(photo).toBeVisible();
      const photoMeta = await photo.evaluate((el) => {
        const img = el as HTMLImageElement;
        return {
          naturalWidth: img.naturalWidth,
          src: img.getAttribute("src") || "",
          alt: img.getAttribute("alt") || "",
        };
      });
      expect(photoMeta.naturalWidth).toBeGreaterThanOrEqual(700);
      const parsedSrc = new URL(photoMeta.src, "http://127.0.0.1");
      const resolvedPhotoPath =
        parsedSrc.pathname === "/_next/image"
          ? parsedSrc.searchParams.get("url") || ""
          : parsedSrc.pathname;
      expect(resolvedPhotoPath.startsWith("/media/")).toBe(true);
      expect(photoMeta.alt.trim().length).toBeGreaterThan(0);

      const panelBox = await sidePanel.boundingBox();
      const photoBox = await photo.boundingBox();
      expect(panelBox).not.toBeNull();
      expect(photoBox).not.toBeNull();
      expect(Math.abs(photoBox!.width - panelBox!.width)).toBeLessThanOrEqual(2);
      expect(Math.abs(photoBox!.height - panelBox!.height)).toBeLessThanOrEqual(2);
    }
    expect(imagePhotoRequests).toEqual([]);

    const overflow1366 = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow1366).toBeLessThanOrEqual(0);

    // 2. Desktop 1920x1080
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.waitForTimeout(200);

    const scan1920 = await scanCanvasPixels(page);
    expect(scan1920).not.toBeNull();
    console.log(
      `[D37 MEASURE] 1920x1080 drawnCssWidth=${scan1920!.drawnCssWidth.toFixed(1)}px cssWidth=${scan1920!.cssWidth.toFixed(1)}px`
    );
    expect(scan1920!.widthRatio).toBeGreaterThanOrEqual(0.9);
    expect(scan1920!.drawnCssWidth).toBeGreaterThanOrEqual(580);
    expect(scan1920!.centerXOffsetRatio).toBeLessThanOrEqual(0.02);
    expect(scan1920!.centerYOffsetRatio).toBeLessThanOrEqual(0.02);
    expect(scan1920!.nonGreyCount).toBe(0);

    const overflow1920 = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow1920).toBeLessThanOrEqual(0);

    // 3. Switch to light theme via light-switch-cord -> dots become #525252 (82)
    const cord = page.getByTestId("light-switch-cord");
    await expect(cord).toBeVisible();
    await cord.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.waitForTimeout(100);

    const lightScan = await scanCanvasPixels(page);
    expect(lightScan).not.toBeNull();
    expect(lightScan!.nonGreyCount).toBe(0);
    expect(Math.abs(lightScan!.maxOpaqueR - 82)).toBeLessThanOrEqual(1); // #525252
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // Switch back to dark
    await cord.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // 4. Mouse movement changes pixel hash and settles within 3s
    const restHash = await scanCanvasPixels(page);
    const canvasBox = await canvas.boundingBox();
    expect(canvasBox).not.toBeNull();
    const cx = canvasBox!.x + canvasBox!.width * 0.5;
    const cy = canvasBox!.y + canvasBox!.height * 0.5;
    await page.mouse.move(cx - 40, cy - 20);
    await page.mouse.move(cx + 30, cy + 20, { steps: 6 });
    await page.waitForTimeout(120);

    const scattered = await scanCanvasPixels(page);
    expect(scattered).not.toBeNull();
    const delta =
      Math.abs(scattered!.cx - restHash!.cx) +
      Math.abs(scattered!.cy - restHash!.cy) +
      Math.abs(scattered!.nonZero - restHash!.nonZero);
    expect(delta).toBeGreaterThan(2);

    await page.mouse.move(10, 10);
    await expect(heroFootball).toHaveAttribute("data-loop", "stopped", { timeout: 3000 });

    // 5. Launch Demo XI still navigates
    await page.getByRole("button", { name: /Launch Demo XI/i }).click();
    await expect(page).toHaveURL(/\/squad/, { timeout: 15_000 });
    expect(errors).toEqual([]);
  });

  test("Mobile 393x852 & 320x640: drawn width >= 80% of 393, grey pixels, zero overflow", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto("/", { waitUntil: "networkidle" });

    const canvas = page.getByTestId("hero-football-canvas");
    await expect(canvas).toBeVisible({ timeout: 10_000 });

    const scan393 = await scanCanvasPixels(page);
    expect(scan393).not.toBeNull();
    console.log(
      `[D37 MEASURE] 393x852 drawnCssWidth=${scan393!.drawnCssWidth.toFixed(1)}px cssWidth=${scan393!.cssWidth.toFixed(1)}px`
    );
    expect(scan393!.widthRatio).toBeGreaterThanOrEqual(0.9);
    expect(scan393!.drawnCssWidth).toBeGreaterThanOrEqual(393 * 0.8);
    expect(scan393!.nonGreyCount).toBe(0);

    const overflow393 = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow393).toBeLessThanOrEqual(0);

    await page.setViewportSize({ width: 320, height: 640 });
    await page.waitForTimeout(100);
    const overflow320 = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow320).toBeLessThanOrEqual(0);

    expect(errors).toEqual([]);
  });

  test("Blocked photo request falls back to generated-art panel with no broken image", async ({
    page,
  }) => {
    await page.route("**/media/home-hero.webp*", (route) => route.abort());
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/", { waitUntil: "networkidle" });

    const sidePanel = page.getByTestId("hero-side-panel");
    await expect(sidePanel).toBeVisible();
    await expect(page.getByTestId("hero-photo")).toHaveCount(0);

    const brokenImgs = await page.evaluate(() =>
      Array.from(document.querySelectorAll("img")).filter(
        (img) => !img.complete || img.naturalWidth === 0
      ).length
    );
    expect(brokenImgs).toBe(0);
  });

  test("Reduced motion keeps loop stopped and canvas non-blank", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto("/", { waitUntil: "networkidle" });

    const heroFootball = page.getByTestId("hero-football");
    const canvas = page.getByTestId("hero-football-canvas");
    await expect(canvas).toBeVisible({ timeout: 10_000 });
    await expect(heroFootball).toHaveAttribute("data-loop", "stopped");

    const scan = await scanCanvasPixels(page);
    expect(scan).not.toBeNull();
    expect(scan!.nonZero).toBeGreaterThan(100);
    expect(scan!.nonGreyCount).toBe(0);
    await expect(heroFootball).toHaveAttribute("data-loop", "stopped");
  });
});
