/* 机器人学徒 · 厨房场景
   黄昏的酒楼后厨：砖灶、铁锅、蒸笼、传菜窗、泔水桶；木头和黄铜做的机关人照着规则卷轴干活。
   画布铺满整个屏幕，界面告诉镜头上下各被挡住多少；静态背景预先画进离屏画布。 */
(() => {
  "use strict";
  const { Fig, setEnv, util } = window.Ink;
  const { clamp, lerp, ease, easeIO, mix, rgb, mulberry, noise } = util;
  const TAU = Math.PI * 2;
  const W = 400, H = 320, TOP = 250;
  const SERIF = '"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC",serif';
  let cv, ctx, T = 0, last = 0, speed = 1, dpr = 1, cssW = 1, cssH = 1;

  setEnv({ ink: "#1c1a1f", fog: "#4a3b34", rim: "#ffb36c", rimA: 0.95, lx: 0.9, ly: -0.35, shadowA: 0, wet: 0 });

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms / speed));
  const anims = [];
  function tween(obj, key, to, ms, e = easeIO) {
    for (let i = anims.length - 1; i >= 0; i--) if (anims[i].obj === obj && anims[i].key === key) { const a = anims[i]; anims.splice(i, 1); a.res(); }
    return new Promise((res) => anims.push({ obj, key, from: obj[key], to, t: 0, ms: Math.max(1, ms / speed), e, res }));
  }
  function stepAnims(dt) {
    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i]; if (!a) continue; a.t += dt * 1000;
      const u = clamp(a.t / a.ms, 0, 1); a.obj[a.key] = lerp(a.from, a.to, a.e(u));
      if (u >= 1) { const j = anims.indexOf(a); if (j >= 0) anims.splice(j, 1); a.res(); }
    }
  }
  const backOut = (t) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

  // ---------- 镜头 ----------
  const view = { top: 60, bottom: 300, z: 1, y0: -5, y1: 325 };
  const cam = { s: 1, sx: 200, sy: 160, init: false };
  function camTarget() {
    const availH = Math.max(120, cssH - view.top - view.bottom);
    const span = view.y1 - view.y0;
    const s = Math.min(cssW / 400, availH / span) * view.z;
    return { s, sx: cssW / 2, sy: view.top + availH / 2 - ((view.y0 + view.y1) / 2 - 165) * s };
  }
  function worldTransform(g) {
    const S = cam.s * dpr;
    g.setTransform(S, 0, 0, S, dpr * (cam.sx - 200 * cam.s), dpr * (cam.sy - 165 * cam.s));
  }

  // ---------- 贴图缓存 ----------
  const sprites = {};
  function puffSprite(col) {
    const key = col.join(",");
    if (sprites[key]) return sprites[key];
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, rgb(col, 1)); gr.addColorStop(0.45, rgb(col, 0.55)); gr.addColorStop(1, rgb(col, 0));
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return (sprites[key] = c);
  }

  // ---------- 机关人 ----------
  const bot = { x: 200, bob: 0, ax: 0, ay: 0, armW: 0, grip: 1, eye: "idle", shake: 0, gear: 0, tilt: 0, held: null, slip: null, blink: 0, stuck: 0, wob: 0, hop: 0 };
  const shoulder = () => [bot.x + 21 + bot.shake, TOP - 84 + bot.bob - bot.hop];
  function armIK(sx, sy, tx, ty) {
    const l1 = 38, l2 = 36;
    let dx = tx - sx, dy = ty - sy; let d = Math.hypot(dx, dy) || 1; const m = l1 + l2 - 0.5;
    if (d > m) { dx *= m / d; dy *= m / d; d = m; }
    const th = Math.atan2(dy, dx), a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const an = th + (dx >= 0 ? -1 : 1) * a;
    return { ex: sx + Math.cos(an) * l1, ey: sy + Math.sin(an) * l1, hx: sx + dx, hy: sy + dy };
  }
  function clawPos() {
    const [sx, sy] = shoulder();
    const rest = [sx + 10, sy + 62 + Math.sin(T * 1.6) * 1.5];
    const tx = lerp(rest[0], bot.ax, bot.armW), ty = lerp(rest[1], bot.ay, bot.armW);
    return armIK(sx, sy, tx, ty);
  }
  function gearPath(g, r0, r1, n) {
    g.beginPath();
    for (let i = 0; i < n * 2; i++) { const an = (i / (n * 2)) * TAU, r = i % 2 ? r0 : r1; g.lineTo(Math.cos(an - 0.12) * r, Math.sin(an - 0.12) * r); g.lineTo(Math.cos(an + 0.12) * r, Math.sin(an + 0.12) * r); }
    g.closePath();
  }
  let fireBoost = 0, wokShake = 0, beltX = 0, steamT = 0;
  const fireNow = () => 0.75 + 0.25 * noise(T * 6) + fireBoost * 0.4;
  function drawBotShadow(g) {
    // 灶火把木人的影子投在左边墙上，随火苗晃
    const f = fireNow(), sp = puffSprite([12, 6, 4]);
    g.save(); g.globalAlpha = Math.min(0.5, 0.34 * f);
    const sx = bot.x - 44 - f * 7;
    g.drawImage(sp, sx - 34, TOP - 150, 68, 150);
    g.drawImage(sp, sx - 20, TOP - 182, 42, 46);
    g.restore();
  }
  function drawBot(g) {
    const x = bot.x + bot.shake, b = TOP + bot.bob - bot.hop;
    const fire = fireNow();
    g.save(); g.translate(x, b); g.rotate(bot.tilt);
    // 背后汽笛
    g.fillStyle = "#6b5a3e"; g.fillRect(-26, -104, 6, 14); g.fillStyle = "#d9b45a"; g.fillRect(-27.5, -106, 9, 3);
    // 背上大齿轮（露半边）
    g.save(); g.translate(-23, -60); g.rotate(-bot.gear * 0.6);
    g.fillStyle = "#7a5c22"; gearPath(g, 13, 16.5, 10); g.fill(); g.fillStyle = "#3e2c10"; g.beginPath(); g.arc(0, 0, 5, 0, TAU); g.fill();
    g.restore();
    // 躯干
    let gr = g.createLinearGradient(-26, 0, 26, 0);
    gr.addColorStop(0, "#40271a"); gr.addColorStop(0.5, "#8a5a38"); gr.addColorStop(1, `rgb(${Math.min(255, 200 * fire) | 0},${Math.min(255, 130 * fire) | 0},${Math.min(255, 74 * fire) | 0})`);
    g.fillStyle = gr; roundRect(g, -25, -94, 50, 96, 10); g.fill();
    g.strokeStyle = "rgba(40,22,12,0.35)"; g.lineWidth = 1;
    for (let i = -16; i <= 16; i += 8) { g.beginPath(); g.moveTo(i, -90); g.quadraticCurveTo(i + 3, -45, i - 1, 0); g.stroke(); }
    // 右侧火光轮廓
    g.strokeStyle = `rgba(255,176,96,${Math.min(0.8, 0.55 * fire)})`; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(22, -90); g.quadraticCurveTo(26, -50, 24, -2); g.stroke();
    // 铜箍
    [-76, -24].forEach((y) => { const bg2 = g.createLinearGradient(-26, 0, 26, 0); bg2.addColorStop(0, "#6a4a16"); bg2.addColorStop(0.6, "#d9b45a"); bg2.addColorStop(1, "#ffe6a8");
      g.fillStyle = bg2; g.fillRect(-26, y, 52, 6); g.fillStyle = "#4a3410"; for (let i = -20; i <= 20; i += 10) { g.beginPath(); g.arc(i, y + 3, 1.1, 0, TAU); g.fill(); } });
    // 胸口齿轮组
    g.save(); g.translate(0, -50); g.rotate(bot.gear);
    let gg = g.createRadialGradient(-3, -3, 1, 0, 0, 13); gg.addColorStop(0, "#ffe7a0"); gg.addColorStop(1, "#a37c28");
    g.fillStyle = gg; gearPath(g, 9.5, 12.5, 10); g.fill();
    g.fillStyle = "#5a4012"; g.beginPath(); g.arc(0, 0, 4, 0, TAU); g.fill();
    g.strokeStyle = "#5a4012"; g.lineWidth = 1.4; for (let i = 0; i < 3; i++) { const an = (i / 3) * TAU; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(an) * 8, Math.sin(an) * 8); g.stroke(); }
    g.restore();
    g.save(); g.translate(12, -35); g.rotate(-bot.gear * 1.7);
    gg = g.createRadialGradient(-1, -1, 0, 0, 0, 7); gg.addColorStop(0, "#f3d58a"); gg.addColorStop(1, "#8a6a22");
    g.fillStyle = gg; gearPath(g, 4.6, 6.6, 7); g.fill(); g.fillStyle = "#4a3410"; g.beginPath(); g.arc(0, 0, 1.8, 0, TAU); g.fill();
    g.restore();
    // 脖子（弹簧）
    g.strokeStyle = "#b8913a"; g.lineWidth = 2.2;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(0, -96 - i * 2.6, 5.5, 1.3, 0, 0, TAU); g.stroke(); }
    // 头
    g.save(); g.translate(0, -104); g.rotate(bot.wob);
    gr = g.createLinearGradient(-20, 0, 20, 0); gr.addColorStop(0, "#4e301c"); gr.addColorStop(1, `rgb(${Math.min(255, 190 * fire) | 0},${Math.min(255, 120 * fire) | 0},${Math.min(255, 72 * fire) | 0})`);
    g.fillStyle = gr; roundRect(g, -19, -29, 38, 31, 6); g.fill();
    g.strokeStyle = "#d9b45a"; g.lineWidth = 2; roundRect(g, -19, -29, 38, 31, 6); g.stroke();
    // 耳朵铜钮
    [-20.5, 20.5].forEach((ex) => { g.fillStyle = "#c9a646"; g.beginPath(); g.arc(ex, -14, 3.2, 0, TAU); g.fill(); g.fillStyle = "#6a4a16"; g.beginPath(); g.arc(ex, -14, 1.2, 0, TAU); g.fill(); });
    // 眼
    const eyeCol = bot.eye === "ok" ? [140, 230, 170] : bot.eye === "err" ? [255, 90, 70] : bot.eye === "think" ? [120, 200, 255] : [255, 196, 90];
    const blink = bot.blink > 0 ? 0.15 : 1;
    const pulse = bot.eye === "think" ? 0.8 + 0.2 * Math.sin(T * 14) : bot.stuck > 0 ? (Math.sin(T * 30) > 0 ? 1 : 0.4) : 0.9 + 0.1 * Math.sin(T * 2.4);
    const eg = g.createRadialGradient(5, -15, 0, 5, -15, 18);
    eg.addColorStop(0, rgb(eyeCol, 0.8 * pulse)); eg.addColorStop(1, rgb(eyeCol, 0));
    g.fillStyle = eg; g.beginPath(); g.arc(5, -15, 18, 0, TAU); g.fill();
    g.fillStyle = "#1a1210"; g.beginPath(); g.arc(5, -15, 7, 0, TAU); g.fill();
    g.strokeStyle = "#d9b45a"; g.lineWidth = 1.2; g.beginPath(); g.arc(5, -15, 7.5, 0, TAU); g.stroke();
    g.fillStyle = rgb(eyeCol); g.beginPath(); g.ellipse(5, -15, 4.6, 4.6 * blink, 0, 0, TAU); g.fill();
    g.fillStyle = "rgba(255,255,255,0.85)"; g.beginPath(); g.arc(3.5, -16.5, 1.2, 0, TAU); g.fill();
    // 嘴（格栅）
    g.strokeStyle = "rgba(30,18,10,0.7)"; g.lineWidth = 1; for (let i = -12; i <= -2; i += 3) { g.beginPath(); g.moveTo(i, -8); g.lineTo(i, -2); g.stroke(); }
    // 顶上铜钮 + 红缨
    g.fillStyle = "#d9b45a"; g.beginPath(); g.arc(0, -31, 3.4, 0, TAU); g.fill();
    g.strokeStyle = "#b83a2e"; g.lineWidth = 1.2;
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(0, -32); g.quadraticCurveTo(i * 2 - 3, -37, i * 2.5 - 6 + Math.sin(T * 3 + i) * 1.5, -32 + Math.abs(i)); g.stroke(); }
    g.restore();
    // 另一只手：拿着规则卷轴
    g.strokeStyle = "#b8913a"; g.lineWidth = 6; g.lineCap = "round";
    g.beginPath(); g.moveTo(-22, -82); g.lineTo(-40, -62); g.lineTo(-46, -44); g.stroke();
    g.save(); g.translate(-62, -48); g.rotate(-0.12 + Math.sin(T * 1.3) * 0.02);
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
    g.strokeStyle = "#6a4a16"; g.lineWidth = 8; g.beginPath(); g.moveTo(sx, sy); g.lineTo(A.ex, A.ey); g.lineTo(A.hx, A.hy); g.stroke();
    g.strokeStyle = "#d9b45a"; g.lineWidth = 4.5; g.beginPath(); g.moveTo(sx, sy); g.lineTo(A.ex, A.ey); g.lineTo(A.hx, A.hy); g.stroke();
    g.strokeStyle = "rgba(255,240,200,0.6)"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(sx, sy - 1.5); g.lineTo(A.ex, A.ey - 1.5); g.lineTo(A.hx, A.hy - 1.5); g.stroke();
    [[sx, sy], [A.ex, A.ey]].forEach(([px, py], i) => {
      g.save(); g.translate(px, py); g.rotate(bot.gear * (i ? -2 : 2)); g.fillStyle = "#5a4012"; gearPath(g, 4, 5.6, 6); g.fill(); g.restore();
      g.fillStyle = "#e8c66a"; g.beginPath(); g.arc(px - 0.6, py - 0.6, 1.8, 0, TAU); g.fill();
    });
    // 夹子
    const an = Math.atan2(A.hy - A.ey, A.hx - A.ex), op = 0.25 + bot.grip * 0.45;
    g.save(); g.translate(A.hx, A.hy); g.rotate(an);
    g.strokeStyle = "#8a6a22"; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(op) * 11, Math.sin(op) * 11); g.lineTo(Math.cos(op) * 11 + 5, Math.sin(op) * 4); g.stroke();
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(-op) * 11, Math.sin(-op) * 11); g.lineTo(Math.cos(-op) * 11 + 5, Math.sin(-op) * 4); g.stroke();
    g.restore();
    if (bot.held) { const it = bot.held; it.x = A.hx + Math.cos(an) * 10; it.y = A.hy + Math.sin(an) * 10 + 10; }
  }
  // 头顶的“念头”气泡：第几条规则生效
  function drawThought(g, dt) {
    const s = bot.slip; if (!s) return;
    s.t += dt;
    const x = bot.x + 10, b = TOP + bot.bob - bot.hop;
    const u = clamp(s.t / 0.32, 0, 1), sc = backOut(u);
    g.save(); g.translate(x, b - 172); g.scale(sc, sc);
    const w = s.sub ? 66 : 50, h = s.sub ? 36 : 26;
    g.fillStyle = s.none ? "#3a1f26" : "#f6efdf"; g.strokeStyle = s.none ? "#ff8a70" : "#2b2a33"; g.lineWidth = 1.1;
    [[-10, 34, 2.4], [-5, 26, 3.6]].forEach(([cx, cy, r]) => { g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill(); g.stroke(); });
    g.beginPath();
    const n = 9;
    for (let i = 0; i <= n; i++) {
      const a0 = (i / n) * TAU, px = Math.cos(a0) * (w / 2), py = Math.sin(a0) * (h / 2);
      if (!i) g.moveTo(px, py); else { const am = ((i - 0.5) / n) * TAU; g.quadraticCurveTo(Math.cos(am) * (w / 2 + 7), Math.sin(am) * (h / 2 + 7), px, py); }
    }
    g.closePath(); g.shadowColor = "rgba(0,0,0,0.35)"; g.shadowBlur = 6 * cam.s * dpr; g.fill(); g.shadowBlur = 0; g.lineWidth = 1.4; g.stroke();
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = s.none ? "#ffd2c4" : "#2b2a33";
    g.font = `700 ${s.none ? 20 : 13}px ${SERIF}`;
    g.fillText(s.text, 0, s.sub ? -6 : 0.5);
    if (s.sub) { g.fillStyle = "#b83a2e"; g.font = `700 11px ${SERIF}`; g.fillText(s.sub, 0, 9); }
    g.restore();
  }
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  // ---------- 食材 ----------
  let showTemp = false;
  let items = [];
  function drawFood(g, it, t) {
    const burnt = it.burnt || 0;
    const tint = (c) => mix(mix(c, [96, 104, 70], it.bad ? 0.5 : 0), [30, 24, 20], burnt);
    g.fillStyle = "rgba(20,10,6,0.28)"; g.beginPath(); g.ellipse(1, 0.5, 15, 2.6, 0, 0, TAU); g.fill();
    switch (it.kind) {
      case "meat": {
        const gr = g.createLinearGradient(0, -14, 0, 0); gr.addColorStop(0, rgb(tint([222, 104, 100]))); gr.addColorStop(1, rgb(tint([140, 46, 52])));
        g.fillStyle = gr; g.beginPath(); g.moveTo(-15, -2); g.quadraticCurveTo(-17, -12, -6, -14); g.quadraticCurveTo(8, -16, 15, -9); g.quadraticCurveTo(17, -1, 8, 0); g.closePath(); g.fill();
        g.strokeStyle = rgb(tint([250, 232, 220]), 0.9); g.lineWidth = 1.6; g.beginPath(); g.moveTo(-11, -6); g.quadraticCurveTo(-2, -11, 10, -7); g.stroke();
        g.fillStyle = "rgba(255,240,230,0.35)"; g.beginPath(); g.ellipse(-4, -11, 5, 1.6, -0.2, 0, TAU); g.fill();
        break;
      }
      case "fish": {
        const gr = g.createLinearGradient(0, -12, 0, 0); gr.addColorStop(0, rgb(tint([160, 180, 198]))); gr.addColorStop(1, rgb(tint([64, 84, 104])));
        g.fillStyle = gr; g.beginPath(); g.ellipse(-2, -6, 14, 5.6, 0, 0, TAU); g.fill();
        g.beginPath(); g.moveTo(10, -6); g.lineTo(19, -12); g.lineTo(18, 0); g.closePath(); g.fill();
        g.fillStyle = "#11161c"; g.beginPath(); g.arc(-11, -7, 1.3, 0, TAU); g.fill();
        g.strokeStyle = rgb(tint([210, 225, 240]), 0.6); g.lineWidth = 0.7; for (let i = -6; i < 6; i += 3) { g.beginPath(); g.arc(i, -6, 3, -0.8, 0.8); g.stroke(); }
        break;
      }
      case "veg": {
        g.fillStyle = rgb(tint([236, 240, 220])); g.beginPath(); g.ellipse(0, -4, 6, 4.5, 0, 0, TAU); g.fill();
        [[-7, -12, -0.5], [7, -12, 0.5], [0, -16, 0]].forEach(([lx, ly, r]) => {
          const gr = g.createLinearGradient(lx, ly - 8, lx, ly + 8); gr.addColorStop(0, rgb(tint([120, 180, 86]))); gr.addColorStop(1, rgb(tint([44, 104, 48])));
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
      g.strokeStyle = "rgba(120,150,60,0.6)"; g.lineWidth = 1;
      for (let i = -1; i <= 1; i++) { g.beginPath(); const bx = i * 6; g.moveTo(bx, -20); for (let j = 1; j <= 4; j++) g.lineTo(bx + Math.sin(t * 4 + j + i) * 1.8, -20 - j * 3); g.stroke(); }
      for (let i = 0; i < 3; i++) { const an = t * (3 + i) + i * 2, fx = Math.cos(an) * 12, fy = -22 + Math.sin(an * 1.3) * 6; g.fillStyle = "#1a1a1a"; g.beginPath(); g.arc(fx, fy, 1.2, 0, TAU); g.fill();
        g.fillStyle = "rgba(220,230,240,0.7)"; g.beginPath(); g.ellipse(fx - 1, fy - 1.5, 1.4, 0.8, Math.sin(t * 40) * 0.6, 0, TAU); g.fill(); }
    }
  }
  function drawItem(g, it) {
    if (it.a <= 0.01) return;
    g.save(); g.globalAlpha = it.a; g.translate(it.x, it.y); g.rotate(it.rot || 0); g.scale(it.sc || 1, it.sc || 1);
    if (it.plate) {
      g.fillStyle = "#f1ede4"; g.beginPath(); g.ellipse(0, 1, 19, 4.5, 0, 0, TAU); g.fill();
      g.strokeStyle = "rgba(60,80,120,0.55)"; g.lineWidth = 0.8; g.beginPath(); g.ellipse(0, 1, 15, 3.2, 0, 0, TAU); g.stroke();
    }
    drawFood(g, it, T);
    if (showTemp && (it.kind === "meat" || it.kind === "fish") && it.tag !== false) {
      // 竹签温度牌
      g.translate(0, -36);
      g.strokeStyle = "#8a6a3a"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 7); g.lineTo(0, 22); g.stroke();
      g.fillStyle = "#f3ead6"; roundRect(g, -16, -9, 32, 16, 3); g.fill(); g.strokeStyle = "rgba(43,42,51,0.55)"; g.lineWidth = 0.8; g.stroke();
      g.fillStyle = it.temp >= 70 ? "#b83a2e" : "#34506b"; g.fillRect(-12.5, -5.5, 3, 9);
      g.beginPath(); g.arc(-11, 4, 2.4, 0, TAU); g.fill();
      g.fillStyle = "#2b2a33"; g.font = `700 10.5px ${SERIF}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(it.temp + "°", 3, -0.5);
    }
    g.restore();
  }

  // ---------- 粒子 ----------
  const parts = [];
  function puff(x, y, n, col, opts = {}) {
    for (let i = 0; i < n; i++) parts.push({ x: x + (Math.random() - 0.5) * (opts.spread || 14), y, vx: (Math.random() - 0.5) * (opts.vx || 14) + (opts.dx || 0), vy: -(opts.vy || 22) - Math.random() * 14,
      r: (opts.r || 5) + Math.random() * 4, t: 0, life: (opts.life || 1.4) + Math.random() * 0.6, spr: puffSprite(col), a: opts.a || 0.35, add: !!opts.add, grow: opts.grow == null ? 1.8 : opts.grow });
    if (parts.length > 260) parts.splice(0, parts.length - 260);
  }
  function drawParts(g, dt, add) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; if (p.add !== add) continue;
      p.t += dt; if (p.t > p.life) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt + Math.sin(p.t * 2 + p.r) * dt * 4; p.y += p.vy * dt; p.vx *= 0.98;
      const u = p.t / p.life, r = p.r * (1 + u * p.grow), a = p.a * Math.sin(Math.PI * u);
      g.globalAlpha = a; g.drawImage(p.spr, p.x - r, p.y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
  }
  const sparks = [];
  function spark(x, y, n, up = 40) { for (let i = 0; i < n; i++) sparks.push({ x: x + (Math.random() - 0.5) * 20, y, vx: (Math.random() - 0.5) * 20, vy: -up - Math.random() * up, t: 0, life: 0.7 + Math.random() * 0.8 }); }
  function drawSparks(g, dt) {
    g.fillStyle = "#ffc070";
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i]; p.t += dt; if (p.t > p.life) { sparks.splice(i, 1); continue; }
      p.x += (p.vx + Math.sin(T * 6 + i) * 10) * dt; p.y += p.vy * dt; p.vy *= 0.985;
      g.globalAlpha = (1 - p.t / p.life) * 0.9; g.fillRect(p.x, p.y, 1.4, 1.4);
    }
    g.globalAlpha = 1;
  }
  // 光柱里的浮尘
  const motes = Array.from({ length: 36 }, (_, i) => ({ u: Math.random(), v: Math.random(), s: 0.4 + Math.random() * 0.9, ph: Math.random() * TAU, beam: i % 3 === 0 ? 1 : 0 }));

  // 印章
  const seals = [];
  function seal(x, y, ch, col, big) { seals.push({ x, y, ch, col, t: 0, big: !!big }); }
  function drawSeals(g, dt) {
    for (let i = seals.length - 1; i >= 0; i--) {
      const s = seals[i]; s.t += dt * Math.max(1, speed * 0.6); if (s.t > 1.5) { seals.splice(i, 1); continue; }
      const u = Math.min(1, s.t / 0.18), sc = (s.big ? 1.25 : 1) * (1 + 1.4 * Math.pow(1 - u, 2)), a = s.t < 1.15 ? 1 : (1.5 - s.t) / 0.35;
      g.save(); g.translate(s.x, s.y - Math.max(0, s.t - 0.6) * 8); g.globalAlpha = a;
      if (u >= 1 && s.t < 0.6) {
        const k2 = (s.t - 0.18) / 0.42; g.strokeStyle = s.col; g.globalAlpha = a * (1 - k2) * 0.6; g.lineWidth = 2;
        g.beginPath(); g.arc(0, 0, 16 + k2 * 18, 0, TAU); g.stroke(); g.globalAlpha = a;
      }
      g.scale(sc, sc); g.rotate(-0.12);
      g.fillStyle = s.col; roundRect(g, -13, -13, 26, 26, 2.5); g.fill();
      g.fillStyle = "rgba(255,240,220,0.14)"; g.fillRect(-12, 4, 9, 3); g.fillRect(4, -11, 6, 2);
      g.strokeStyle = "rgba(250,244,230,0.75)"; g.lineWidth = 1.3; g.strokeRect(-10, -10, 20, 20);
      g.fillStyle = "#faf4e6"; g.font = `700 14px ${SERIF}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(s.ch, 0, 1);
      g.restore();
    }
  }
  // 墨点（做错了）
  const splats = [];
  function splat(x, y) {
    const r = mulberry((Math.random() * 1e9) | 0);
    const lobes = Array.from({ length: 11 }, () => 0.7 + r() * 0.6);
    const drops = Array.from({ length: 9 }, () => ({ a: r() * TAU, d: 1.3 + r() * 1.4, s: 0.08 + r() * 0.16 }));
    splats.push({ x, y, t: 0, lobes, drops, rot: r() * TAU });
  }
  function drawSplats(g, dt) {
    for (let i = splats.length - 1; i >= 0; i--) {
      const s = splats[i]; s.t += dt * Math.max(1, speed * 0.6); if (s.t > 1.8) { splats.splice(i, 1); continue; }
      const grow = ease(Math.min(1, s.t / 0.16)), a = s.t < 1.2 ? 0.9 : (0.9 * (1.8 - s.t)) / 0.6, R = 15 * grow;
      g.save(); g.translate(s.x, s.y); g.rotate(s.rot); g.globalAlpha = a;
      g.fillStyle = "#1e1624";
      g.beginPath();
      const n = s.lobes.length;
      for (let j = 0; j <= n; j++) {
        const an = (j / n) * TAU, rr = R * s.lobes[j % n];
        const am = ((j - 0.5) / n) * TAU, rm = R * 0.62;
        if (!j) g.moveTo(Math.cos(an) * rr, Math.sin(an) * rr);
        else g.quadraticCurveTo(Math.cos(am) * rm, Math.sin(am) * rm, Math.cos(an) * rr, Math.sin(an) * rr);
      }
      g.fill();
      s.drops.forEach((d) => { const dr = R * d.d; g.beginPath(); g.arc(Math.cos(d.a) * dr, Math.sin(d.a) * dr, R * d.s, 0, TAU); g.fill(); });
      g.fillStyle = "rgba(96,52,140,0.55)"; g.beginPath(); g.arc(-R * 0.2, -R * 0.2, R * 0.35, 0, TAU); g.fill();
      g.restore();
    }
  }
  // 客人的反应
  const reacts = [];
  function react(fig, ok) { reacts.push({ fig, ok, t: 0 }); }
  function drawReacts(g, dt) {
    for (let i = reacts.length - 1; i >= 0; i--) {
      const r = reacts[i]; r.t += dt; if (r.t > 1.6) { reacts.splice(i, 1); continue; }
      const f = r.fig, x = f.x + 4, y = f.y - 96 - ease(Math.min(1, r.t * 3)) * 6, a = r.t < 1.2 ? Math.min(1, r.t * 5) : (1.6 - r.t) / 0.4;
      g.save(); g.translate(x, y); g.globalAlpha = a; g.lineCap = "round";
      if (r.ok) {
        g.strokeStyle = "#ffe0a0"; g.lineWidth = 1.6;
        [-0.9, 0, 0.9].forEach((an) => { g.beginPath(); g.moveTo(Math.sin(an) * 6, -Math.cos(an) * 6); g.lineTo(Math.sin(an) * 12, -Math.cos(an) * 12); g.stroke(); });
        g.beginPath(); g.arc(0, 0, 2.4, 0, TAU); g.stroke();
      } else {
        g.strokeStyle = "#1a1418"; g.lineWidth = 1.5; g.beginPath();
        for (let j = 0; j < 14; j++) { const an = j * 1.9 + r.t * 8, rr = 5 + (j % 3) * 1.5; g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr * 0.8 - 2); }
        g.stroke();
        g.fillStyle = "#9fc8ff"; g.beginPath(); g.ellipse(10, 4 + r.t * 6, 1.6, 2.4, 0, 0, TAU); g.fill();
      }
      g.restore();
    }
  }

  // ---------- 静态背景（预渲染进离屏画布） ----------
  const XL = -220, XR = 620, YT = -340, YB = 820;
  let bg = null, bgBox = null, post = null;
  const hexc = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  function drawStatic(g) {
    const R = mulberry(17);
    // 墙（一直到屋顶）
    let gr = g.createLinearGradient(0, YT, 0, TOP);
    gr.addColorStop(0, "#100a08"); gr.addColorStop(0.45, "#211814"); gr.addColorStop(0.75, "#2d2420"); gr.addColorStop(1, "#5a463b");
    g.fillStyle = gr; g.fillRect(XL, YT, XR - XL, TOP - YT + 10);
    for (let i = 0; i < 260; i++) {
      const x = XL + R() * (XR - XL), y = YT + R() * (TOP - YT), r = 4 + R() * 26;
      g.fillStyle = R() < 0.5 ? `rgba(255,220,180,${0.015 + R() * 0.02})` : `rgba(0,0,0,${0.03 + R() * 0.04})`;
      g.beginPath(); g.ellipse(x, y, r, r * (0.5 + R() * 0.5), R() * 3, 0, TAU); g.fill();
    }
    // 屋顶椽子
    g.fillStyle = "#0b0706";
    for (let x = XL; x < XR; x += 34) { g.beginPath(); g.moveTo(x, YT); g.lineTo(x + 18, YT); g.lineTo(x + 9 + (x - 200) * 0.06, -130); g.lineTo(x + 5 + (x - 200) * 0.06, -130); g.closePath(); g.fill(); }
    gr = g.createLinearGradient(0, -134, 0, -100); gr.addColorStop(0, "#1a110d"); gr.addColorStop(1, "#33231a");
    g.fillStyle = gr; g.fillRect(XL, -134, XR - XL, 32);
    g.fillStyle = "rgba(255,190,130,0.12)"; g.fillRect(XL, -103, XR - XL, 2);
    // 高处花格窗（月光）
    const wx0 = 158, wy0 = -88, ww = 84, wh = 64;
    gr = g.createLinearGradient(0, wy0, 0, wy0 + wh); gr.addColorStop(0, "#2d3c5c"); gr.addColorStop(1, "#7a6a7a");
    g.fillStyle = gr; g.fillRect(wx0, wy0, ww, wh);
    g.fillStyle = "rgba(255,240,210,0.85)"; g.beginPath(); g.arc(wx0 + 60, wy0 + 20, 8, 0, TAU); g.fill();
    g.strokeStyle = "#140d0a"; g.lineWidth = 3;
    for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(wx0 + (ww / 6) * i, wy0); g.lineTo(wx0 + (ww / 6) * i, wy0 + wh); g.stroke(); }
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(wx0, wy0 + (wh / 4) * i); g.lineTo(wx0 + ww, wy0 + (wh / 4) * i); g.stroke(); }
    g.lineWidth = 7; g.strokeRect(wx0, wy0, ww, wh);
    // 挂着的干货：辣椒串、蒜辫
    [[62, -100, 64, "chili"], [86, -100, 46, "garlic"], [314, -100, 52, "garlic"], [334, -100, 70, "chili"]].forEach(([x, y, len, kind]) => {
      g.strokeStyle = "#3a2a1a"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + len); g.stroke();
      for (let j = 6, n = 0; j < len; j += kind === "chili" ? 5 : 8, n++) {
        const side = n % 2 ? 1 : -1;
        if (kind === "chili") { g.fillStyle = n % 3 ? "#8e2a1e" : "#a8382a"; g.beginPath(); g.ellipse(x + side * 3, y + j, 2.2, 5, side * 0.5, 0, TAU); g.fill(); }
        else { g.fillStyle = "#cfc4a8"; g.beginPath(); g.ellipse(x + side * 3.5, y + j, 4.2, 3.8, 0, 0, TAU); g.fill(); g.fillStyle = "rgba(60,40,20,0.35)"; g.fillRect(x + side * 3.5 - 0.4, y + j - 3.6, 0.8, 7); }
      }
    });
    // 主梁柱
    g.fillStyle = "#1e1512"; g.fillRect(XL, 24, XR - XL, 9); g.fillRect(128, -102, 8, TOP + 102); g.fillRect(272, -102, 8, 252);
    g.fillRect(-90, -102, 10, TOP + 102); g.fillRect(480, -102, 10, TOP + 102);
    g.fillStyle = "rgba(255,200,140,0.12)"; g.fillRect(XL, 24, XR - XL, 1.5);
    // 挂勺横杆
    g.strokeStyle = "#1a1210"; g.lineWidth = 2; g.beginPath(); g.moveTo(150, 52); g.lineTo(258, 52); g.stroke();
    // 架子坛子
    g.fillStyle = "#1e1512"; g.fillRect(150, 112, 108, 4);
    [[160, 12, "#7a4a2a"], [182, 9, "#3c4a56"], [204, 13, "#6a3a24"], [228, 10, "#4f5a3e"], [246, 8, "#7a4a2a"]].forEach(([x, r, c]) => {
      const jg = g.createLinearGradient(x - r, 0, x + r, 0); jg.addColorStop(0, rgb(mix(hexc(c), [0, 0, 0], 0.35))); jg.addColorStop(0.7, c); jg.addColorStop(1, rgb(mix(hexc(c), [255, 200, 150], 0.25)));
      g.fillStyle = jg; g.beginPath(); g.ellipse(x, 112 - r, r * 0.8, r, 0, 0, TAU); g.fill(); g.fillStyle = "#b83a2e"; g.fillRect(x - r * 0.45, 112 - r * 2 - 2, r * 0.9, 4);
    });
    // 传菜窗里的天空与远处屋顶（窗框在动态层画）
    const x0 = 14, y0 = 92, w = 104, h = 104;
    const sky = g.createLinearGradient(0, y0, 0, y0 + h);
    sky.addColorStop(0, "#36405e"); sky.addColorStop(0.55, "#d98d5c"); sky.addColorStop(1, "#7a5a52");
    g.fillStyle = sky; g.fillRect(x0, y0, w, h);
    g.fillStyle = "rgba(255,230,180,0.85)"; g.beginPath(); g.arc(x0 + 30, y0 + 64, 9, 0, TAU); g.fill();
    g.fillStyle = "rgba(40,36,48,0.72)";
    [[x0 - 6, 160, 40, 20], [x0 + 38, 150, 46, 30], [x0 + 84, 164, 40, 18]].forEach(([x, y, ww2, hh]) => {
      g.fillRect(x, y, ww2, hh); g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + ww2 + 4, y); g.lineTo(x + ww2 - 6, y - 7); g.lineTo(x + 6, y - 7); g.fill();
    });
    // 烟囱通到屋顶
    g.fillStyle = "#2a201c"; g.fillRect(352, YT, 22, 150 - YT);
    g.fillStyle = "rgba(255,170,100,0.06)"; g.fillRect(370, YT, 4, 150 - YT);
    gr = g.createLinearGradient(0, 60, 0, 176); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,0.35)");
    g.fillStyle = gr; g.fillRect(290, 60, 110, 116);
    // 砖灶
    g.fillStyle = "#6b4234"; g.fillRect(286, 176, 134, 80);
    for (let r = 0; r < 6; r++) { const y = 182 + r * 12;
      for (let c = -1; c < 7; c++) { const x = 286 + c * 22 + (r % 2) * 11; g.fillStyle = `rgba(${R() < 0.5 ? "0,0,0" : "255,180,140"},${0.04 + R() * 0.08})`; g.fillRect(Math.max(286, x + 1), y - 11, 20, 10); } }
    g.strokeStyle = "rgba(30,16,12,0.5)"; g.lineWidth = 1;
    for (let r = 0; r < 6; r++) { const y = 182 + r * 12; g.beginPath(); g.moveTo(286, y); g.lineTo(420, y); g.stroke();
      for (let c = 0; c < 7; c++) { const x = 286 + c * 22 + (r % 2) * 11; g.beginPath(); g.moveTo(x, y - 12); g.lineTo(x, y); g.stroke(); } }
    g.fillStyle = "#3a2620"; g.fillRect(282, 170, 138, 9);
    g.fillStyle = "rgba(255,200,150,0.18)"; g.fillRect(282, 170, 138, 1.2);
    const mx = 312, my = 232;
    g.fillStyle = "#140c0a"; g.beginPath(); g.moveTo(mx - 16, my + 18); g.lineTo(mx - 16, my); g.arc(mx, my, 16, Math.PI, TAU); g.lineTo(mx + 16, my + 18); g.closePath(); g.fill();
    // 柴火堆
    for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? "#5a3a22" : "#4a2e1a"; g.fillRect(346 + (i % 3) * 3, 232 + i * 4, 40, 4); g.fillStyle = "#c8a070"; g.beginPath(); g.arc(386 + (i % 3) * 3, 234 + i * 4, 2, 0, TAU); g.fill(); }
    // 地面（台子前往下）
    gr = g.createLinearGradient(0, H - 4, 0, YB); gr.addColorStop(0, "#2a1d16"); gr.addColorStop(0.3, "#1c1410"); gr.addColorStop(1, "#0c0807");
    g.fillStyle = gr; g.fillRect(XL, H - 4, XR - XL, YB - H + 4);
    g.strokeStyle = "rgba(0,0,0,0.45)"; g.lineWidth = 1.2;
    let y = H + 4, hh = 10;
    for (let r = 0; y < YB; r++) {
      g.beginPath(); g.moveTo(XL, y); g.lineTo(XR, y); g.stroke();
      const n = 12, step = (XR - XL) / n;
      for (let c = 0; c <= n; c++) { const x = XL + c * step + (r % 2) * step / 2, k1 = 1 + (y - H) / 260, k2 = 1 + (y + hh - H) / 260; g.beginPath(); g.moveTo(200 + (x - 200) * k1, y); g.lineTo(200 + (x - 200) * k2, y + hh); g.stroke(); }
      g.fillStyle = "rgba(255,200,150,0.035)"; g.fillRect(XL, y + 1, XR - XL, 1);
      y += hh; hh *= 1.28;
    }
    drawVat(g, 40, 378); drawBasket(g, 132, 356);
    // 台子正面
    gr = g.createLinearGradient(0, TOP + 6, 0, H);
    gr.addColorStop(0, "#5a3826"); gr.addColorStop(1, "#2e1d15");
    g.fillStyle = gr; g.fillRect(XL, TOP + 6, XR - XL, H - TOP - 6);
    g.strokeStyle = "rgba(20,10,6,0.45)"; g.lineWidth = 1;
    for (let x = XL + 26; x < XR; x += 46) { g.beginPath(); g.moveTo(x, TOP + 8); g.lineTo(x, H); g.stroke(); }
    g.strokeStyle = "rgba(255,200,140,0.08)"; for (let x = XL + 27; x < XR; x += 46) { g.beginPath(); g.moveTo(x, TOP + 8); g.lineTo(x, H); g.stroke(); }
    for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(20,10,6,${0.1 + R() * 0.15})`; g.lineWidth = 0.6; const x = XL + R() * (XR - XL), yy = TOP + 10 + R() * 58; g.beginPath(); g.moveTo(x, yy); g.quadraticCurveTo(x + 10, yy + 2, x + 20 + R() * 20, yy - 1); g.stroke(); }
    gr = g.createLinearGradient(0, TOP - 6, 0, TOP + 6);
    gr.addColorStop(0, "#a07048"); gr.addColorStop(1, "#6b4430");
    g.fillStyle = gr; g.fillRect(XL, TOP - 4, XR - XL, 10);
    g.fillStyle = "rgba(255,210,150,0.35)"; g.fillRect(XL, TOP - 4, XR - XL, 1.4);
    g.fillStyle = "rgba(0,0,0,0.4)"; g.fillRect(XL, H - 4, XR - XL, 4);
  }
  function drawVat(g, x, y) {
    const gr = g.createLinearGradient(x - 30, 0, x + 30, 0); gr.addColorStop(0, "#1c1814"); gr.addColorStop(0.65, "#4a3a2c"); gr.addColorStop(1, "#7a5a40");
    g.fillStyle = "rgba(0,0,0,0.35)"; g.beginPath(); g.ellipse(x, y + 2, 32, 6, 0, 0, TAU); g.fill();
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - 24, y - 50); g.quadraticCurveTo(x - 36, y - 20, x - 20, y); g.lineTo(x + 20, y); g.quadraticCurveTo(x + 36, y - 20, x + 24, y - 50); g.closePath(); g.fill();
    g.fillStyle = "#14100c"; g.beginPath(); g.ellipse(x, y - 50, 25, 6, 0, 0, TAU); g.fill();
    g.fillStyle = "rgba(120,150,170,0.25)"; g.beginPath(); g.ellipse(x, y - 49, 21, 4.2, 0, 0, TAU); g.fill();
    g.strokeStyle = "rgba(255,210,160,0.18)"; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 18, y - 42); g.quadraticCurveTo(x + 28, y - 22, x + 16, y - 6); g.stroke();
    g.fillStyle = "#6b4a2a"; g.fillRect(x - 30, y - 58, 44, 4);
  }
  function drawBasket(g, x, y) {
    g.fillStyle = "rgba(0,0,0,0.35)"; g.beginPath(); g.ellipse(x, y + 2, 26, 5, 0, 0, TAU); g.fill();
    [[-12, -26, "#4f8a42"], [0, -30, "#3f7a3a"], [12, -26, "#5a9a4a"], [-4, -22, "#b84a30"], [8, -22, "#c8b070"]].forEach(([dx, dy, c]) => { g.fillStyle = c; g.beginPath(); g.ellipse(x + dx, y + dy, 8, 7, 0, 0, TAU); g.fill(); });
    const gr = g.createLinearGradient(x - 24, 0, x + 24, 0); gr.addColorStop(0, "#5a3e1e"); gr.addColorStop(1, "#a07a40");
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - 24, y - 22); g.lineTo(x + 24, y - 22); g.lineTo(x + 18, y); g.lineTo(x - 18, y); g.closePath(); g.fill();
    g.strokeStyle = "rgba(40,24,10,0.6)"; g.lineWidth = 0.8;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x - 23 + i * 1.5, y - 17 + i * 5); g.lineTo(x + 23 - i * 1.5, y - 17 + i * 5); g.stroke(); }
    for (let i = -18; i <= 18; i += 6) { g.beginPath(); g.moveTo(x + i, y - 22); g.lineTo(x + i * 0.8, y); g.stroke(); }
  }
  function buildBg() {
    const sMin = Math.min(cssW / 400, (cssH * 0.3) / 330);
    const sMax = Math.min(cssW / 400, cssH / 330) * 1.08;
    const hx = cssW / 2 / sMin + 10;
    const x0 = Math.max(XL, Math.floor(200 - hx)), x1 = Math.min(XR, Math.ceil(200 + hx));
    const y0 = YT, y1 = YB;
    const res = Math.min(sMax * dpr, 4096 / (y1 - y0), 4096 / (x1 - x0));
    const c = bg || document.createElement("canvas");
    c.width = Math.ceil((x1 - x0) * res); c.height = Math.ceil((y1 - y0) * res);
    const g = c.getContext("2d");
    g.setTransform(res, 0, 0, res, -x0 * res, -y0 * res);
    drawStatic(g);
    bg = c; bgBox = { x0, y0, x1, y1 };
    // 后期：暗角 + 纸纹，按屏幕大小烤一张
    const p = post || document.createElement("canvas");
    p.width = cv.width; p.height = cv.height;
    const pg = p.getContext("2d");
    const v = pg.createRadialGradient(p.width / 2, p.height * 0.36, Math.min(p.width, p.height) * 0.32, p.width / 2, p.height * 0.42, Math.max(p.width, p.height) * 0.72);
    v.addColorStop(0, "rgba(10,6,4,0)"); v.addColorStop(0.7, "rgba(10,6,4,0.28)"); v.addColorStop(1, "rgba(10,6,4,0.7)");
    pg.fillStyle = v; pg.fillRect(0, 0, p.width, p.height);
    const gc0 = document.createElement("canvas"); gc0.width = gc0.height = 128;
    const gcx = gc0.getContext("2d"), id = gcx.createImageData(128, 128), rr = mulberry(5);
    for (let i = 0; i < id.data.length; i += 4) { const q = rr(); const l = q > 0.5 ? 255 : 30; id.data[i] = l; id.data[i + 1] = l * 0.94; id.data[i + 2] = l * 0.85; id.data[i + 3] = Math.abs(q - 0.5) * 2 * 22; }
    gcx.putImageData(id, 0, 0);
    pg.fillStyle = pg.createPattern(gc0, "repeat"); pg.fillRect(0, 0, p.width, p.height);
    post = p;
  }

  // ---------- 场景（动态部分） ----------
  const customers = [];
  let boss = null;
  function drawLights(g) {
    const fire = 0.8 + 0.2 * noise(T * 5) + fireBoost * 0.6;
    let gr = g.createRadialGradient(330, 205, 10, 330, 205, 290);
    gr.addColorStop(0, `rgba(255,150,70,${0.44 * fire})`); gr.addColorStop(0.5, `rgba(255,120,50,${0.12 * fire})`); gr.addColorStop(1, "rgba(255,120,50,0)");
    g.fillStyle = gr; g.fillRect(40, -90, 380, 340);
    gr = g.createRadialGradient(205, 40, 5, 205, 40, 150);
    gr.addColorStop(0, "rgba(255,214,150,0.26)"); gr.addColorStop(1, "rgba(255,214,150,0)");
    g.fillStyle = gr; g.fillRect(55, -110, 300, 300);
  }
  function drawBeams(g, dt) {
    g.save(); g.globalCompositeOperation = "lighter";
    let gr = g.createLinearGradient(200, -80, 250, 60);
    gr.addColorStop(0, "rgba(170,190,230,0.16)"); gr.addColorStop(1, "rgba(170,190,230,0)");
    g.fillStyle = gr; g.beginPath(); g.moveTo(160, -86); g.lineTo(242, -86); g.lineTo(300, 70); g.lineTo(200, 70); g.closePath(); g.fill();
    gr = g.createLinearGradient(118, 120, 220, 250);
    gr.addColorStop(0, "rgba(255,190,120,0.2)"); gr.addColorStop(1, "rgba(255,170,100,0)");
    g.fillStyle = gr; g.beginPath(); g.moveTo(116, 96); g.lineTo(118, 196); g.lineTo(196, 252); g.lineTo(250, 252); g.closePath(); g.fill();
    for (const m of motes) {
      m.u = (m.u + dt * 0.012 * m.s) % 1; m.ph += dt * m.s;
      let x, y;
      if (m.beam) { x = lerp(lerp(160, 242, m.v), lerp(200, 300, m.v), m.u); y = lerp(-86, 70, m.u) + Math.sin(m.ph) * 3; }
      else { x = lerp(lerp(118, 116, m.v), lerp(196, 250, m.v), m.u) + Math.sin(m.ph) * 3; y = lerp(lerp(196, 96, m.v), 252, m.u); }
      const tw = 0.5 + 0.5 * Math.sin(m.ph * 2.3);
      g.fillStyle = m.beam ? `rgba(200,215,255,${0.5 * tw})` : `rgba(255,220,160,${0.6 * tw})`;
      g.beginPath(); g.arc(x, y, 0.7 + m.s * 0.5, 0, TAU); g.fill();
    }
    g.restore();
  }
  function drawLanterns(g) {
    [[26, -100], [380, -100]].forEach(([x, y0], i) => {
      const sw = Math.sin(T * 0.9 + i * 2) * 0.05, len = 72;
      g.save(); g.translate(x, y0); g.rotate(sw);
      g.strokeStyle = "#140d0a"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, len - 14); g.stroke();
      const fl = 0.85 + 0.15 * noise(T * 4 + i * 9);
      const lg = g.createRadialGradient(0, len, 0, 0, len, 64); lg.addColorStop(0, `rgba(255,120,70,${0.36 * fl})`); lg.addColorStop(1, "rgba(255,120,70,0)");
      g.fillStyle = lg; g.fillRect(-64, len - 64, 128, 128);
      g.fillStyle = "#2a1a12"; g.fillRect(-6, len - 17, 12, 4); g.fillRect(-6, len + 13, 12, 4);
      const gr = g.createRadialGradient(-3, len - 3, 1, 0, len, 16); gr.addColorStop(0, `rgb(255,${190 * fl | 0},120)`); gr.addColorStop(0.6, "#d0402a"); gr.addColorStop(1, "#7a1c14");
      g.fillStyle = gr; g.beginPath(); g.ellipse(0, len, 13, 15, 0, 0, TAU); g.fill();
      g.strokeStyle = "rgba(60,10,6,0.5)"; g.lineWidth = 0.8; [3, 7, 11].forEach((rx) => { g.beginPath(); g.ellipse(0, len, rx, 15, 0, 0, TAU); g.stroke(); });
      g.strokeStyle = "#c9a646"; g.lineWidth = 0.8; for (let j = -3; j <= 3; j += 2) { g.beginPath(); g.moveTo(j, len + 17); g.lineTo(j + Math.sin(T * 2 + j) * 0.8, len + 30); g.stroke(); }
      g.restore();
    });
  }
  function drawUtensils(g) {
    [[160, 30, "ladle"], [182, 38, "spat"], [204, 26, "ladle"], [228, 34, "cleaver"], [248, 28, "spat"]].forEach(([x, len, kind], i) => {
      const sw = Math.sin(T * 1.2 + i) * 0.04;
      g.save(); g.translate(x, 52); g.rotate(sw);
      g.fillStyle = "#1a1210"; g.fillRect(-1, 0, 2, len);
      if (kind === "ladle") { g.beginPath(); g.ellipse(0, len + 4, 6, 5, 0, 0, TAU); g.fill(); g.fillStyle = "rgba(255,190,120,0.25)"; g.beginPath(); g.ellipse(2, len + 3, 2.5, 3, 0, 0, TAU); g.fill(); }
      else if (kind === "spat") { g.fillRect(-5, len, 10, 9); }
      else { g.fillRect(-7, len - 2, 14, 12); g.fillStyle = "rgba(220,220,230,0.35)"; g.fillRect(-7, len + 7, 14, 2); }
      g.restore();
    });
  }
  function drawHatch(g) {
    const x0 = 14, y0 = 92, w = 104, h = 104;
    g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
    g.fillStyle = "rgba(255,150,90,0.9)"; g.beginPath(); g.ellipse(x0 + 86, y0 + 26 + Math.sin(T) * 0.8, 5, 6.5, 0, 0, TAU); g.fill();
    const lg = g.createRadialGradient(x0 + 86, y0 + 26, 0, x0 + 86, y0 + 26, 22); lg.addColorStop(0, "rgba(255,160,90,0.45)"); lg.addColorStop(1, "rgba(255,160,90,0)");
    g.fillStyle = lg; g.fillRect(x0 + 60, y0, 52, 52);
    customers.forEach((f) => { f.update(1 / 60); f.draw(g, cam.s * dpr); });
    g.restore();
    g.strokeStyle = "#1e1512"; g.lineWidth = 6; g.strokeRect(x0, y0, w, h);
    g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y0 + 30); g.lineTo(x0 + w, y0 + 30); g.stroke();
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(x0 + (w / 4) * i, y0); g.lineTo(x0 + (w / 4) * i, y0 + 30); g.stroke(); }
    g.fillStyle = "#6b4a30"; g.fillRect(x0 - 8, y0 + h, w + 16, 7);
    g.fillStyle = "rgba(255,210,150,0.25)"; g.fillRect(x0 - 8, y0 + h, w + 16, 1.5);
    g.fillStyle = "#2b2a33"; g.fillRect(x0 + 24, y0 - 20, 56, 16);
    g.strokeStyle = "#c9a646"; g.lineWidth = 0.8; g.strokeRect(x0 + 26, y0 - 18, 52, 12);
    g.fillStyle = "#e8c66a"; g.font = `700 10px ${SERIF}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("传 菜", x0 + 52, y0 - 11.5);
  }
  function drawStove(g, dt) {
    const fire = 0.8 + 0.2 * noise(T * 7) + fireBoost;
    const mx = 312, my = 232;
    g.save(); g.globalCompositeOperation = "lighter";
    for (let i = 0; i < 7; i++) {
      const fx = mx - 12 + i * 4, fh = 10 + 9 * noise(T * 8 + i * 3) * fire;
      const gr = g.createLinearGradient(0, my + 16, 0, my + 16 - fh); gr.addColorStop(0, "rgba(255,190,80,0.95)"); gr.addColorStop(0.5, "rgba(255,120,40,0.6)"); gr.addColorStop(1, "rgba(255,60,20,0)");
      g.fillStyle = gr; g.beginPath(); g.moveTo(fx - 4, my + 16); g.quadraticCurveTo(fx - 3, my + 16 - fh * 0.6, fx + Math.sin(T * 9 + i) * 2, my + 16 - fh); g.quadraticCurveTo(fx + 3, my + 16 - fh * 0.6, fx + 4, my + 16); g.fill();
    }
    const gl = g.createRadialGradient(mx, my + 8, 0, mx, my + 8, 60); gl.addColorStop(0, `rgba(255,140,60,${0.4 * fire})`); gl.addColorStop(1, "rgba(255,120,50,0)");
    g.fillStyle = gl; g.fillRect(mx - 60, my - 52, 120, 120);
    const fl = g.createRadialGradient(mx, H + 20, 0, mx, H + 20, 120); fl.addColorStop(0, `rgba(255,130,60,${0.18 * fire})`); fl.addColorStop(1, "rgba(255,130,60,0)");
    g.fillStyle = fl; g.fillRect(mx - 120, H - 4, 240, 150);
    g.restore();
    if (Math.random() < dt * (3 + fireBoost * 30)) spark(mx, my + 4, 1, 30);
    // 蒸笼
    const bx = 300, by = 170;
    for (let i = 0; i < 3; i++) {
      const y = by - i * 9;
      const gr = g.createLinearGradient(bx - 15, 0, bx + 15, 0); gr.addColorStop(0, "#6a4a26"); gr.addColorStop(0.6, "#c09a5a"); gr.addColorStop(1, "#e8c890");
      g.fillStyle = gr; g.fillRect(bx - 15, y - 9, 30, 9);
      g.fillStyle = "rgba(60,36,14,0.55)"; g.fillRect(bx - 15, y - 2, 30, 1.2);
    }
    g.fillStyle = "#8a6a3a"; g.beginPath(); g.ellipse(bx, by - 27, 15, 3.5, 0, 0, TAU); g.fill();
    g.fillStyle = "#5a3e1e"; g.fillRect(bx - 2, by - 33, 4, 4);
    // 锅
    const wx = 344 + Math.sin(T * 40) * wokShake * 2, wy = 172;
    g.fillStyle = "#16141a"; g.beginPath(); g.ellipse(wx, wy, 32, 9, 0, 0, Math.PI); g.fill();
    g.beginPath(); g.ellipse(wx, wy, 32, 5, 0, 0, TAU); g.fillStyle = "#24222a"; g.fill();
    g.strokeStyle = `rgba(255,180,110,${0.35 + 0.2 * Math.min(1, fire)})`; g.lineWidth = 1; g.beginPath(); g.ellipse(wx, wy, 32, 5, 0, Math.PI * 1.05, Math.PI * 1.6); g.stroke();
    g.strokeStyle = "#16141a"; g.lineWidth = 3; g.beginPath(); g.moveTo(wx + 31, wy - 1); g.lineTo(wx + 48, wy - 8); g.stroke();
    if (fireBoost > 0.05) {
      g.save(); g.globalCompositeOperation = "lighter";
      for (let i = 0; i < 9; i++) {
        const fx = wx - 28 + i * 7, fh = (18 + 26 * noise(T * 10 + i)) * fireBoost;
        const gr = g.createLinearGradient(0, wy, 0, wy - fh); gr.addColorStop(0, "rgba(255,190,80,0.85)"); gr.addColorStop(1, "rgba(255,90,30,0)");
        g.fillStyle = gr; g.beginPath(); g.moveTo(fx - 5, wy); g.quadraticCurveTo(fx, wy - fh * 0.7, fx + Math.sin(T * 12 + i) * 3, wy - fh); g.quadraticCurveTo(fx + 2, wy - fh * 0.5, fx + 5, wy); g.fill();
      }
      g.restore();
    }
    steamT += dt;
    if (steamT > 0.11) {
      steamT = 0;
      puff(bx + (Math.random() - 0.5) * 18, by - 30, 1, [236, 232, 226], { vy: 20, r: 5, a: 0.22, life: 2.2, spread: 6, dx: -3 });
      if (Math.random() < 0.5) puff(wx + (Math.random() - 0.5) * 40, wy - 4, 1, [220, 214, 206], { vy: 16, r: 4, a: 0.14, life: 1.8 });
    }
  }
  function drawBelt(g) {
    // 竹制传送带：把食材从左边送进来
    const x0 = -230, x1 = 186, y = TOP - 3;
    g.fillStyle = "#2a1a10"; g.fillRect(x0, y - 2, x1 - x0, 7);
    g.save(); g.beginPath(); g.rect(x0, y - 4, x1 - x0, 9); g.clip();
    for (let x = x0 - 10 + (((beltX % 10) + 10) % 10); x < x1; x += 10) {
      g.fillStyle = "#a8844e"; g.fillRect(x, y - 3.5, 8.4, 4);
      g.fillStyle = "rgba(255,230,170,0.35)"; g.fillRect(x, y - 3.5, 8.4, 0.9);
    }
    g.restore();
    g.fillStyle = "#1a0f08"; g.fillRect(x0, y + 0.5, x1 - x0, 3);
    const rx = x1 - 3;
    g.fillStyle = "#3a2a1a"; g.beginPath(); g.arc(rx, y + 1, 4, 0, TAU); g.fill();
    g.save(); g.translate(rx, y + 1); g.rotate(beltX / 4); g.strokeStyle = "#c9a646"; g.lineWidth = 1; g.beginPath(); g.moveTo(-3, 0); g.lineTo(3, 0); g.stroke(); g.restore();
  }
  function drawBucket(g) {
    const x = 280, y = 318;
    const gr = g.createLinearGradient(x - 22, 0, x + 22, 0); gr.addColorStop(0, "#2e1d14"); gr.addColorStop(0.7, "#5a3a28"); gr.addColorStop(1, "#8a5a3a");
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - 22, y - 42); g.lineTo(x + 22, y - 42); g.lineTo(x + 18, y); g.lineTo(x - 18, y); g.closePath(); g.fill();
    g.strokeStyle = "rgba(20,10,6,0.5)"; g.lineWidth = 1; for (let i = -16; i <= 16; i += 8) { g.beginPath(); g.moveTo(x + i, y - 42); g.lineTo(x + i * 0.85, y); g.stroke(); }
    g.fillStyle = "#1e1512"; g.fillRect(x - 21, y - 34, 42, 3.5); g.fillRect(x - 19.5, y - 12, 39, 3.5);
    g.fillStyle = "#140c0a"; g.beginPath(); g.ellipse(x, y - 42, 22, 5, 0, 0, TAU); g.fill();
  }

  // ---------- 主循环 ----------
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now; T += dt;
    if (!bg) return;
    stepAnims(dt);
    const tg = camTarget();
    if (!cam.init) { Object.assign(cam, tg); cam.init = true; }
    const kk = 1 - Math.exp(-dt * 6);
    cam.s = lerp(cam.s, tg.s, kk); cam.sx = lerp(cam.sx, tg.sx, kk); cam.sy = lerp(cam.sy, tg.sy, kk);
    bot.bob = Math.sin(T * 2) * 1.2;
    if (bot.stuck > 0) {
      bot.stuck -= dt; bot.gear += Math.sin(T * 40) * dt * 6; bot.wob = Math.sin(T * 18) * 0.09;
      if (Math.random() < dt * 22) { const side = Math.random() < 0.5 ? -1 : 1; puff(bot.x + side * 22, TOP - 118 + bot.bob, 1, [240, 236, 228], { vy: 30, r: 4, a: 0.55, dx: side * 26, life: 0.9 }); }
    } else { bot.gear += dt * (bot.eye === "think" ? 6 : 1.2); bot.wob *= 0.9; }
    if (Math.random() < dt * 0.4) bot.blink = 0.12; bot.blink = Math.max(0, bot.blink - dt);
    fireBoost = Math.max(0, fireBoost - dt * 0.9); wokShake = Math.max(0, wokShake - dt * 1.5);
    if (Math.random() < dt * 0.8) puff(bot.x - 23, TOP - 106 + bot.bob, 1, [220, 214, 205], { vy: 18, r: 3, a: 0.3 });
    let bv = 0; items.forEach((it) => { if (it.queued) { const dx = it.x - (it.px == null ? it.x : it.px); if (Math.abs(dx) > Math.abs(bv)) bv = dx; } it.px = it.x; });
    beltX += bv;

    const g = ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = "#100a08"; g.fillRect(0, 0, cv.width, cv.height);
    worldTransform(g);
    g.drawImage(bg, bgBox.x0, bgBox.y0, bgBox.x1 - bgBox.x0, bgBox.y1 - bgBox.y0);
    drawLights(g);
    drawLanterns(g);
    drawUtensils(g);
    drawHatch(g);
    drawBotShadow(g);
    drawStove(g, dt);
    drawParts(g, dt, false);
    drawBot(g);
    items.forEach((it) => { if (it.layer === "back") drawItem(g, it); });
    drawBelt(g);
    items.forEach((it) => { if (it.layer === "front" && it !== bot.held) drawItem(g, it); });
    items.forEach((it) => { if (it.layer === "bucket") drawItem(g, it); });
    drawBucket(g);
    if (boss) {
      const lg = g.createRadialGradient(boss.x, 250, 4, boss.x, 250, 70);
      lg.addColorStop(0, "rgba(255,196,130,0.28)"); lg.addColorStop(1, "rgba(255,196,130,0)");
      g.fillStyle = lg; g.fillRect(boss.x - 70, 180, 140, 140);
      boss.update(dt); boss.draw(g, cam.s * dpr);
    }
    if (bot.held) drawItem(g, bot.held);
    drawBeams(g, dt);
    g.save(); g.globalCompositeOperation = "lighter"; drawParts(g, dt, true); drawSparks(g, dt); g.restore();
    drawSplats(g, dt);
    drawSeals(g, dt);
    drawReacts(g, dt);
    drawThought(g, dt);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (post) g.drawImage(post, 0, 0);
  }
  function resize() {
    if (!cv) return;
    const r = cv.getBoundingClientRect(); if (!r.width || !r.height) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (w === cv.width && h === cv.height && bg) return;
    cssW = r.width; cssH = r.height;
    cv.width = w; cv.height = h;
    buildBg();
  }

  // ---------- 动作 ----------
  const SLOT = (i) => 166 - i * 38;
  const PICK = [204, TOP - 2];
  const STATION = { serve: { rx: 158, tx: 74, ty: 194 }, fry: { rx: 296, tx: 342, ty: 160 }, trash: { rx: 246, tx: 280, ty: 268 } };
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
    bot.eye = "think";
    bot.slip = { text: res.rule >= 0 ? `第${res.rule + 1}条` : "？", sub: res.rule >= 0 ? res.label || "" : "", none: res.rule < 0, t: 0 };
    await sleep(520);
    if (gone()) return;
    if (res.act === null) {
      bot.eye = "err"; bot.stuck = 1.4 / Math.max(1, speed * 0.7);
      for (let i = 0; i < 8; i++) { bot.shake = i % 2 ? -2.5 : 2.5; bot.hop = i % 4 === 1 ? 3 : 0; await sleep(70); }
      bot.shake = 0; bot.hop = 0;
      puff(bot.x, TOP - 140, 6, [240, 236, 228], { vy: 30, r: 7, a: 0.5, spread: 30 });
      seal(bot.x + 40, TOP - 118, "卡", "#60348c", true);
      await sleep(560);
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
      setTimeout(() => { if (c) { c.act(ok ? "bow" : "shake"); react(c, ok); } tween(it, "a", 0, 600); }, 500 / speed);
    } else if (res.act === "fry") {
      it.layer = "back";
      fireBoost = 1; wokShake = 1; spark(342, 166, 10, 60);
      const done = it.kind === "veg" || ((it.kind === "meat" || it.kind === "fish") && it.temp >= 70);
      tween(it, "y", 172, 220).then(() => tween(it, "a", 0, 500));
      if (done || it.bad || it.kind === "mush") { tween(it, "burnt", 1, 500); puff(342, 160, 8, [40, 34, 30], { vy: 30, r: 7, a: 0.55, spread: 40 }); }
      else puff(342, 162, 7, [235, 230, 222], { vy: 34, r: 6, a: 0.45, spread: 40 });
      puff(342, 168, 6, [255, 170, 80], { vy: 40, r: 5, a: 0.5, spread: 50, add: true, life: 0.6 });
    } else {
      it.layer = "bucket";
      tween(it, "y", 300, 300, (u) => u * u).then(() => tween(it, "a", 0, 200));
      puff(280, 276, 3, [120, 100, 80], { vy: 14, r: 4, a: 0.3, spread: 20 });
    }
    if (ok) seal(st.tx, st.ty - 40, "对", "#b83a2e");
    else { splat(st.tx, st.ty - 34); seal(st.tx + 16, st.ty - 54, "错", "#60348c"); }
    bot.eye = ok ? "ok" : "err";
    if (ok) tween(bot, "hop", 4, 120).then(() => tween(bot, "hop", 0, 180));
    await sleep(260);
    if (gone()) return;
    await Promise.all([relax(320), tween(bot, "x", 200, 480), tween(bot, "tilt", 0, 400)]);
    if (gone()) return;
    bot.eye = "idle";
  }

  function drawRobotAt(g, sc, cx, cy, w, h) {
    const keep = { x: bot.x, bob: bot.bob, armW: bot.armW, eye: bot.eye, slip: bot.slip, held: bot.held, tilt: bot.tilt, shake: bot.shake, hop: bot.hop, wob: bot.wob };
    Object.assign(bot, { x: 200, bob: 0, armW: 0, eye: "ok", slip: null, held: null, tilt: 0, shake: 0, hop: 0, wob: 0 });
    g.setTransform(sc, 0, 0, sc, w / 2 - cx * sc, h / 2 - cy * sc);
    drawBot(g);
    Object.assign(bot, keep);
  }
  const iconCache = {};
  const Kitchen = {
    init(canvas) {
      cv = canvas; ctx = cv.getContext("2d");
      resize(); window.addEventListener("resize", resize);
      if (window.ResizeObserver) new ResizeObserver(resize).observe(cv);
      ["youth", "teacher", "uncle"].forEach((key, i) => customers.push(new Fig(key, { x: 36 + i * 34, y: 232, s: 0.5, dir: i === 2 ? -1 : 1, fogMix: 0.3, rim: true })));
      requestAnimationFrame(frame);
    },
    resize,
    // 界面告诉镜头：上面被挡多少、下面被挡多少（CSS 像素），以及推近多少
    setView(v) { Object.assign(view, v); },
    set speed(v) { speed = v; },
    get speed() { return speed; },
    load(list, withTemp) {
      showTemp = !!withTemp;
      items = list.map((x, i) => {
        const to = i < 4 ? SLOT(i) : -40;
        const it = { kind: x.kind, bad: x.bad, temp: x.temp, x: to - 240, y: TOP - 2, a: 1, queued: true, layer: "front" };
        tween(it, "x", to, 700 + i * 60, (u) => 1 - Math.pow(1 - u, 3));
        return it;
      });
    },
    clear() { gen++; anims.splice(0).forEach((a) => a.res()); bot.armW = 0; bot.tilt = 0; bot.shake = 0; bot.grip = 1; bot.hop = 0; bot.stuck = 0; items = []; bot.held = null; bot.slip = null; bot.eye = "idle"; bot.x = 200; },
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
      seal(b.x - 4, 210, "破", "#b83a2e", true);
      await b.act("bow");
      b.walkTo(440).then(() => { if (boss === b) boss = null; });
    },
    cheer(ok) {
      customers.forEach((c, i) => setTimeout(() => { c.act(ok ? "bow" : "shake"); react(c, ok); }, i * 150));
      bot.eye = ok ? "ok" : "err";
      if (ok) { fireBoost = 0.6; spark(312, 236, 16, 50); }
      else bot.stuck = 0.8;
    },
    robotPortrait(w = 140, h = 190) {
      const c = document.createElement("canvas"); c.width = w * 2; c.height = h * 2;
      drawRobotAt(c.getContext("2d"), 1.7, 196, TOP - 70, w * 2, h * 2);
      return c.toDataURL();
    },
    // 对话框头像：机关人的头和肩
    robotFace(size = 64) {
      const c = document.createElement("canvas"); c.width = c.height = size * 2;
      drawRobotAt(c.getContext("2d"), (size * 2) / 62, 200, TOP - 114, size * 2, size * 2);
      return c.toDataURL();
    },
    // 界面上的食材小图
    foodIcon(x) {
      const key = x.kind + (x.bad ? "1" : "0");
      if (iconCache[key]) return iconCache[key];
      const c = document.createElement("canvas"); c.width = 88; c.height = 76;
      const g = c.getContext("2d"); g.setTransform(2, 0, 0, 2, 42, 64);
      drawFood(g, { kind: x.kind, bad: x.bad }, 0.6);
      return (iconCache[key] = c.toDataURL());
    },
  };
  window.Kitchen = Kitchen;
})();
