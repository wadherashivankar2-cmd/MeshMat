import { test, expect, type Page } from "@playwright/test";

async function measureDomMinTeammateDistanceM(page: Page): Promise<number> {
  return page.evaluate(() => {
    const isPortrait = window.innerWidth < 640;
    const els = Array.from(document.querySelectorAll('[data-testid^="user-player-"]')) as HTMLElement[];
    const pts = els.map((el) => {
      const dx = parseFloat(el.style.left || "50");
      const dy = parseFloat(el.style.top || "50");
      const lx = isPortrait ? 100 - dy : dx;
      const ly = isPortrait ? dx : dy;
      return { x: (lx / 100) * 105, y: (ly / 100) * 68 };
    });
    let minD = Infinity;
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
        if (d < minD) minD = d;
      }
    }
    return minD;
  });
}

test.describe("D13b Realistic Synchronized Movement", () => {
  test("plays 5 steps on /simulate with zero console errors and DOM min teammate distance >= 4 m", async ({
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
    await expect(page.getByTestId("user-player-ply_06")).toBeVisible({ timeout: 15_000 });

    const dismiss = page.getByTestId("dismiss-simulate-hint");
    if (await dismiss.isVisible().catch(() => false)) {
      await dismiss.click();
    }

    // Use fixed seed 16 with highest-probability lane at each step (5 steps)
    for (let step = 1; step <= 5; step++) {
      const bestLaneId = await page.evaluate(() => {
        const lanes = Array.from(document.querySelectorAll('g[data-testid^="lane-"]'));
        let bestId = "";
        let bestProb = -1;
        for (const lane of lanes) {
          const aria = lane.getAttribute("aria-label") || "";
          const m = aria.match(/(\d+)%/);
          const prob = m ? Number(m[1]) : 0;
          const tid = lane.getAttribute("data-testid") || "";
          if (prob > bestProb && tid) {
            bestProb = prob;
            bestId = tid;
          }
        }
        return bestId;
      });
      expect(bestLaneId).toBeTruthy();

      const lane = page.locator(`g[data-testid="${bestLaneId}"]`).first();
      await lane.focus();
      await lane.press("Enter");
      await page.waitForTimeout(700);

      await expect(page.getByTestId("interception-banner")).toBeHidden();
      const minDistM = await measureDomMinTeammateDistanceM(page);
      expect(minDistM, `Step ${step} DOM min teammate distance`).toBeGreaterThanOrEqual(4);
    }

    expect(errors).toEqual([]);
  });

  test("respects prefers-reduced-motion with instant transitions", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/simulate?demo=1", { waitUntil: "networkidle" });
    await expect(page.getByTestId("demo-mode-badge")).toBeVisible({ timeout: 15_000 });

    const lane = page.locator("g[data-testid='lane-ply_09']").first();
    await expect(lane).toBeVisible({ timeout: 15_000 });
    await lane.focus();
    await lane.press("Enter");

    const transitions = await page.evaluate(() => {
      const player = document.querySelector('[data-testid="user-player-ply_06"]') as HTMLElement | null;
      const ball = document.querySelector('[data-testid="sim-ball"]') as HTMLElement | null;
      return {
        playerTransition: player?.style.transition || "",
        ballTransition: ball?.style.transition || "",
      };
    });
    expect(transitions.playerTransition).toBe("none");
    expect(transitions.ballTransition).toBe("none");
    expect(errors).toEqual([]);
  });
});
