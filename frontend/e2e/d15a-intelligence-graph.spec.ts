import { expect, test } from "@playwright/test";

test.describe("D15a /intelligence Relate Graph Explorer (offline snapshot)", () => {
  test("renders offline snapshot with backend stopped, node click & keyboard show edges/evidence, zero console errors, no overflow", async ({
    page,
    isMobile,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // Verify Home footer link exists and navigates to /intelligence
    await page.goto("/", { waitUntil: "networkidle" });
    const footerLink = page.getByRole("link", { name: /Relate graph/i });
    await expect(footerLink).toBeVisible();
    await footerLink.click();
    await expect(page).toHaveURL(/\/intelligence/);

    // Verify Offline snapshot badge when backend is stopped
    const badge = page.getByTestId("graph-source-badge");
    await expect(badge).toBeVisible({ timeout: 10_000 });
    await expect(badge).toHaveText("Offline snapshot");

    // Verify SVG renders nodes and labelled edges
    const svg = page.getByTestId("relate-graph-svg");
    await expect(svg).toBeVisible();

    const firstNode = page.locator("[data-testid^='graph-node-']").first();
    await expect(firstNode).toBeVisible();

    // Verify tap target >= 44px on node
    const nodeBox = await firstNode.boundingBox();
    expect(nodeBox).not.toBeNull();
    expect(nodeBox!.width).toBeGreaterThanOrEqual(44);
    expect(nodeBox!.height).toBeGreaterThanOrEqual(44);

    // Click node and verify connected edges & evidence appear
    await firstNode.click();
    await expect(page.getByTestId("graph-node-details")).toBeVisible();
    await expect(page.getByTestId("selected-node-edges")).toBeVisible();
    await expect(page.getByTestId("selected-node-evidence")).toBeVisible();

    // Keyboard accessibility: focus another node and press Enter
    const secondNode = page.locator("[data-testid^='graph-node-']").nth(3);
    await secondNode.focus();
    await secondNode.press("Enter");
    const selectedLabel = await page.getByTestId("selected-node-label").textContent();
    expect(selectedLabel?.trim().length).toBeGreaterThan(0);

    // No horizontal overflow at 393x852 (mobile) or 1366x768 (desktop)
    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflowX).toBe(0);

    // Confirm viewport width matches expected project
    const vw = await page.evaluate(() => window.innerWidth);
    if (isMobile) {
      expect(vw).toBe(393);
    } else {
      expect(vw).toBe(1366);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
