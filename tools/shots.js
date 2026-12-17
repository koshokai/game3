// Screenshots of the real game (iPhone 13 at 2x).  Serve the parent folder on :8765 first.
// NODE_PATH=$(npm root -g) node tools/shots.js docs/shots
const { chromium, devices } = require("playwright");
const path = require("path");
const out = process.argv[2] || "docs/shots";
(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const ctx = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 2, serviceWorkers: "block" });
  const page = await ctx.newPage();
  const shot = async (n) => { await page.screenshot({ path: path.join(out, n + ".png") }); console.log(n); };
  await page.goto("http://localhost:8765/game3/index.html"); await page.evaluate(() => localStorage.clear()); await page.reload();
  await page.waitForFunction(() => window.__kitchenReady, null, { timeout: 120000 });
  await page.waitForTimeout(5000); await shot("1-title");
  await page.click('.lvl[data-i="0"]'); await page.waitForTimeout(3500); await shot("2-edit");
  await page.click("#btn-try"); await page.waitForTimeout(2400); await shot("3-run");
  await page.waitForFunction(() => !window.__robot.running, null, { timeout: 120000 }); await page.waitForTimeout(600);
  await page.click("#btn-open"); await page.waitForSelector("#screen-msg:not([hidden])", { timeout: 300000 }); await page.waitForTimeout(800); await shot("4-result");
  await page.click("#btn-msg"); await page.waitForTimeout(400);
  await page.click(".chip[data-f=\"attr\"]"); await page.waitForTimeout(400); await shot("5-picker");
  await browser.close();
})();
