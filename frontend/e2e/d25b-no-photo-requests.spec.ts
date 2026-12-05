import { expect, test, type Page } from "@playwright/test";

const PHOTO_ASSET_RE = /\/images\/.+\.(jpg|jpeg|webp)(\?|#|$)/i;

async function collectBrokenVisibleImgs(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    return Array.from(document.querySelectorAll("img"))
      .filter((img) => {
        const style = window.getComputedStyle(img);
        return (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          img.offsetParent !== null
        );
      })
      .filter((img) => !img.complete || img.naturalWidth === 0)
      .map((img) => img.getAttribute("src") || img.alt || "unknown-img");
  });
}

function attachGuards(page: Page) {
  const photoRequests: string[] = [];
  const consoleErrors: string[] = [];

  page.on("request", (req) => {
    if (PHOTO_ASSET_RE.test(req.url())) {
      photoRequests.push(req.url());
    }
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });
  page.on("pageerror", (err) => {
    consoleErrors.push(err.message);
  });

  return { photoRequests, consoleErrors };
}

test.describe("D25b Leftover Photo References Guard", () => {
  test("All main routes make zero /images/*.jpg|webp requests, have no broken imgs, and zero console errors", async ({
    page,
  }) => {
    const { photoRequests, consoleErrors } = attachGuards(page);

    // 1. Landing page /
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.getByTestId("hero-football")).toBeVisible({ timeout: 10_000 });
    expect(await collectBrokenVisibleImgs(page)).toEqual([]);

    // 2. ?demo=1 (entry with demo query) -> Launch Demo XI -> /squad (Seed XI)
    await page.goto("/?demo=1", { waitUntil: "networkidle" });
    await expect(page.getByTestId("hero-football")).toBeVisible({ timeout: 10_000 });
    expect(await collectBrokenVisibleImgs(page)).toEqual([]);

    await page.getByRole("button", { name: /Launch Demo XI/i }).click();
    await page.waitForURL(/\/squad/, { timeout: 15_000 });
    await expect(page.locator("[data-testid^='flip-token-btn-']").first()).toBeVisible({
      timeout: 15_000,
    });
    expect(await collectBrokenVisibleImgs(page)).toEqual([]);

    // 3. /squad (Seed XI direct navigation)
    await page.goto("/squad", { waitUntil: "networkidle" });
    await expect(page.locator("[data-testid^='flip-token-btn-']").first()).toBeVisible({
      timeout: 15_000,
    });
    expect(await collectBrokenVisibleImgs(page)).toEqual([]);

    // 4. /simulate (with demo session active)
    await page.goto("/simulate", { waitUntil: "networkidle" });
    await expect(page.locator("svg[role='img']:visible").first()).toBeVisible({ timeout: 15_000 });
    expect(await collectBrokenVisibleImgs(page)).toEqual([]);

    // 5. /simulate?demo=1
    await page.goto("/simulate?demo=1", { waitUntil: "networkidle" });
    await expect(page.locator("svg[role='img']:visible").first()).toBeVisible({ timeout: 15_000 });
    expect(await collectBrokenVisibleImgs(page)).toEqual([]);

    // 6. /intelligence
    await page.goto("/intelligence", { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    expect(await collectBrokenVisibleImgs(page)).toEqual([]);

    // 7. /improve
    await page.goto("/improve", { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    expect(await collectBrokenVisibleImgs(page)).toEqual([]);

    // 8. /training
    await page.goto("/training", { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    expect(await collectBrokenVisibleImgs(page)).toEqual([]);

    expect(photoRequests).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("Old localStorage store with /images/jaap-stam.jpg renders InitialsAvatar and makes zero photo requests", async ({
    page,
  }) => {
    const { photoRequests, consoleErrors } = attachGuards(page);

    await page.addInitScript(() => {
      const oldStore = {
        schemaVersion: 1,
        version: 1,
        theme: "dark",
        language: "en",
        squad: {
          formationId: "4-3-3",
          formationName: "4-3-3",
          players: [
            {
              id: "old-stam",
              name: "Jaap Stam",
              number: 6,
              position: "CB",
              x: 40,
              y: 76,
              status: "starter",
              playing: true,
              role: "captain",
              leadershipRole: "captain",
              avatarUrl: "/images/jaap-stam.jpg",
              slotId: "cb1",
              slotLabel: "CB",
            },
          ],
        },
      };
      localStorage.setItem("meshmat:v2:store", JSON.stringify(oldStore));
    });

    await page.goto("/", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Launch Demo XI/i }).click();
    await page.waitForURL(/\/squad/, { timeout: 15_000 });
    await expect(page.locator("[data-testid^='flip-token-btn-']").first()).toBeVisible({
      timeout: 15_000,
    });
    expect(await collectBrokenVisibleImgs(page)).toEqual([]);

    await page.goto("/simulate", { waitUntil: "networkidle" });
    await expect(page.locator("svg[role='img']:visible").first()).toBeVisible({ timeout: 15_000 });
    expect(await collectBrokenVisibleImgs(page)).toEqual([]);

    expect(photoRequests).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("Mocked backend response returning /images/lev-yashin.jpg renders InitialsAvatar and makes zero photo requests", async ({
    page,
  }) => {
    const { photoRequests, consoleErrors } = attachGuards(page);

    await page.addInitScript(() => {
      localStorage.setItem(
        "meshmat_session",
        JSON.stringify({
          teamId: "team-mock-d25b",
          teamName: "Mock FC",
          role: "owner",
          token: "mock-token",
        })
      );
    });

    await page.route("**/api/teams/team-mock-d25b/roster", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          teamId: "team-mock-d25b",
          players: [
            {
              id: "mock-yashin",
              name: "Lev Yashin",
              number: 1,
              position: "GK",
              x: 50,
              y: 92,
              status: "starter",
              playing: true,
              leadershipRole: "captain",
              avatarUrl: "/images/lev-yashin.jpg",
              slotId: "gk",
              slotLabel: "GK",
            },
          ],
        }),
      });
    });

    await page.route("**/api/teams/team-mock-d25b/squad", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          formationId: "4-3-3",
          formationName: "4-3-3",
          slotAssignments: [
            { slotId: "gk", playerId: "mock-yashin", x: 50, y: 92, label: "GK" },
          ],
        }),
      });
    });

    await page.goto("/squad", { waitUntil: "networkidle" });
    await page.waitForTimeout(1000);
    expect(await collectBrokenVisibleImgs(page)).toEqual([]);
    expect(photoRequests).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
