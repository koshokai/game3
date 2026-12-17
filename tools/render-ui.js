// Render the UI images (food icons, robot face and portrait, boss portraits) from the 3D kitchen into assets/ui/.
// python3 -m http.server 8765 (in the repo's parent folder), then: NODE_PATH=$(npm root -g) node tools/render-ui.js
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const URL = process.argv[2] || "http://localhost:8765/game3/index.html";
(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await (await browser.newContext({ viewport: { width: 800, height: 800 }, serviceWorkers: "block" })).newPage();
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  await page.goto(URL);
  await page.waitForFunction(() => window.__kitchenReady, null, { timeout: 120000 });
  const out = await page.evaluate(() => window.Kitchen.renderUI());
  for (const [k, url] of Object.entries(out)) {
    const f = path.join(__dirname, "..", "assets", "ui", k + ".png");
    fs.writeFileSync(f, Buffer.from(url.split(",")[1], "base64")); console.log(f);
  }
  await browser.close();
})();
