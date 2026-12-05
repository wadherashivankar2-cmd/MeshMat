import { expect, test } from "@playwright/test";

const PLAYER_OR_PHOTO_ASSET_RE = /\/images\/.+\.(jpg|jpeg|webp)$/i;

test.describe("D25a Asset Cleanup & Generated Visuals", () => {
  test("Home loads with no console errors and no legacy photo requests", async ({ page }) => {
    const errors: string[] = [];
    const badRequests: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => {
      errors.push(err.message);
    });
    page.on("request", (req) => {
      if (PLAYER_OR_PHOTO_ASSET_RE.test(req.url())) {
        badRequests.push(req.url());
      }
    });

    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.getByTestId("hero-football")).toBeVisible({ timeout: 10_000 });

    expect(badRequests).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("Squad (Seed XI) renders generated avatars, no broken imgs, and no photo requests", async ({
    page,
  }) => {
    const badRequests: string[] = [];
    page.on("request", (req) => {
      if (PLAYER_OR_PHOTO_ASSET_RE.test(req.url())) {
        badRequests.push(req.url());
      }
    });

    await page.goto("/", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Launch Demo XI/i }).click();
    await page.waitForURL(/\/squad/, { timeout: 15_000 });

    // Wait for pitch tokens to mount (11 starters have flip-token-btn-<id>)
    const flipBtns = page.locator("[data-testid^='flip-token-btn-']");
    await expect(flipBtns.first()).toBeVisible({ timeout: 15_000 });

    // Every visible <img> must have loaded cleanly (naturalWidth > 0)
    const brokenImgs = await page.evaluate(() => {
      return Array.from(document.querySelectorAll("img"))
        .filter((img) => {
          const style = window.getComputedStyle(img);
          return style.display !== "none" && style.visibility !== "hidden" && img.offsetParent !== null;
        })
        .filter((img) => !img.complete || img.naturalWidth === 0)
        .map((img) => img.getAttribute("src") || img.alt);
    });
    expect(brokenImgs).toEqual([]);

    // Every pitch token shows an SVG avatar with initials text
    const visibleAvatars = page.locator("svg[role='img']:visible");
    expect(await visibleAvatars.count()).toBeGreaterThanOrEqual(11);

    const emptyAvatars = await page.evaluate(() => {
      return Array.from(document.querySelectorAll("svg[role='img']"))
        .filter((svg) => (svg.textContent || "").trim().length === 0)
        .map((svg) => svg.getAttribute("aria-label") || "unknown");
    });
    expect(emptyAvatars).toEqual([]);
    expect(badRequests).toEqual([]);
  });

  test("Simulate renders generated avatars, no broken imgs, and no photo requests", async ({
    page,
  }) => {
    const badRequests: string[] = [];
    page.on("request", (req) => {
      if (PLAYER_OR_PHOTO_ASSET_RE.test(req.url())) {
        badRequests.push(req.url());
      }
    });

    await page.goto("/simulate?demo=1", { waitUntil: "networkidle" });

    // Wait for generated SVG avatars on the pitch
    const visibleAvatars = page.locator("svg[role='img']:visible");
    await expect(visibleAvatars.first()).toBeVisible({ timeout: 15_000 });
    expect(await visibleAvatars.count()).toBeGreaterThanOrEqual(11);

    const brokenImgs = await page.evaluate(() => {
      return Array.from(document.querySelectorAll("img"))
        .filter((img) => {
          const style = window.getComputedStyle(img);
          return style.display !== "none" && style.visibility !== "hidden" && img.offsetParent !== null;
        })
        .filter((img) => !img.complete || img.naturalWidth === 0)
        .map((img) => img.getAttribute("src") || img.alt);
    });
    expect(brokenImgs).toEqual([]);

    const emptyAvatars = await page.evaluate(() => {
      return Array.from(document.querySelectorAll("svg[role='img']"))
        .filter((svg) => (svg.textContent || "").trim().length === 0)
        .map((svg) => svg.getAttribute("aria-label") || "unknown");
    });
    expect(emptyAvatars).toEqual([]);
    expect(badRequests).toEqual([]);
  });
});
