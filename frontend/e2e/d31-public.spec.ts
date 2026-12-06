import { test, expect } from "@playwright/test";

const FORBIDDEN_HREF_RE = /linkedin\.com|x\.com|author|author/i;
const FORBIDDEN_TEXT_RE = /author|author/i;

test.describe("D31 Public Identity Cleanup", () => {
  test("home page and settings modal contain no personal links or personal name text and zero console errors", async ({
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
    await expect(page.locator("h1").first()).toBeVisible({ timeout: 15_000 });

    const homeHrefs = await page
      .locator("a[href]")
      .evaluateAll((els) => els.map((el) => el.getAttribute("href") || ""));
    for (const href of homeHrefs) {
      expect(href).not.toMatch(FORBIDDEN_HREF_RE);
    }

    const homeText = await page.locator("body").innerText();
    expect(homeText).not.toMatch(FORBIDDEN_TEXT_RE);

    const container = isMobile
      ? page.getByTestId("mobile-menu-sheet")
      : page.getByRole("dialog");

    if (isMobile) {
      await page.getByLabel("Open menu").click();
    } else {
      await page.getByLabel("Open settings").click();
    }
    await expect(container).toBeVisible({ timeout: 10_000 });

    const modalHrefs = await container
      .locator("a[href]")
      .evaluateAll((els) => els.map((el) => el.getAttribute("href") || ""));
    for (const href of modalHrefs) {
      expect(href).not.toMatch(FORBIDDEN_HREF_RE);
    }

    const modalText = await container.innerText();
    expect(modalText).not.toMatch(FORBIDDEN_TEXT_RE);

    expect(errors).toEqual([]);
  });
});
