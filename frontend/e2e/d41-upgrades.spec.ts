import { test, expect } from "@playwright/test";

test.describe("D41 Product & UX Upgrades", () => {
  test("covers squad drag-swap, training role-gating, 10 FAQ topics + AI coach, improve logged weaknesses, team chat/log, simulate cleanup, auto-redirect & team switching", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "Run comprehensive drag/modal suite on desktop");

    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        const text = msg.text();
        if (
          !text.includes("ERR_CONNECTION_REFUSED") &&
          !text.includes("Failed to load resource")
        ) {
          errors.push(`console.error: ${text}`);
        }
      }
    });
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));

    // 7a. Create real team (30-Day token via CreateTeam), verify auto-redirect & Settings Team Management
    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.reload({ waitUntil: "networkidle" });

    await page.getByRole("button", { name: /Create Team/i }).click();
    await page.getByPlaceholder("Team name").fill("Alpha United");
    await page.getByPlaceholder("Your name").fill("Coach Sam");
    await page.getByRole("button", { name: /Create Team & Get Code/i }).click();
    await page.getByRole("button", { name: /Enter Squad Workspace/i }).click();
    await expect(page).toHaveURL(/\/squad/);

    // Visiting / with active session redirects straight to /squad
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/squad/);

    // Explicit /home stays on home view without redirecting
    await page.goto("/home", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/home/);

    // Return to /squad and seed Alpha United via Auto-Build
    await page.goto("/squad", { waitUntil: "networkidle" });
    const seedBtn = page.getByTestId("seed-xi-btn");
    await expect(seedBtn).toBeVisible({ timeout: 10_000 });
    await seedBtn.click();
    await expect(page.locator("[data-testid^='pitch-slot-']").first()).toBeVisible({
      timeout: 15_000,
    });

    // 1. Upgrade 1: Smooth Drag-and-Drop Player Position Swapping on /squad
    const slots = page.locator("[data-drop-slot-id]");
    await expect(slots.nth(1)).toBeVisible();
    const token0 = slots.nth(0).locator("[data-testid^='token-photo-box-']");
    const token1 = slots.nth(1).locator("[data-testid^='token-photo-box-']");
    const slot0Box = await token0.boundingBox();
    const slot1Box = await token1.boundingBox();
    expect(slot0Box).toBeTruthy();
    expect(slot1Box).toBeTruthy();
    const before0 = (await slots.nth(0).textContent()) || "";
    const before1 = (await slots.nth(1).textContent()) || "";
    if (slot0Box && slot1Box) {
      await page.mouse.move(slot0Box.x + slot0Box.width / 2, slot0Box.y + slot0Box.height / 2);
      await page.mouse.down();
      await page.mouse.move(slot1Box.x + slot1Box.width / 2, slot1Box.y + slot1Box.height / 2, {
        steps: 12,
      });
      await page.mouse.up();
    }
    const after0 = (await slots.nth(0).textContent()) || "";
    const after1 = (await slots.nth(1).textContent()) || "";
    expect(after0).not.toEqual(before0);
    expect(after1).not.toEqual(before1);

    // 5. Upgrade 5: Team Weekly Log & Teammate Group Chat drawer
    await page.getByTestId("team-hub-open-btn").click();
    await expect(page.getByTestId("team-hub-drawer")).toBeVisible();
    await page.getByTestId("team-chat-input").fill("Press trigger on goal kicks at 18:00");
    await page.getByTestId("team-chat-send").click();
    await expect(page.getByText("Press trigger on goal kicks at 18:00")).toBeVisible();

    await page.getByTestId("team-hub-tab-weekly").click();
    await page.getByTestId("weekly-log-focus-input").fill("Back-four compactness");
    await page.getByTestId("weekly-log-submit").click();
    await expect(page.getByText("Back-four compactness")).toBeVisible();

    // Persistence check across reload
    await page.reload({ waitUntil: "networkidle" });
    await page.getByTestId("team-hub-open-btn").click();
    await expect(page.getByText("Press trigger on goal kicks at 18:00")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("team-hub-drawer")).toHaveCount(0);

    // 7b & 8. Settings Modal: Team Management (+ New Team & switch) + compact StatsBomb credit
    await page.getByRole("button", { name: /Open settings/i }).click();
    await expect(page.getByTestId("settings-team-management")).toBeVisible();
    const creditText = await page.getByTestId("data-credits-section").textContent();
    expect(creditText?.trim()).toBe("Data fitted to Hudl StatsBomb Open Data.");

    await page.getByTestId("settings-new-team-btn").click();
    await page.getByTestId("settings-new-team-name").fill("Beta Rovers");
    await page.getByTestId("settings-new-team-submit").click();
    await expect(page).toHaveURL(/\/squad/);

    // Switch back to Alpha United via Settings dropdown
    await page.getByRole("button", { name: /Open settings/i }).click();
    const teamSelect = page.getByTestId("settings-team-select");
    const alphaOption = await teamSelect.locator("option", { hasText: "Alpha United" }).getAttribute("value");
    expect(alphaOption).toBeTruthy();
    if (alphaOption) {
      await teamSelect.selectOption(alphaOption);
    }
    await expect(page).toHaveURL(/\/squad/);

    // 2. Upgrade 2: /training Captain & Vice-Captain Role-Gated Edit & Delete
    await page.goto("/training", { waitUntil: "networkidle" });
    await page.getByTestId("training-role-captain").click();
    await page.getByRole("button", { name: /^Schedule$/i }).click();
    const todayStr = new Date().toISOString().split("T")[0];
    await page.locator("input[type='date']").first().fill(todayStr);
    await page.getByPlaceholder(/Counter-Press Triggers/i).fill("Box Rondo Circuit");
    await page.getByPlaceholder(/Counter-press in 6 seconds/i).fill("Press escape under pressure");
    await page.getByRole("button", { name: /Save Session/i }).click();
    await expect(page.getByText("Box Rondo Circuit")).toBeVisible();

    // Edit session as Captain
    await page.locator("[data-testid^='edit-training-']").first().click();
    const editDialog = page.getByTestId("edit-training-dialog");
    await expect(editDialog).toBeVisible();
    await editDialog.locator("input[type='number']").fill("60");
    await page.getByTestId("save-training-edit-btn").click();
    await expect(page.getByText(/60m\b/)).toBeVisible();

    // Switch to regular Player -> read-only lock badge, no Edit/Delete
    await page.getByTestId("training-role-player").click();
    await expect(page.locator("[data-testid^='training-readonly-badge-']").first()).toBeVisible();
    await expect(page.locator("[data-testid^='edit-training-']")).toHaveCount(0);

    // Switch back to VC and delete session
    await page.getByTestId("training-role-vice_captain").click();
    await page.locator("[data-testid^='delete-training-']").first().click();
    await expect(page.getByText("Box Rondo Circuit")).toHaveCount(0);

    // 3 & 4. Upgrades 3 & 4: /improve — Drill Protocols removed, Logged Weaknesses persisted, 10 FAQ topics + structured 4-part AI Coach
    await page.goto("/improve", { waitUntil: "networkidle" });
    await expect(page.getByText("Drill Protocols")).toHaveCount(0);
    await expect(page.getByTestId("logged-weaknesses-section")).toBeVisible();
    await page.getByTestId("improve-weakness-input").fill("Hesitates on weak foot");
    await page.getByRole("button", { name: /Log Weakness/i }).click();
    await expect(page.getByTestId("logged-weaknesses-section")).toContainText("Hesitates on weak foot");
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByTestId("logged-weaknesses-section")).toContainText("Hesitates on weak foot");
    await page.locator("[data-testid^='toggle-weakness-status-']").first().click();
    await expect(page.getByTestId("logged-weaknesses-section")).toContainText(/resolved/i);
    await page.locator("[data-testid^='delete-weakness-']").first().click();
    await expect(page.getByTestId("logged-weaknesses-section")).not.toContainText("Hesitates on weak foot");

    // 10 FAQ categories & 4-part AI Coach
    await page.getByTestId("faq-others-button").click();
    const browser = page.getByTestId("faq-topic-browser");
    await expect(browser).toBeVisible();
    const topicCards = page.locator(
      "[data-testid^='faq-topic-card-']:not([data-testid='faq-topic-card-something-else'])"
    );
    await expect(topicCards).toHaveCount(10);
    await expect(page.getByTestId("faq-topic-card-transitions")).toBeVisible();
    await expect(page.getByTestId("faq-topic-card-set-pieces")).toBeVisible();

    await page.getByTestId("faq-topic-card-something-else").click();
    await page.getByTestId("faq-coach-textarea").fill("How do I break a high press when playing out?");
    await page.getByTestId("faq-topics-continue").click();
    await page.getByTestId("faq-coach-send").click();
    const coachAnswer = page.getByTestId("faq-coach-response");
    await expect(coachAnswer).toBeVisible({ timeout: 10_000 });
    await expect(coachAnswer).toContainText("1. Immediate Action");
    await expect(coachAnswer).toContainText("2. Body Shape & Positioning");
    await expect(coachAnswer).toContainText("3. Communication Cue");
    await expect(coachAnswer).toContainText("4. Recommended Drill");

    // 6. Upgrade 6: /simulate — no manager names/mindsets
    await page.goto("/simulate", { waitUntil: "networkidle" });
    await expect(page.getByText(/Manager Mindset/i)).toHaveCount(0);
    await expect(page.getByText(/Mourinho/i)).toHaveCount(0);

    expect(errors).toEqual([]);
  });
});
