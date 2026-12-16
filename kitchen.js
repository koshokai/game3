/* 机器人学徒 · 厨房场景
   黄昏的酒楼后厨：砖灶、铁锅、传菜窗、泔水桶；木头和黄铜做的机关人照着规则卷轴干活。 */
(() => {
  "use strict";
  const { Fig, setEnv, util } = window.Ink;
  const { clamp, lerp, ease, easeIO, mix, rgb, mulberry, noise } = util;
  const TAU = Math.PI * 2;
  const W = 400, H = 320, TOP = 250;
  let cv, ctx, k = 1, T = 0, last = 0, grain = null, speed = 1;

  setEnv({ ink: "#1c1a1f", fog: "#4a3b34", rim: "#ffb36c", rimA: 0.95, lx: 0.9, ly: -0.35, shadowA: 0, wet: 0 });

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms / speed));
  const anims = [];
  function tween(obj, key, to, ms, e = easeIO) {
    return new Promise((res) => anims.push({ obj, key, from: obj[key], to, t: 0, ms: ms / speed, e, res }));
  }
  function stepAnims(dt) {
    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i]; a.t += dt * 1000;
      const u = clamp(a.t / a.ms, 0, 1); a.obj[a.key] = lerp(a.from, a.to, a.e(u));
      if (u >= 1) { anims.splice(i, 1); a.res(); }
    }
  }

  // ---------- 机关人 ----------
  const bot = { x: 200, bob: 0, ax: 0, ay: 0, armW: 0, grip: 1, eye: "idle", shake: 0, gear: 0, tilt: 0, held: null, slip: null, blink: 0 };
  const shoulder = () => [bot.x + 21 + bot.shake, TOP - 84 + bot.bob];
  function armIK(sx, sy, tx, ty) {
    const l1 = 38, l2 = 36;
    let dx = tx - sx, dy = ty - sy; let d = Math.hypot(dx, dy) || 1; const m = l1 + l2 - 0.5;
    if (d > m) { dx *= m / d; dy *= m / d; d = m; }
    const th = Math.atan2(dy, dx), a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const an = th + (dx >= 0 ? -1 : 1) * a;           // 肘部朝上外
    return { ex: sx + Math.cos(an) * l1, ey: sy + Math.sin(an) * l1, hx: sx + dx, hy: sy + dy };
  }
  function clawPos() {
    const [sx, sy] = shoulder();
    const rest = [sx + 10, sy + 62 + Math.sin(T * 1.6) * 1.5];
    const tx = lerp(rest[0], bot.ax, bot.armW), ty = lerp(rest[1], bot.ay, bot.armW);
    return armIK(sx, sy, tx, ty);
  }
  function drawBot(g) {
    const x = bot.x + bot.shake, b = TOP + bot.bob;
    const fire = 0.75 + 0.25 * noise(T * 6);
    g.save(); g.translate(x, b); g.rotate(bot.tilt);
    // 背后汽笛冒汽
    g.fillStyle = "#6b5a3e"; g.fillRect(-26, -104, 6, 14);
    // 躯干
    let gr = g.createLinearGradient(-26, 0, 26, 0);
    gr.addColorStop(0, "#4a2e1d"); gr.addColorStop(0.55, "#8a5a38"); gr.addColorStop(1, `rgb(${190 * fire | 0},${120 * fire | 0},${70 * fire | 0})`);
    g.fillStyle = gr; roundRect(g, -25, -94, 50, 96, 10); g.fill();
    g.strokeStyle = "rgba(40,22,12,0.35)"; g.lineWidth = 1;
    for (let i = -16; i <= 16; i += 8) { g.beginPath(); g.moveTo(i, -90); g.quadraticCurveTo(i + 3, -45, i - 1, 0); g.stroke(); }
    // 铜箍
    [-76, -24].forEach((y) => { const bg = g.createLinearGradient(-26, 0, 26, 0); bg.addColorStop(0, "#7a5a1e"); bg.addColorStop(0.6, "#d9b45a"); bg.addColorStop(1, "#ffe3a0");
      g.fillStyle = bg; g.fillRect(-26, y, 52, 6); g.fillStyle = "#4a3410"; for (let i = -20; i <= 20; i += 10) { g.beginPath(); g.arc(i, y + 3, 1.1, 0, TAU); g.fill(); } });
    // 胸口齿轮
    g.save(); g.translate(0, -50); g.rotate(bot.gear);
    g.fillStyle = "#c9a646";
    g.beginPath(); for (let i = 0; i < 20; i++) { const an = (i / 20) * TAU, r = i % 2 ? 9 : 12; g.lineTo(Math.cos(an) * r, Math.sin(an) * r); } g.closePath(); g.fill();
    g.fillStyle = "#5a4012"; g.beginPath(); g.arc(0, 0, 4, 0, TAU); g.fill();
    g.strokeStyle = "#5a4012"; g.lineWidth = 1.4; for (let i = 0; i < 3; i++) { const an = (i / 3) * TAU; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(an) * 8, Math.sin(an) * 8); g.stroke(); }
    g.restore();
    // 脖子
    g.fillStyle = "#b8913a"; g.fillRect(-5, -104, 10, 11);
    // 头
    gr = g.createLinearGradient(-20, 0, 20, 0); gr.addColorStop(0, "#55351f"); gr.addColorStop(1, `rgb(${180 * fire | 0},${116 * fire | 0},${70 * fire | 0})`);
    g.fillStyle = gr; roundRect(g, -19, -133, 38, 31, 6); g.fill();
    g.strokeStyle = "#d9b45a"; g.lineWidth = 2; roundRect(g, -19, -133, 38, 31, 6); g.stroke();
    // 眼
    const eyeCol = bot.eye === "ok" ? [140, 230, 170] : bot.eye === "err" ? [255, 90, 70] : bot.eye === "think" ? [120, 200, 255] : [255, 196, 90];
    const blink = bot.blink > 0 ? 0.15 : 1;
    const eg = g.createRadialGradient(5, -119, 0, 5, -119, 15);
    eg.addColorStop(0, rgb(eyeCol, 0.75)); eg.addColorStop(1, rgb(eyeCol, 0));
    g.fillStyle = eg; g.beginPath(); g.arc(5, -119, 15, 0, TAU); g.fill();
    g.fillStyle = "#1a1210"; g.beginPath(); g.arc(5, -119, 7, 0, TAU); g.fill();
    g.fillStyle = rgb(eyeCol); g.beginPath(); g.ellipse(5, -119, 4.6, 4.6 * blink, 0, 0, TAU); g.fill();
    g.fillStyle = "rgba(255,255,255,0.8)"; g.beginPath(); g.arc(3.5, -120.5, 1.2, 0, TAU); g.fill();
    // 嘴（格栅）
    g.strokeStyle = "rgba(30,18,10,0.7)"; g.lineWidth = 1; for (let i = -12; i <= -2; i += 3) { g.beginPath(); g.moveTo(i, -112); g.lineTo(i, -106); g.stroke(); }
    // 顶上铜钮 + 红缨
    g.fillStyle = "#d9b45a"; g.beginPath(); g.arc(0, -135, 3.4, 0, TAU); g.fill();
    g.strokeStyle = "#b83a2e"; g.lineWidth = 1.2;
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(0, -136); g.quadraticCurveTo(i * 2 - 3, -141, i * 2.5 - 6 + Math.sin(T * 3 + i) * 1.5, -136 + Math.abs(i)); g.stroke(); }
    // 另一只手：拿着规则卷轴
    g.strokeStyle = "#b8913a"; g.lineWidth = 6; g.lineCap = "round";
    g.beginPath(); g.moveTo(-22, -82); g.lineTo(-40, -62); g.lineTo(-46, -44); g.stroke();
    g.save(); g.translate(-62, -48); g.rotate(-0.12);
    const glow = bot.eye === "think" ? 0.6 + 0.4 * Math.sin(T * 12) : 0;
    g.fillStyle = `rgb(${236 + glow * 19},${226 + glow * 20},${200 + glow * 40})`; g.fillRect(-2, -16, 24, 30);
    g.fillStyle = "#6b4a2a"; g.fillRect(-4, -18, 28, 4); g.fillRect(-4, 12, 28, 4);
    g.fillStyle = "rgba(60,50,40,0.55)"; for (let i = 0; i < 5; i++) g.fillRect(2, -10 + i * 5, 14 - (i % 2) * 5, 1.4);
    if (glow) { g.fillStyle = `rgba(150,210,255,${0.35 * glow})`; g.fillRect(-4, -18, 28, 34); }
    g.restore();
    g.restore();
    // 机械臂（世界坐标）
    const [sx, sy] = shoulder(), A = clawPos();
    g.lineCap = "round";
    g.strokeStyle = "#7a5a1e"; g.lineWidth = 8; g.beginPath(); g.moveTo(sx, sy); g.lineTo(A.ex, A.ey); g.lineTo(A.hx, A.hy); g.stroke();
    g.strokeStyle = "#d9b45a"; g.lineWidth = 4.5; g.beginPath(); g.moveTo(sx, sy); g.lineTo(A.ex, A.ey); g.lineTo(A.hx, A.hy); g.stroke();
    [[sx, sy], [A.ex, A.ey]].forEach(([px, py]) => { g.fillStyle = "#5a4012"; g.beginPath(); g.arc(px, py, 4.5, 0, TAU); g.fill(); g.fillStyle = "#e8c66a"; g.beginPath(); g.arc(px - 1, py - 1, 2, 0, TAU); g.fill(); });
    // 夹子
    const an = Math.atan2(A.hy - A.ey, A.hx - A.ex), op = 0.25 + bot.grip * 0.45;
    g.save(); g.translate(A.hx, A.hy); g.rotate(an);
    g.strokeStyle = "#8a6a22"; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(op) * 11, Math.sin(op) * 11); g.lineTo(Math.cos(op) * 11 + 5, Math.sin(op) * 4); g.stroke();
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(-op) * 11, Math.sin(-op) * 11); g.lineTo(Math.cos(-op) * 11 + 5, Math.sin(-op) * 4); g.stroke();
    g.restore();
    if (bot.held) { const it = bot.held; it.x = A.hx + Math.cos(an) * 10; it.y = A.hy + Math.sin(an) * 10 + 10; }
    // 头顶规则签
    if (bot.slip) {
      const s = bot.slip; s.t += 1 / 60;
      const a = clamp(s.t * 4, 0, 1), yy = b - 150 - ease(clamp(s.t * 3, 0, 1)) * 8;
      g.save(); g.globalAlpha = a; g.translate(x + 2, yy); g.rotate(-0.06);
      g.fillStyle = s.none ? "#5e2a2a" : "#f3ead6"; g.fillRect(-24, -12, 48, 22);
      g.strokeStyle = s.none ? "#ff8a70" : "#b83a2e"; g.lineWidth = 1.2; g.strokeRect(-22, -10, 44, 18);
      g.fillStyle = s.none ? "#ffd2c4" : "#2b2a33"; g.font = '700 12px "Songti SC","STSong","Noto Serif CJK SC",serif'; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(s.text, 0, 0.5); g.restore();
    }
  }
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  // ---------- 食材 ----------
  let showTemp = false;
  let items = [];
  function drawItem(g, it) {
    if (it.a <= 0.01) return;
    g.save(); g.globalAlpha = it.a; g.translate(it.x, it.y); g.rotate(it.rot || 0); g.scale(it.sc || 1, it.sc || 1);
    if (it.plate) { g.fillStyle = "#f1ede4"; g.beginPath(); g.ellipse(0, 1, 19, 4.5, 0, 0, TAU); g.fill(); g.strokeStyle = "rgba(60,80,120,0.5)"; g.lineWidth = 0.8; g.beginPath(); g.ellipse(0, 1, 15, 3.2, 0, 0, TAU); g.stroke(); }
    const burnt = it.burnt || 0;
    const tint = (c) => mix(mix(c, [96, 104, 70], it.bad ? 0.5 : 0), [30, 24, 20], burnt);
    switch (it.kind) {
      case "meat": {
        const gr = g.createLinearGradient(0, -14, 0, 0); gr.addColorStop(0, rgb(tint([214, 96, 96]))); gr.addColorStop(1, rgb(tint([150, 52, 56])));
        g.fillStyle = gr; g.beginPath(); g.moveTo(-15, -2); g.quadraticCurveTo(-17, -12, -6, -14); g.quadraticCurveTo(8, -16, 15, -9); g.quadraticCurveTo(17, -1, 8, 0); g.closePath(); g.fill();
        g.strokeStyle = rgb(tint([250, 232, 220]), 0.9); g.lineWidth = 1.6; g.beginPath(); g.moveTo(-11, -6); g.quadraticCurveTo(-2, -11, 10, -7); g.stroke();
        break;
      }
      case "fish": {
        const gr = g.createLinearGradient(0, -12, 0, 0); gr.addColorStop(0, rgb(tint([150, 170, 190]))); gr.addColorStop(1, rgb(tint([70, 90, 110])));
        g.fillStyle = gr; g.beginPath(); g.ellipse(-2, -6, 14, 5.6, 0, 0, TAU); g.fill();
        g.beginPath(); g.moveTo(10, -6); g.lineTo(19, -12); g.lineTo(18, 0); g.closePath(); g.fill();
        g.fillStyle = "#11161c"; g.beginPath(); g.arc(-11, -7, 1.3, 0, TAU); g.fill();
        g.strokeStyle = rgb(tint([210, 225, 240]), 0.6); g.lineWidth = 0.7; for (let i = -6; i < 6; i += 3) { g.beginPath(); g.arc(i, -6, 3, -0.8, 0.8); g.stroke(); }
        break;
      }
      case "veg": {
        g.fillStyle = rgb(tint([236, 240, 220])); g.beginPath(); g.ellipse(0, -4, 6, 4.5, 0, 0, TAU); g.fill();
        [[-7, -12, -0.5], [7, -12, 0.5], [0, -16, 0]].forEach(([lx, ly, r]) => {
          const gr = g.createLinearGradient(lx, ly - 8, lx, ly + 8); gr.addColorStop(0, rgb(tint([110, 170, 80]))); gr.addColorStop(1, rgb(tint([50, 110, 50])));
          g.fillStyle = gr; g.beginPath(); g.ellipse(lx, ly, 6, 9, r, 0, TAU); g.fill();
          g.strokeStyle = rgb(tint([200, 230, 170]), 0.7); g.lineWidth = 0.7; g.beginPath(); g.moveTo(lx * 0.4, -5); g.lineTo(lx, ly - 4); g.stroke();
        });
        break;
      }
      case "mush": {
        g.fillStyle = rgb(tint([236, 226, 206])); g.fillRect(-3, -9, 6, 9);
        const gr = g.createRadialGradient(-3, -15, 1, 0, -11, 14); gr.addColorStop(0, rgb(tint([226, 92, 60]))); gr.addColorStop(1, rgb(tint([150, 40, 30])));
        g.fillStyle = gr; g.beginPath(); g.ellipse(0, -10, 12, 8, 0, Math.PI, TAU); g.fill();
        g.fillStyle = rgb(tint([250, 244, 230])); [[-6, -13], [2, -15], [6, -11], [-1, -11]].forEach(([px, py]) => { g.beginPath(); g.arc(px, py, 1.4, 0, TAU); g.fill(); });
        break;
      }
    }
    if (it.bad && !burnt) {
      g.strokeStyle = "rgba(120,150,60,0.55)"; g.lineWidth = 1;
      for (let i = -1; i <= 1; i++) { g.beginPath(); const bx = i * 6; g.moveTo(bx, -20); for (let j = 1; j <= 4; j++) g.lineTo(bx + Math.sin(T * 4 + j + i) * 1.8, -20 - j * 3); g.stroke(); }
      for (let i = 0; i < 3; i++) { const an = T * (3 + i) + i * 2, fx = Math.cos(an) * 12, fy = -22 + Math.sin(an * 1.3) * 6; g.fillStyle = "#1a1a1a"; g.beginPath(); g.arc(fx, fy, 1.2, 0, TAU); g.fill();
        g.fillStyle = "rgba(220,230,240,0.7)"; g.beginPath(); g.ellipse(fx - 1, fy - 1.5, 1.4, 0.8, Math.sin(T * 40) * 0.6, 0, TAU); g.fill(); }
    }
    if (showTemp && (it.kind === "meat" || it.kind === "fish") && it.tag !== false) {
      g.translate(0, -34);
      g.fillStyle = "#f3ead6"; g.fillRect(-15, -8, 30, 15); g.strokeStyle = "rgba(43,42,51,0.5)"; g.lineWidth = 0.8; g.strokeRect(-15, -8, 30, 15);
      g.fillStyle = it.temp >= 70 ? "#b83a2e" : "#34506b"; g.fillRect(-12, -5, 3, 9);
      g.fillStyle = "#2b2a33"; g.font = '700 10px "Songti SC","STSong","Noto Serif CJK SC",serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(it.temp + "°", 3, 0.5);
      g.strokeStyle = "rgba(43,42,51,0.4)"; g.beginPath(); g.moveTo(0, 7); g.lineTo(0, 16); g.stroke();
    }
    g.restore();
  }

  // ---------- 粒子 ----------
  const parts = [];
  function puff(x, y, n, col, opts = {}) {
    for (let i = 0; i < n; i++) parts.push({ x: x + (Math.random() - 0.5) * (opts.spread || 14), y, vx: (Math.random() - 0.5) * (opts.vx || 14), vy: -(opts.vy || 22) - Math.random() * 14,
      r: (opts.r || 5) + Math.random() * 4, t: 0, life: (opts.life || 1.4) + Math.random() * 0.6, col, a: opts.a || 0.35, add: opts.add });
  }
  function drawParts(g, dt, add) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; if (!!p.add !== add) continue;
      p.t += dt; if (p.t > p.life) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.98;
      const u = p.t / p.life, r = p.r * (1 + u * 1.8), a = p.a * Math.sin(Math.PI * u);
      const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      gr.addColorStop(0, rgb(p.col, a)); gr.addColorStop(1, rgb(p.col, 0));
      g.fillStyle = gr; g.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    }
  }
  const seals = [];
  function seal(x, y, ch, col) { seals.push({ x, y, ch, col, t: 0 }); }
  function drawSeals(g, dt) {
    for (let i = seals.length - 1; i >= 0; i--) {
      const s = seals[i]; s.t += dt; if (s.t > 1.3) { seals.splice(i, 1); continue; }
      const sc = 1 + 1.3 * (1 - ease(Math.min(1, s.t * 3))), a = s.t < 1 ? 1 : (1.3 - s.t) / 0.3;
      g.save(); g.translate(s.x, s.y - s.t * 6); g.scale(sc, sc); g.rotate(-0.1); g.globalAlpha = a;
      g.fillStyle = s.col; g.fillRect(-12, -12, 24, 24);
      g.strokeStyle = "rgba(250,244,230,0.55)"; g.lineWidth = 1.2; g.strokeRect(-9.5, -9.5, 19, 19);
      g.fillStyle = "#faf4e6"; g.font = '700 14px "Songti SC","STSong","Noto Serif CJK SC",serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(s.ch, 0, 1);
      g.restore();
    }
  }

  // ---------- 场景 ----------
  let fireBoost = 0, wokShake = 0;
  const customers = [];
  let boss = null;
  function drawRoom(g) {
    // 墙
    let gr = g.createLinearGradient(0, 0, 0, TOP);
    gr.addColorStop(0, "#2d2420"); gr.addColorStop(1, "#5a463b");
    g.fillStyle = gr; g.fillRect(0, 0, W, TOP);
    // 墙上暖光
    const fire = 0.8 + 0.2 * noise(T * 5) + fireBoost * 0.6;
    gr = g.createRadialGradient(330, 200, 10, 330, 200, 260);
    gr.addColorStop(0, `rgba(255,150,70,${0.42 * fire})`); gr.addColorStop(1, "rgba(255,120,50,0)");
    g.fillStyle = gr; g.fillRect(0, 0, W, TOP);
    gr = g.createRadialGradient(205, 40, 5, 205, 40, 150);
    gr.addColorStop(0, "rgba(255,214,150,0.35)"); gr.addColorStop(1, "rgba(255,214,150,0)");
    g.fillStyle = gr; g.fillRect(0, 0, W, TOP);
    // 梁柱
    g.fillStyle = "#1e1512"; g.fillRect(0, 24, W, 9); g.fillRect(128, 0, 8, TOP); g.fillRect(272, 0, 8, 150);
    g.fillStyle = "rgba(255,200,140,0.12)"; g.fillRect(0, 24, W, 1.5);
    // 挂勺
    g.strokeStyle = "#1a1210"; g.lineWidth = 2; g.beginPath(); g.moveTo(150, 52); g.lineTo(258, 52); g.stroke();
    [[160, 30, "ladle"], [182, 38, "spat"], [204, 26, "ladle"], [228, 34, "cleaver"], [248, 28, "spat"]].forEach(([x, len, kind], i) => {
      const sw = Math.sin(T * 1.2 + i) * 0.04;
      g.save(); g.translate(x, 52); g.rotate(sw);
      g.fillStyle = "#1a1210"; g.fillRect(-1, 0, 2, len);
      if (kind === "ladle") { g.beginPath(); g.ellipse(0, len + 4, 6, 5, 0, 0, TAU); g.fill(); }
      else if (kind === "spat") { g.fillRect(-5, len, 10, 9); }
      else { g.fillRect(-7, len - 2, 14, 12); g.fillStyle = "rgba(220,220,230,0.35)"; g.fillRect(-7, len + 7, 14, 2); }
      g.restore();
    });
    // 架子坛子
    g.fillStyle = "#1e1512"; g.fillRect(150, 112, 108, 4);
    [[160, 12, "#7a4a2a"], [182, 9, "#3c4a56"], [204, 13, "#6a3a24"], [228, 10, "#4f5a3e"], [246, 8, "#7a4a2a"]].forEach(([x, r, c]) => {
      g.fillStyle = c; g.beginPath(); g.ellipse(x, 112 - r, r * 0.8, r, 0, 0, TAU); g.fill(); g.fillStyle = "#b83a2e"; g.fillRect(x - r * 0.45, 112 - r * 2 - 2, r * 0.9, 4);
    });
    // 传菜窗
    drawHatch(g);
    // 灶台
    drawStove(g);
  }
  function drawHatch(g) {
    const x0 = 14, y0 = 92, w = 104, h = 104;
    g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
    const sky = g.createLinearGradient(0, y0, 0, y0 + h);
    sky.addColorStop(0, "#3b4566"); sky.addColorStop(0.6, "#d98d5c"); sky.addColorStop(1, "#7a5a52");
    g.fillStyle = sky; g.fillRect(x0, y0, w, h);
    g.fillStyle = "rgba(40,36,48,0.7)";
    [[x0 - 6, 160, 40, 20], [x0 + 38, 150, 46, 30], [x0 + 84, 164, 40, 18]].forEach(([x, y, ww, hh]) => {
      g.fillRect(x, y, ww, hh); g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + ww + 4, y); g.lineTo(x + ww - 6, y - 7); g.lineTo(x + 6, y - 7); g.fill();
    });
    // 灯笼
    g.fillStyle = "rgba(255,150,90,0.9)"; g.beginPath(); g.ellipse(x0 + 86, y0 + 26, 5, 6.5, 0, 0, TAU); g.fill();
    const lg = g.createRadialGradient(x0 + 86, y0 + 26, 0, x0 + 86, y0 + 26, 22); lg.addColorStop(0, "rgba(255,160,90,0.45)"); lg.addColorStop(1, "rgba(255,160,90,0)");
    g.fillStyle = lg; g.fillRect(x0 + 60, y0, 52, 52);
    customers.forEach((f) => { f.update(1 / 60); f.draw(g, k); });
    g.restore();
    // 窗框 + 窗台
    g.strokeStyle = "#1e1512"; g.lineWidth = 6; g.strokeRect(x0, y0, w, h);
    g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y0 + 30); g.lineTo(x0 + w, y0 + 30); g.stroke();
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(x0 + (w / 4) * i, y0); g.lineTo(x0 + (w / 4) * i, y0 + 30); g.stroke(); }
    g.fillStyle = "#6b4a30"; g.fillRect(x0 - 8, y0 + h, w + 16, 7);
    g.fillStyle = "rgba(255,210,150,0.25)"; g.fillRect(x0 - 8, y0 + h, w + 16, 1.5);
    g.fillStyle = "#2b2a33"; g.fillRect(x0 + 24, y0 - 20, 56, 16);
    g.fillStyle = "#e8c66a"; g.font = '700 10px "Songti SC","STSong","Noto Serif CJK SC",serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("传 菜", x0 + 52, y0 - 11.5);
  }
  function drawStove(g) {
    const fire = 0.8 + 0.2 * noise(T * 7) + fireBoost;
    // 烟囱
    g.fillStyle = "#2a201c"; g.fillRect(352, 0, 22, 150);
    // 砖灶
    g.fillStyle = "#6b4234"; g.fillRect(286, 176, 114, 80);
    g.strokeStyle = "rgba(30,16,12,0.5)"; g.lineWidth = 1;
    for (let r = 0; r < 6; r++) { const y = 182 + r * 12; g.beginPath(); g.moveTo(286, y); g.lineTo(400, y); g.stroke();
      for (let c = 0; c < 6; c++) { const x = 286 + c * 22 + (r % 2) * 11; g.beginPath(); g.moveTo(x, y - 12); g.lineTo(x, y); g.stroke(); } }
    g.fillStyle = "#3a2620"; g.fillRect(282, 170, 118, 9);
    // 灶口火光
    const mx = 312, my = 232;
    g.fillStyle = "#140c0a"; g.beginPath(); g.moveTo(mx - 16, my + 18); g.lineTo(mx - 16, my); g.arc(mx, my, 16, Math.PI, TAU); g.lineTo(mx + 16, my + 18); g.closePath(); g.fill();
    g.save(); g.globalCompositeOperation = "lighter";
    for (let i = 0; i < 6; i++) {
      const fx = mx - 10 + i * 4, fh = 10 + 8 * noise(T * 8 + i * 3) * fire;
      const gr = g.createLinearGradient(0, my + 16, 0, my + 16 - fh); gr.addColorStop(0, "rgba(255,170,60,0.9)"); gr.addColorStop(1, "rgba(255,80,30,0)");
      g.fillStyle = gr; g.beginPath(); g.moveTo(fx - 4, my + 16); g.quadraticCurveTo(fx - 3, my + 16 - fh * 0.6, fx + Math.sin(T * 9 + i) * 2, my + 16 - fh); g.quadraticCurveTo(fx + 3, my + 16 - fh * 0.6, fx + 4, my + 16); g.fill();
    }
    const gl = g.createRadialGradient(mx, my + 8, 0, mx, my + 8, 46); gl.addColorStop(0, `rgba(255,140,60,${0.35 * fire})`); gl.addColorStop(1, "rgba(255,120,50,0)");
    g.fillStyle = gl; g.fillRect(mx - 46, my - 38, 92, 92);
    g.restore();
    // 锅
    const wx = 340 + Math.sin(T * 40) * wokShake * 2, wy = 172;
    g.fillStyle = "#16141a"; g.beginPath(); g.ellipse(wx, wy, 34, 9, 0, 0, Math.PI); g.fill();
    g.beginPath(); g.ellipse(wx, wy, 34, 5, 0, 0, TAU); g.fillStyle = "#24222a"; g.fill();
    g.strokeStyle = "rgba(255,180,110,0.45)"; g.lineWidth = 1; g.beginPath(); g.ellipse(wx, wy, 34, 5, 0, Math.PI * 1.05, Math.PI * 1.6); g.stroke();
    g.strokeStyle = "#16141a"; g.lineWidth = 3; g.beginPath(); g.moveTo(wx + 33, wy - 1); g.lineTo(wx + 50, wy - 8); g.stroke();
    if (fireBoost > 0.05) {
      g.save(); g.globalCompositeOperation = "lighter";
      for (let i = 0; i < 9; i++) {
        const fx = wx - 30 + i * 7.5, fh = (18 + 26 * noise(T * 10 + i)) * fireBoost;
        const gr = g.createLinearGradient(0, wy, 0, wy - fh); gr.addColorStop(0, "rgba(255,190,80,0.85)"); gr.addColorStop(1, "rgba(255,90,30,0)");
        g.fillStyle = gr; g.beginPath(); g.moveTo(fx - 5, wy); g.quadraticCurveTo(fx, wy - fh * 0.7, fx + Math.sin(T * 12 + i) * 3, wy - fh); g.quadraticCurveTo(fx + 2, wy - fh * 0.5, fx + 5, wy); g.fill();
      }
      g.restore();
    }
  }
  function drawCounter(g) {
    // 台面
    let gr = g.createLinearGradient(0, TOP - 6, 0, TOP + 6);
    gr.addColorStop(0, "#a07048"); gr.addColorStop(1, "#6b4430");
    g.fillStyle = gr; g.fillRect(0, TOP - 4, W, 10);
    g.fillStyle = "rgba(255,210,150,0.35)"; g.fillRect(0, TOP - 4, W, 1.4);
    // 正面
    gr = g.createLinearGradient(0, TOP + 6, 0, H);
    gr.addColorStop(0, "#5a3826"); gr.addColorStop(1, "#2e1d15");
    g.fillStyle = gr; g.fillRect(0, TOP + 6, W, H - TOP);
    g.strokeStyle = "rgba(20,10,6,0.45)"; g.lineWidth = 1;
    for (let x = 30; x < W; x += 46) { g.beginPath(); g.moveTo(x, TOP + 8); g.lineTo(x, H); g.stroke(); }
    g.strokeStyle = "rgba(255,200,140,0.08)"; for (let x = 31; x < W; x += 46) { g.beginPath(); g.moveTo(x, TOP + 8); g.lineTo(x, H); g.stroke(); }
    // 滑道（竹板）
    g.fillStyle = "rgba(200,170,110,0.25)"; g.fillRect(0, TOP - 3, 200, 3);
  }
  function drawBucket(g) {
    const x = 280, y = 318;
    g.fillStyle = "#4a3022"; g.beginPath(); g.moveTo(x - 22, y - 42); g.lineTo(x + 22, y - 42); g.lineTo(x + 18, y); g.lineTo(x - 18, y); g.closePath(); g.fill();
    g.strokeStyle = "rgba(20,10,6,0.5)"; for (let i = -16; i <= 16; i += 8) { g.beginPath(); g.moveTo(x + i, y - 42); g.lineTo(x + i * 0.85, y); g.stroke(); }
    g.fillStyle = "#1e1512"; g.fillRect(x - 21, y - 34, 42, 3.5); g.fillRect(x - 19.5, y - 12, 39, 3.5);
    g.fillStyle = "#140c0a"; g.beginPath(); g.ellipse(x, y - 42, 22, 5, 0, 0, TAU); g.fill();
    g.fillStyle = "rgba(255,200,140,0.18)"; g.fillRect(x + 12, y - 40, 4, 36);
  }

  // ---------- 主循环 ----------
  function frame(now) {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now; T += dt;
    stepAnims(dt);
    bot.bob = Math.sin(T * 2) * 1.2; bot.gear += dt * (bot.eye === "think" ? 6 : 1.2);
    if (Math.random() < dt * 0.4) bot.blink = 0.12; bot.blink = Math.max(0, bot.blink - dt);
    fireBoost = Math.max(0, fireBoost - dt * 0.9); wokShake = Math.max(0, wokShake - dt * 1.5);
    if (Math.random() < dt * 0.8) puff(bot.x - 23, TOP - 104 + bot.bob, 1, [220, 214, 205], { vy: 18, r: 3, a: 0.3 });
    if (Math.random() < dt * 2) puff(340 + (Math.random() - 0.5) * 40, 168, 1, [200, 195, 190], { vy: 16, r: 4, a: 0.12 });
    const g = ctx; g.setTransform(k, 0, 0, k, 0, 0);
    drawRoom(g);
    drawParts(g, dt, false);
    drawBot(g);
    items.forEach((it) => { if (it.layer === "back") drawItem(g, it); });
    drawCounter(g);
    items.forEach((it) => { if (it.layer !== "back" && it !== bot.held) drawItem(g, it); });
    drawBucket(g);
    items.forEach((it) => { if (it.layer === "bucket") drawItem(g, it); });
    if (boss) {
      const lg = g.createRadialGradient(boss.x, 250, 4, boss.x, 250, 70);
      lg.addColorStop(0, "rgba(255,196,130,0.28)"); lg.addColorStop(1, "rgba(255,196,130,0)");
      g.fillStyle = lg; g.fillRect(boss.x - 70, 180, 140, 140);
      boss.update(dt); boss.draw(g, k);
    }
    if (bot.held) drawItem(g, bot.held);
    g.save(); g.globalCompositeOperation = "lighter"; drawParts(g, dt, true); g.restore();
    drawSeals(g, dt);
    // 暗角 + 纸纹
    const v = g.createRadialGradient(W / 2, H * 0.55, H * 0.3, W / 2, H * 0.5, W * 0.75);
    v.addColorStop(0, "rgba(10,6,4,0)"); v.addColorStop(1, "rgba(10,6,4,0.55)");
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    if (grain) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "overlay"; g.globalAlpha = 0.07; g.fillStyle = grain; g.fillRect(0, 0, cv.width, cv.height); g.restore(); }
    requestAnimationFrame(frame);
  }
  function resize() {
    if (!cv) return;
    const r = cv.getBoundingClientRect(); if (!r.width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); k = cv.width / W;
    if (!grain) {
      const gc0 = document.createElement("canvas"); gc0.width = gc0.height = 160;
      const gc = gc0.getContext("2d"), id = gc.createImageData(160, 160), rr = mulberry(5);
      for (let i = 0; i < id.data.length; i += 4) { const v = 128 + (rr() - 0.5) * 90; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
      gc.putImageData(id, 0, 0); grain = ctx.createPattern(gc0, "repeat");
    }
  }

  // ---------- 动作 ----------
  const SLOT = (i) => 166 - i * 38;
  const PICK = [204, TOP - 2];
  const STATION = { serve: { rx: 158, tx: 74, ty: 194 }, fry: { rx: 296, tx: 338, ty: 160 }, trash: { rx: 246, tx: 280, ty: 268 } };
  async function reach(tx, ty, ms) { bot.ax = tx; bot.ay = ty; await tween(bot, "armW", 1, ms); }
  async function relax(ms) { await tween(bot, "armW", 0, ms); }
  function setQueue() { items.filter((it) => it.queued).forEach((it, i) => { const x = i < 4 ? SLOT(i) : -40; if (Math.abs(it.x - x) > 0.5) tween(it, "x", x, 380); }); }

  let gen = 0;
  async function process(x, res, truthAct) {
    const g0 = gen, gone = () => g0 !== gen;
    const it = items.find((q) => q.queued);
    if (!it) return;
    it.queued = false;
    setQueue();
    await tween(it, "x", PICK[0], 380);
    if (gone()) return;
    // 看规则
    bot.eye = "think";
    bot.slip = { text: res.rule >= 0 ? `第${res.rule + 1}条` : "？", none: res.rule < 0, t: 0 };
    await sleep(420);
    if (gone()) return;
    if (res.act === null) {
      bot.eye = "err";
      for (let i = 0; i < 6; i++) { bot.shake = i % 2 ? -2.5 : 2.5; await sleep(60); }
      bot.shake = 0;
      puff(bot.x, TOP - 140, 4, [235, 230, 220], { vy: 26, r: 6, a: 0.45 });
      seal(bot.x + 34, TOP - 120, "卡", "#60348c");
      await sleep(500);
      if (gone()) return;
      bot.slip = null;
      await Promise.all([tween(it, "x", 440, 700), tween(it, "a", 0, 700)]);
      if (gone()) return;
      bot.eye = "idle";
      return;
    }
    await reach(PICK[0], PICK[1] - 8, 260);
    if (gone()) return;
    bot.grip = 0; bot.held = it; it.tag = false;
    await sleep(120);
    if (gone()) return;
    bot.slip = null;
    const st = STATION[res.act];
    bot.ax = st.tx; bot.ay = st.ty - 30;
    bot.armW = 0.55;
    await Promise.all([tween(bot, "x", st.rx, 520), tween(bot, "tilt", (st.rx - 200) * 0.0006, 260)]);
    if (gone()) return;
    await reach(st.tx, st.ty - (res.act === "serve" ? 12 : 4), 260);
    if (gone()) return;
    bot.grip = 1; bot.held = null;
    const ok = res.act === truthAct;
    if (res.act === "serve") {
      it.plate = true; it.layer = "front"; it.x = st.tx; it.y = st.ty;
      const c = customers[Math.floor(Math.random() * customers.length)];
      setTimeout(() => { if (c) c.act(ok ? "bow" : "shake"); tween(it, "a", 0, 600); }, 500 / speed);
    } else if (res.act === "fry") {
      it.layer = "back";
      fireBoost = 1; wokShake = 1;
      const done = it.kind === "veg" || ((it.kind === "meat" || it.kind === "fish") && it.temp >= 70);
      tween(it, "y", 172, 220).then(() => tween(it, "a", 0, 500));
      if (done || it.bad || it.kind === "mush") { tween(it, "burnt", 1, 500); puff(340, 160, 7, [40, 34, 30], { vy: 30, r: 7, a: 0.55, spread: 40 }); }
      else puff(340, 162, 6, [235, 230, 222], { vy: 34, r: 6, a: 0.4, spread: 40 });
      puff(340, 168, 6, [255, 170, 80], { vy: 40, r: 5, a: 0.5, spread: 50, add: true, life: 0.6 });
    } else {
      it.layer = "bucket";
      tween(it, "y", 300, 300, (u) => u * u).then(() => tween(it, "a", 0, 200));
    }
    seal(st.tx + (res.act === "serve" ? 0 : 0), st.ty - 40, ok ? "对" : "错", ok ? "#4f7a68" : "#60348c");
    bot.eye = ok ? "ok" : "err";
    await sleep(260);
    if (gone()) return;
    await Promise.all([relax(320), tween(bot, "x", 200, 480), tween(bot, "tilt", 0, 400)]);
    if (gone()) return;
    bot.eye = "idle";
  }

  const Kitchen = {
    init(canvas) {
      cv = canvas; ctx = cv.getContext("2d");
      resize(); window.addEventListener("resize", resize);
      if (window.ResizeObserver) new ResizeObserver(resize).observe(cv);
      ["youth", "teacher", "uncle"].forEach((key, i) => customers.push(new Fig(key, { x: 36 + i * 34, y: 232, s: 0.5, dir: i === 2 ? -1 : 1, fogMix: 0.3, rim: true })));
      requestAnimationFrame(frame);
    },
    resize,
    set speed(v) { speed = v; },
    get speed() { return speed; },
    load(list, withTemp) {
      showTemp = !!withTemp;
      items = list.map((x, i) => ({ kind: x.kind, bad: x.bad, temp: x.temp, x: i < 4 ? SLOT(i) : -40, y: TOP - 2, a: 1, queued: true, layer: "front" }));
    },
    clear() { gen++; anims.splice(0).forEach((a) => a.res()); bot.armW = 0; bot.tilt = 0; bot.shake = 0; bot.grip = 1; items = []; bot.held = null; bot.slip = null; bot.eye = "idle"; bot.armW = 0; bot.x = 200; },
    process,
    mood(m) { bot.eye = m; },
    async setBoss(key) {
      if (boss) { const b = boss; boss = null; b.remove(); }
      if (!key) return;
      boss = new Fig(key, { x: 430, y: 316, s: 0.56, dir: -1, rim: true, vmax: 70 });
      await boss.walkTo(372);
    },
    async bossBeaten() {
      if (!boss) return;
      const b = boss;
      seal(b.x - 4, 210, "破", "#b83a2e");
      await b.act("bow");
      b.walkTo(440).then(() => { if (boss === b) boss = null; });
    },
    cheer(ok) { customers.forEach((c, i) => setTimeout(() => c.act(ok ? "bow" : "shake"), i * 150)); bot.eye = ok ? "ok" : "err"; },
    robotPortrait(w = 140, h = 190) {
      const c = document.createElement("canvas"); c.width = w * 2; c.height = h * 2;
      const g = c.getContext("2d"); const keep = { x: bot.x, bob: bot.bob, armW: bot.armW, eye: bot.eye, slip: bot.slip, held: bot.held, tilt: bot.tilt, shake: bot.shake };
      Object.assign(bot, { x: 200, bob: 0, armW: 0, eye: "ok", slip: null, held: null, tilt: 0, shake: 0 });
      g.setTransform(1.7, 0, 0, 1.7, w - 190 * 1.7, h * 2 - 24 - TOP * 1.7);
      drawBot(g);
      Object.assign(bot, keep);
      return c.toDataURL();
    },
  };
  window.Kitchen = Kitchen;
})();
