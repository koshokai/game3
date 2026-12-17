// Two videos of the scripted sequence:
//  1. Playwright recordVideo of the page running in real time (desktop 1280x800)
//  2. frame-exact capture (?capture=1, 30 fps) for iPhone 13 and desktop, joined with ffmpeg
// NODE_PATH=$(npm root -g) node tools/video.js OUTDIR TMPDIR
const { chromium, devices } = require("playwright");
const path = require("path"), fs = require("fs"), { execFileSync } = require("child_process");
const out = process.argv[2], tmp = process.argv[3], LOOP = 23, FPS = 30;
const page0 = "file://" + path.join(__dirname, "..", "index.html");
const args = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
(async () => {
  const browser = await chromium.launch({ args });
  // 1. real-time recording
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, recordVideo: { dir: tmp, size: { width: 1280, height: 800 } } });
    const page = await ctx.newPage();
    await page.goto(page0);
    await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
    await page.waitForTimeout(LOOP * 1000 + 500);
    const v = page.video(); await ctx.close();
    const webm = await v.path();
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", webm, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", path.join(out, "sample-realtime-desktop.mp4")]);
    console.log("realtime done");
  }
  // 2. frame-exact
  for (const [name, opts] of [["iphone", { ...devices["iPhone 13"], deviceScaleFactor: 2 }], ["desktop", { viewport: { width: 1280, height: 800 } }]]) {
    const dir = path.join(tmp, name); fs.mkdirSync(dir, { recursive: true });
    const ctx = await browser.newContext(opts), page = await ctx.newPage();
    await page.goto(page0 + "?capture=1");
    await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
    const N = LOOP * FPS;
    for (let i = 0; i < N; i++) {
      await page.evaluate((dt) => window.__frame(dt), 1 / FPS);
      if (i % 2 === 0) await page.waitForTimeout(0);
      await page.screenshot({ path: path.join(dir, `f${String(i).padStart(4, "0")}.jpg`), type: "jpeg", quality: 92 });
      if (i % 100 === 0) console.log(name, i, "/", N);
    }
    await ctx.close();
    const scale = name === "iphone" ? ["-vf", "scale=780:-2"] : [];
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(dir, "f%04d.jpg"), ...scale, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", path.join(out, `sample-${name}.mp4`)]);
    console.log(name, "done");
  }
  await browser.close();
})();
