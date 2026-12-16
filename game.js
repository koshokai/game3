// 机器人学徒 —— 给机器人厨师写规则，学会条件、顺序、否则和边界
(function () {
  "use strict";

  // ---------------- 世界 ----------------
  const KINDS = {
    meat: { em: "🥩", name: "肉" },
    fish: { em: "🐟", name: "鱼" },
    veg: { em: "🥬", name: "青菜" },
    mush: { em: "🍄", name: "野蘑菇" },
  };
  const ACTS = {
    fry: { em: "🍳", name: "下锅煎" },
    serve: { em: "🍽️", name: "上菜" },
    trash: { em: "🗑️", name: "扔掉" },
  };
  const OPS = ["<", "≤", "=", "≥", ">"];
  const F = (kind, bad, temp) => ({ kind, bad: !!bad, temp: temp == null ? 20 : temp });

  const BOSSES = {
    literal: { face: "🧔", name: "猜心思大叔", motto: "机器人那么聪明，肯定懂我的意思。",
      lesson: "机器人不会猜你的意思。没有一条规则管的东西，它就<b>卡住不动</b>。每种情况都要写清楚。" },
    order: { face: "🔀", name: "顺序无所谓先生", motto: "规则都写上了，先写哪条有什么关系？",
      lesson: "机器人<b>从上往下</b>看规则，用<b>第一条</b>对得上的。“坏了就扔”这种更要紧的规则，要放在前面。" },
    default: { face: "🤷", name: "差不多先生", motto: "试做都过了，规则差不多就行了。",
      lesson: "总会来没见过的东西。在最后加一条“<b>如果 任何食材 就……</b>”（也就是“否则”），告诉它不认识的怎么办。" },
    boundary: { face: "📏", name: "大概齐小姐", motto: "大于 70、大于等于 70，差不多嘛。",
      lesson: "<b>正好在边界上</b>的那个数最容易出错。“≥ 70”包括 70，“> 70”不包括——差一个数，正好 70 度的肉就要多煎一回。" },
  };

  const LEVELS = [
    {
      title: "坏了就扔", boss: "literal", attrs: ["bad", "any"], kinds: ["veg"],
      story: "菜市场送来一筐青菜。<b>新鲜的直接上桌做沙拉，坏了的扔掉。</b>",
      truth: (x) => (x.bad ? "trash" : "serve"),
      starter: [{ c: [{ attr: "bad", val: "bad" }], act: "trash" }],
      sample: [F("veg"), F("veg", 1), F("veg")],
      hidden: [F("veg", 1), F("veg"), F("veg"), F("veg", 1), F("veg"), F("veg", 1)],
    },
    {
      title: "顺序很重要", boss: "order", attrs: ["kind", "bad", "any"], kinds: ["meat", "veg"],
      story: "今天有肉有菜。<b>坏了的一律扔掉；新鲜的肉下锅煎；新鲜的青菜直接上桌。</b>",
      truth: (x) => (x.bad ? "trash" : x.kind === "meat" ? "fry" : "serve"),
      starter: [
        { c: [{ attr: "kind", val: "meat" }], act: "fry" },
        { c: [{ attr: "kind", val: "veg" }], act: "serve" },
        { c: [{ attr: "bad", val: "bad" }], act: "trash" },
      ],
      sample: [F("meat"), F("veg"), F("meat", 1)],
      hidden: [F("veg", 1), F("meat"), F("meat", 1), F("veg"), F("meat", 1), F("veg"), F("meat")],
    },
    {
      title: "别忘了“否则”", boss: "default", attrs: ["kind", "bad", "any"], kinds: ["meat", "fish", "veg", "mush"],
      story: "店里只认识<b>肉、鱼、青菜</b>。坏了的扔掉；肉和鱼下锅煎；青菜直接上桌。<b>不认识的东西，一律不能给客人吃。</b>",
      truth: (x) => (x.bad || x.kind === "mush" ? "trash" : x.kind === "veg" ? "serve" : "fry"),
      starter: [
        { c: [{ attr: "bad", val: "bad" }], act: "trash" },
        { c: [{ attr: "kind", val: "meat" }], act: "fry" },
        { c: [{ attr: "kind", val: "veg" }], act: "serve" },
      ],
      sample: [F("meat"), F("veg"), F("veg", 1)],
      hidden: [F("fish"), F("mush"), F("meat", 1), F("veg"), F("fish", 1), F("mush"), F("meat")],
    },
    {
      title: "正好 70 度", boss: "boundary", attrs: ["temp", "any"], kinds: ["meat", "fish"],
      story: "肉和鱼已经煎过一遍，机器人用温度计量中心温度。<b>中心温度达到 70°C（70°C 也算）就熟了，上菜；不到 70°C 继续煎。</b>",
      truth: (x) => (x.temp >= 70 ? "serve" : "fry"),
      starter: [
        { c: [{ attr: "temp", op: ">", val: 70 }], act: "serve" },
        { c: [{ attr: "any" }], act: "fry" },
      ],
      sample: [F("meat", 0, 45), F("fish", 0, 82), F("meat", 0, 60), F("fish", 0, 90)],
      hidden: [F("meat", 0, 70), F("fish", 0, 69), F("meat", 0, 71), F("fish", 0, 70), F("meat", 0, 30), F("fish", 0, 75), F("meat", 0, 70)],
    },
    {
      title: "开张大吉", boss: null, attrs: ["kind", "bad", "temp", "any"], kinds: ["meat", "fish", "veg", "mush"],
      story: "全都来了！<b>坏了的扔掉；不认识的扔掉；青菜直接上桌；肉和鱼中心温度达到 70°C 就上菜，不到就继续煎。</b><br>这回师傅不在，全靠你写的规则。",
      truth: (x) => (x.bad || x.kind === "mush" ? "trash" : x.kind === "veg" ? "serve" : x.temp >= 70 ? "serve" : "fry"),
      starter: [],
      sample: [F("meat", 0, 40), F("veg"), F("fish", 0, 75), F("veg", 1)],
      hidden: [F("veg"), F("mush"), F("meat", 0, 70), F("fish", 0, 55), F("meat", 1, 80), F("veg", 1), F("fish", 0, 70),
        F("meat", 0, 69), F("mush", 1), F("veg"), F("fish", 0, 90)],
    },
  ];
  const MAX_RULES = 6;

  // ---------------- 机器人：从上往下，用第一条对得上的规则 ----------------
  function test(c, x) {
    if (c.attr === "any") return true;
    if (c.attr === "kind") return x.kind === c.val;
    if (c.attr === "bad") return c.val === "bad" ? x.bad : !x.bad;
    if (c.attr === "temp") {
      const v = +c.val;
      switch (c.op) {
        case "<": return x.temp < v;
        case "≤": return x.temp <= v;
        case "=": return x.temp === v;
        case "≥": return x.temp >= v;
        case ">": return x.temp > v;
      }
    }
    return false;
  }
  function robot(rules, x) {
    for (let i = 0; i < rules.length; i++) {
      if (rules[i].c.every((c) => test(c, x))) return { act: rules[i].act, rule: i };
    }
    return { act: null, rule: -1 };
  }
  function explain(x, got, want) {
    const n = KINDS[x.kind].name;
    if (got === null) return "🤖 卡住了：没有一条规则管它";
    if (want === "trash") {
      if (x.bad) return got === "serve" ? "🤢 坏了的" + n + "上了桌，客人吃坏了肚子" : "🤢 坏了的" + n + "煎一煎还是坏的";
      return got === "serve" ? "🤢 不认识的野蘑菇上了桌，太危险了" : "🤢 野蘑菇煎熟了也可能有毒";
    }
    if (want === "fry") return got === "serve" ? "🤢 没熟的" + n + "上了桌" : "💸 好好的" + n + "被扔了";
    if (got === "fry") return x.kind === "veg" ? "🔥 沙拉用的青菜被煎糊了" : "🔥 已经熟了还在煎，" + n + "煎老了，客人等太久";
    return "💸 好好的" + n + "被扔了";
  }

  // ---------------- 存档 ----------------
  const SAVE_KEY = "robot-chef-save-v1";
  const save = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } })();
  save.stars = save.stars || {};
  save.dex = save.dex || {};
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} };

  // ---------------- DOM ----------------
  const $ = (id) => document.getElementById(id);
  const screens = ["screen-start", "screen-game"];
  function show(id) { screens.forEach((s) => $(s).classList.toggle("active", s === id)); window.scrollTo(0, 0); }
  function msg(art, title, body, ok, alt) {
    $("msg-art").textContent = art; $("msg-title").textContent = title; $("msg-body").innerHTML = body;
    $("btn-msg").textContent = ok.label; $("btn-msg").onclick = () => { $("screen-msg").hidden = true; ok.fn && ok.fn(); };
    if (alt) { $("btn-msg2").hidden = false; $("btn-msg2").textContent = alt.label; $("btn-msg2").onclick = () => { $("screen-msg").hidden = true; alt.fn && alt.fn(); }; }
    else $("btn-msg2").hidden = true;
    $("screen-msg").hidden = false;
  }

  function renderLevels() {
    $("levels").innerHTML = LEVELS.map((L, i) => {
      const open = i === 0 || save.stars[i - 1];
      const st = save.stars[i] ? "⭐".repeat(save.stars[i]) : "";
      return `<button class="lvl" data-i="${i}" ${open ? "" : "disabled"}><span class="num">${i + 1}</span>` +
        `<span>${open ? L.title : "🔒 先过上一关"}</span><span class="stars">${st}</span></button>`;
    }).join("");
    $("levels").querySelectorAll(".lvl").forEach((b) => (b.onclick = () => startLevel(+b.dataset.i)));
  }

  // ---------------- 关卡 ----------------
  let L = null, LI = 0, rules = [], tries = 0, running = false;

  function startLevel(i) {
    LI = i; L = LEVELS[i];
    rules = JSON.parse(JSON.stringify(L.starter)).map(normRule);
    tries = 0;
    $("hud-lvl").textContent = i + 1;
    $("hud-title").textContent = L.title;
    let story = L.story;
    if (L.boss) { const b = BOSSES[L.boss]; story += `<br><br>${b.face} <b>${b.name}</b>：“${b.motto}”`; }
    $("story").innerHTML = story;
    $("robot-say").textContent = rules.length ? "师傅，这几条规则是我自己抄的，您看看对不对？" : "师傅，规则卡是空的，您教教我？";
    $("report").hidden = true;
    renderBelt(L.sample, "试做的食材");
    renderRules();
    show("screen-game");
  }

  function normRule(r) {
    r.c = r.c.map(normCond);
    return r;
  }
  function normCond(c) {
    const out = { attr: c.attr };
    if (c.attr === "kind") out.val = c.val || L.kinds[0];
    if (c.attr === "bad") out.val = c.val || "bad";
    if (c.attr === "temp") { out.op = c.op || "≥"; out.val = c.val == null ? 70 : c.val; }
    return out;
  }

  const showTemp = () => L.attrs.includes("temp");
  function foodHTML(x, res, cls) {
    const k = KINDS[x.kind];
    return `<div class="food ${cls || ""}"><div class="em">${k.em}</div><div>${k.name}</div>` +
      (x.bad ? `<div class="bad">🦠坏了</div>` : `<div class="act">新鲜</div>`) +
      (showTemp() ? `<div class="act">🌡️${x.temp}°C</div>` : "") +
      (res ? `<div class="act">${res.act ? ACTS[res.act].em + ACTS[res.act].name : "🤖卡住"}</div><div class="res">${res.ok ? "✅" : "❌"}</div>` : "") +
      `</div>`;
  }
  function renderBelt(items, label) {
    $("belt").innerHTML = items.map((x) => foodHTML(x)).join("");
    $("belt").setAttribute("aria-label", label);
  }

  // ---------------- 规则编辑器 ----------------
  const ATTR_LABEL = { kind: "种类", bad: "新鲜度", temp: "中心温度", any: "任何食材" };
  function condHTML(ri, ci, c) {
    const attrSel = `<select data-r="${ri}" data-c="${ci}" data-f="attr">` +
      L.attrs.map((a) => `<option value="${a}" ${a === c.attr ? "selected" : ""}>${ATTR_LABEL[a]}</option>`).join("") + `</select>`;
    let rest = "";
    if (c.attr === "kind") {
      rest = `是 <select data-r="${ri}" data-c="${ci}" data-f="val">` +
        L.kinds.map((k) => `<option value="${k}" ${k === c.val ? "selected" : ""}>${KINDS[k].em}${KINDS[k].name}</option>`).join("") + `</select>`;
    } else if (c.attr === "bad") {
      rest = `是 <select data-r="${ri}" data-c="${ci}" data-f="val">` +
        `<option value="bad" ${c.val === "bad" ? "selected" : ""}>🦠坏了</option><option value="fresh" ${c.val === "fresh" ? "selected" : ""}>新鲜</option></select>`;
    } else if (c.attr === "temp") {
      rest = `<select data-r="${ri}" data-c="${ci}" data-f="op">` + OPS.map((o) => `<option ${o === c.op ? "selected" : ""}>${o}</option>`).join("") +
        `</select><input type="number" inputmode="numeric" data-r="${ri}" data-c="${ci}" data-f="val" value="${c.val}"> °C`;
    }
    return `${attrSel} ${rest}`;
  }
  function renderRules() {
    const box = $("rules");
    box.innerHTML = rules.map((r, ri) => {
      let conds = r.c.map((c, ci) => (ci ? `<span class="kw">且</span> ` : "") + condHTML(ri, ci, c) +
        (ci ? ` <button class="add-and" data-r="${ri}" data-del="${ci}">✕</button>` : "")).join(" ");
      const canAnd = r.c.length < 2 && r.c[0].attr !== "any";
      return `<div class="rule"><div class="rule-head"><span class="idx">第 ${ri + 1} 条</span><span class="sp"></span>` +
        `<button data-up="${ri}" aria-label="上移" ${ri ? "" : "disabled"}>↑</button>` +
        `<button data-down="${ri}" aria-label="下移" ${ri < rules.length - 1 ? "" : "disabled"}>↓</button>` +
        `<button data-rm="${ri}" aria-label="删除">✕</button></div>` +
        `<div class="cond"><span class="kw">如果</span> ${conds} ${canAnd ? `<button class="add-and" data-and="${ri}">＋且</button>` : ""}</div>` +
        `<div class="cond act"><span class="kw then">就</span> <select data-r="${ri}" data-f="act">` +
        Object.keys(ACTS).map((a) => `<option value="${a}" ${a === r.act ? "selected" : ""}>${ACTS[a].em}${ACTS[a].name}</option>`).join("") +
        `</select></div></div>`;
    }).join("") || `<div class="story">还没有规则。点下面“添加一条规则”。</div>`;

    box.querySelectorAll("select, input").forEach((el) => {
      el.onchange = () => {
        const r = rules[+el.dataset.r], f = el.dataset.f;
        if (f === "act") r.act = el.value;
        else {
          const ci = +el.dataset.c;
          if (f === "attr") r.c[ci] = normCond({ attr: el.value });
          else r.c[ci][f] = f === "val" && r.c[ci].attr === "temp" ? Math.round(+el.value || 0) : el.value;
          if (r.c[0].attr === "any") r.c = [r.c[0]];
        }
        renderRules();
      };
    });
    box.querySelectorAll("[data-up]").forEach((b) => (b.onclick = () => { const i = +b.dataset.up; [rules[i - 1], rules[i]] = [rules[i], rules[i - 1]]; renderRules(); }));
    box.querySelectorAll("[data-down]").forEach((b) => (b.onclick = () => { const i = +b.dataset.down; [rules[i + 1], rules[i]] = [rules[i], rules[i + 1]]; renderRules(); }));
    box.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { rules.splice(+b.dataset.rm, 1); renderRules(); }));
    box.querySelectorAll("[data-and]").forEach((b) => (b.onclick = () => { const r = rules[+b.dataset.and]; r.c.push(normCond({ attr: L.attrs.find((a) => a !== "any" && a !== r.c[0].attr) || L.attrs[0] })); renderRules(); }));
    box.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => { rules[+b.dataset.r].c.splice(+b.dataset.del, 1); renderRules(); }));
    $("btn-add").disabled = rules.length >= MAX_RULES;
  }

  function addRule() {
    if (rules.length >= MAX_RULES) return;
    rules.push({ c: [normCond({ attr: L.attrs[0] })], act: "serve" });
    renderRules();
  }

  // ---------------- 运行 ----------------
  function run(items, real) {
    if (running) return;
    running = true;
    $("btn-try").disabled = $("btn-open").disabled = true;
    $("report").hidden = true;
    const results = items.map((x) => {
      const r = robot(rules, x), want = L.truth(x);
      return { x, act: r.act, rule: r.rule, want, ok: r.act === want };
    });
    const belt = $("belt");
    belt.innerHTML = items.map((x) => foodHTML(x)).join("");
    const bot = $("robot");
    let k = 0;
    $("robot-say").textContent = real ? "开张啦！客人来了！" : "试做开始！";
    const step = () => {
      if (k > 0) {
        const r = results[k - 1];
        const el = belt.children[k - 1];
        el.outerHTML = foodHTML(r.x, r, r.ok ? "right" : "wrong");
      }
      if (k >= results.length) { running = false; $("btn-try").disabled = $("btn-open").disabled = false; return finish(results, real); }
      const el = belt.children[k];
      el.classList.add("now");
      el.scrollIntoView({ block: "nearest", inline: "center" });
      bot.classList.remove("work"); void bot.offsetWidth; bot.classList.add("work");
      const r = results[k];
      $("robot-say").textContent = r.rule >= 0 ? `第 ${r.rule + 1} 条规则对得上 → ${ACTS[r.act].name}` : "没有规则管这个……我不知道怎么办！";
      k++;
      setTimeout(step, 380);
    };
    step();
  }

  function finish(results, real) {
    const bad = results.filter((r) => !r.ok);
    const rep = $("report");
    rep.innerHTML = `<b>${real ? "开张结果" : "试做结果"}：${results.length - bad.length} / ${results.length} 份做对了</b>` +
      bad.map((r) => `<div class="bad-line">${KINDS[r.x.kind].em}${KINDS[r.x.kind].name}${r.x.bad ? "（坏了）" : ""}${showTemp() ? " " + r.x.temp + "°C" : ""}：${explain(r.x, r.act, r.want)}` +
        (r.rule >= 0 ? `（用的是第 ${r.rule + 1} 条）` : "") + `</div>`).join("");
    rep.hidden = false;
    rep.scrollIntoView({ block: "nearest" });
    if (!real) {
      $("robot-say").textContent = bad.length ? "师傅，我好像做错了……" : "试做全对！要不要开张？开张会来新的食材哦。";
      return;
    }
    tries++;
    if (!bad.length) {
      const stars = tries === 1 ? 3 : tries === 2 ? 2 : 1;
      save.stars[LI] = Math.max(save.stars[LI] || 0, stars);
      if (L.boss) save.dex[L.boss] = true;
      if (LI === LEVELS.length - 1) save.dex.master = true;
      persist();
      $("robot-say").textContent = "师傅，全做对了！";
      const b = L.boss ? BOSSES[L.boss] : null;
      const body = (b ? `<div>识破 ${b.face} <b>${b.name}</b>！</div><div class="small">${b.lesson}</div>` : "") +
        `<div>${"⭐".repeat(stars)}${tries === 1 ? "　一次开张就全对！" : ""}</div>` +
        (LI === LEVELS.length - 1 ? `<div class="small">机器人出师了。你写的规则，它在没见过的食材上也全做对——这说明你把道理讲清楚了，不是碰巧。</div>` : "");
      const next = LI + 1 < LEVELS.length;
      msg(LI === LEVELS.length - 1 ? "🎓" : "🎉", LI === LEVELS.length - 1 ? "徒弟出师了！" : "开张成功！", body,
        next ? { label: "下一关", fn: () => startLevel(LI + 1) } : { label: "回到首页", fn: home },
        next ? { label: "回到首页", fn: home } : null);
    } else {
      $("robot-say").textContent = "师傅，客人不高兴了……";
      // 指出是哪种误区惹的祸
      let who = L.boss;
      if (!who) {
        if (bad.some((r) => r.act === null)) who = "default";
        else if (bad.some((r) => !r.x.bad && (r.x.kind === "meat" || r.x.kind === "fish") && Math.abs(r.x.temp - 70) <= 1)) who = "boundary";
        else who = "order";
      }
      const b = who ? BOSSES[who] : null;
      msg("😣", "开张出事了", `<div>${bad.length} 份没做对，看看下面的记录。</div>` +
        (b ? `<div class="lesson">${b.face} <b>${b.name}</b>说过：“${b.motto}”<br>${b.lesson}</div>` : ""), { label: "改规则", fn: null });
    }
  }

  function home() { renderLevels(); show("screen-start"); }

  function openDex() {
    const list = Object.entries(BOSSES).map(([k, b]) => {
      const got = !!save.dex[k];
      return `<div class="dex-item ${got ? "" : "locked"}"><div class="face">${b.face}</div><div><b>${got ? b.name : "？？？"}</b>` +
        `<p>${got ? "“" + b.motto + "”" : "过关后收录"}</p>${got ? `<p>${b.lesson}</p>` : ""}</div></div>`;
    });
    const m = !!save.dex.master;
    list.push(`<div class="dex-item ${m ? "" : "locked"}"><div class="face">🎓</div><div><b>${m ? "出师的徒弟" : "？？？"}</b>` +
      `<p>${m ? "你能把规则讲到连机器人都不会做错。会写规则的人，才是真的懂了。" : "通过最后一关后收录"}</p></div></div>`);
    $("dex-list").innerHTML = list.join("");
    $("screen-dex").hidden = false;
  }

  // ---------------- 事件 ----------------
  $("btn-add").onclick = addRule;
  $("btn-try").onclick = () => { renderBelt(L.sample); run(L.sample, false); };
  $("btn-open").onclick = () => run(L.hidden, true);
  $("btn-back").onclick = home;
  $("btn-dex-start").onclick = openDex;
  $("btn-dex-close").onclick = () => { $("screen-dex").hidden = true; };
  renderLevels();

  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});

  window.__robot = { LEVELS, robot, get rules() { return rules; }, set rules(r) { rules = r; renderRules(); } };
})();
