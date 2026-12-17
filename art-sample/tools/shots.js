// Screenshots of the sample at key moments.  NODE_PATH=$(npm root -g) node tools/shots.js [outdir] [times...]
const { chromium, devices } = require("playwright");
const path = require("path");
const out = process.argv[2] || path.join(__dirname, "..", "shots");
const times = process.argv.slice(3).map(Number);
const TIMES = times.length ? times : [1.5, 7.0, 9.4, 14.0, 18.6];
const URL = "file://" + path.join(__dirname, "..", "index.html") + "?capture=1";
(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const targets = [
    ["iphone", { ...devices["iPhone 13"], deviceScaleFactor: 2 }],
    ["desktop", { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 }],
  ];
  for (const [name, opts] of targets) {
    const ctx = await browser.newContext(opts);
    const page = await ctx.newPage();
    const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => m.type() === "error" && errs.push(m.text()));
    await page.goto(URL);
    await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
    for (const t of TIMES) {
      await page.evaluate((t) => window.__seek(t), t);
      await page.waitForTimeout(700);
      const f = path.join(out, `${name}-${String(t).replace(".", "_")}s.png`);
      await page.screenshot({ path: f }); console.log(f);  // converted to JPEG afterwards
    }
    if (errs.length) console.log("ERRORS", errs);
    await ctx.close();
  }
  await browser.close();
})();
