// 用真实界面把五关走一遍：初始规则开张必须出事，正确规则开张必须全对。
// 用法：在仓库上一级目录起 python3 -m http.server 8765，然后
//   NODE_PATH=$(npm root -g) node tests/ui-check.js [网址]
const { chromium, devices } = require("playwright");
const URL = process.argv[2] || "http://localhost:8765/game3/index.html";

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices["iPhone 13"], serviceWorkers: "block" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.evaluate(() => { window.Kitchen.speed = 12; });

  let fails = 0;
  const ok = (cond, what) => { console.log((cond ? "  ok   " : "  FAIL ") + what); if (!cond) fails++; };
  const rule = (ri) => `#rules .rule[data-i="${ri}"]`;
  async function pick(ri, ci, f, v) {
    await page.click(`${rule(ri)} .chip[data-f="${f}"]` + (ci == null ? "" : `[data-c="${ci}"]`));
    await page.click(`#pk-tray .tok[data-v="${v}"]`);
  }
  const add = () => page.click("#btn-add");
  const up = (ri) => page.click(`${rule(ri)} [data-up="${ri}"]`);
  async function runAndWait(btn) {
    await page.click(btn);
    await page.waitForFunction(() => !window.__robot.running && !document.getElementById("report").hidden, null, { timeout: 120000 });
  }
  async function openShop() {
    await runAndWait("#btn-open");
    await page.waitForSelector("#screen-msg:not([hidden])", { timeout: 20000 });
    return page.textContent("#msg-title");
  }
  async function closeMsg() { await page.click("#btn-msg"); await page.waitForTimeout(300); }

  const LEVELS = [
    { name: "1 坏了就扔", solve: async () => { await add(); await pick(1, 0, "attr", "any"); } },
    { name: "2 顺序很重要", solve: async () => { await up(2); await up(1); } },
    { name: "3 别忘了否则", trialPasses: true, solve: async () => {
      await add(); await pick(3, 0, "val", "fish"); await pick(3, null, "act", "fry");
      await add(); await pick(4, 0, "attr", "any"); await pick(4, null, "act", "trash");
    } },
    { name: "4 正好 70 度", trialPasses: true, solve: async () => { await pick(0, 0, "op", "≥"); } },
    { name: "5 开张大吉", solve: async () => {
      await add(); await pick(0, 0, "attr", "bad"); await pick(0, null, "act", "trash");
      await add(); await pick(1, 0, "val", "mush"); await pick(1, null, "act", "trash");
      await add(); await pick(2, 0, "val", "veg");
      await add(); await pick(3, 0, "attr", "temp");
      await add(); await pick(4, 0, "attr", "any"); await pick(4, null, "act", "fry");
    } },
  ];

  ok((await page.$$("select")).length === 0, "界面里没有系统下拉框");
  await page.click('.lvl[data-i="0"]');
  for (let i = 0; i < LEVELS.length; i++) {
    const L = LEVELS[i];
    console.log("第 " + L.name);
    await page.waitForSelector("#screen-game.active");
    if (L.trialPasses) {
      await runAndWait("#btn-try");
      const rep = await page.textContent("#report");
      const m = rep.match(/(\d+) \/ (\d+)/);
      ok(m && m[1] === m[2], "初始规则能通过试做（" + (m && m[0]) + "）");
    }
    const bad = await openShop();
    ok(bad.includes("出事"), "初始规则开张出事：" + bad);
    await closeMsg();
    await L.solve();
    const rules = await page.$$eval("#strip .mini", (els) => els.map((e) => e.textContent));
    console.log("       规则：" + rules.join(" | "));
    const good = await openShop();
    ok(good.includes("成功") || good.includes("出师"), "正确规则开张：" + good);
    await closeMsg();
  }
  ok(errors.length === 0, "没有页面错误 " + errors.join("; "));
  await browser.close();
  console.log(fails ? `\n${fails} 项没通过` : "\n全部通过");
  process.exit(fails ? 1 : 0);
})();
