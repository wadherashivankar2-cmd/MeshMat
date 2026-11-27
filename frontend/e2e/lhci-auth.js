/**
 * LHCI puppeteerScript: clicks "Launch Demo XI" on "/" so localStorage has
 * an active team session before Lighthouse audits /squad, /simulate, /training.
 */
module.exports = async (browser, context) => {
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:3099/", { waitUntil: "networkidle2" });
  const clicked = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll("button"));
    const demo = btns.find((b) => /Launch Demo XI/i.test(b.textContent || ""));
    if (demo) {
      demo.click();
      return true;
    }
    return false;
  });
  if (clicked) {
    await page.waitForFunction(() => window.location.pathname.includes("/squad"), { timeout: 10000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 500));
  }
  await page.close();
};
