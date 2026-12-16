/* 水墨剪影人物库：骨骼步态、轮廓光、衣摆/道具物理、身体语言。
   由各游戏的场景脚本调用：Ink.Fig、Ink.LOOKS（可扩充）、Ink.setEnv()、Ink.portrait()。 */
(() => {
  "use strict";
  const TAU = Math.PI * 2;
  const G = 0;
  // ---------- 小工具 ----------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t * t * (3 - 2 * t);
  const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const frac = (x) => x - Math.floor(x);
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  function mulberry(seed) {
    return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const hash = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x) => { const i = Math.floor(x), f = x - i; return lerp(hash(i), hash(i + 1), ease(f)); };
  const ridge = (x) => { let v = 0, a = 1, f = 1, n = 0;
    for (let o = 0; o < 4; o++) { v += a * (1 - Math.abs(noise(x * f) * 2 - 1)); n += a; a *= 0.5; f *= 2.1; }
    return Math.pow(v / n, 1.6); };

  // 光照与色调（由游戏设置）
  const env = { ink: [43, 42, 51], fog: [236, 228, 208], rim: [255, 238, 200], rimA: 0, lx: -0.7, ly: -0.7, shadowA: 0.22, wet: 0 };
  function setEnv(o) { for (const key in o) env[key] = typeof o[key] === "string" ? hex(o[key]) : o[key]; }

  // ================= 人物 =================
  function ik(ax, ay, tx, ty, l1, l2, bend) {
    let dx = tx - ax, dy2 = ty - ay; let d = Math.hypot(dx, dy2) || 0.001; const m = l1 + l2 - 0.01;
    if (d > m) { dx *= m / d; dy2 *= m / d; d = m; }
    const th = Math.atan2(dy2, dx);
    const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const an = th - bend * a;
    return { ex: ax + Math.cos(an) * l1, ey: ay + Math.sin(an) * l1, hx: ax + dx, hy: ay + dy2 };
  }
  function xAtY(pts, y) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      if ((y >= y1 && y <= y2) || (y <= y1 && y >= y2)) return lerp(x1, x2, (y - y1) / ((y2 - y1) || 1e-6));
    }
    return pts[pts.length - 1][0];
  }

  // 造型：robe 长衫/短打，hat 头饰，prop 手持物
  const LOOKS = {
    farmer: { robe: "short", hat: "straw", prop: "pole" },
    bride: { robe: "long", slim: true, hat: "crown", prop: "roundfan", stride: 84 },
    washer: { robe: "short", slim: true, hat: "bun", prop: "tub" },
    melon: { robe: "short", hat: "towel", prop: "melon" },
    opera: { robe: "long", hat: "pheasant", prop: null },
    kite: { robe: "short", hat: "boy", prop: "kite" },
    mason: { robe: "short", hat: "wrap", prop: "bricks" },
    scholar: { robe: "long", hat: "cap", prop: "book" },
    elder: { robe: "long", hat: "round", prop: "cane", beard: true, stride: 86 },
    gambler: { robe: "long", hat: "round", prop: "foldfan", boss: true },
    tiny: { robe: "long", slim: true, hat: "flower", prop: "parasol", boss: true, stride: 88 },
    allin: { robe: "long", fat: true, hat: "round", prop: "abacus", boss: true },
    apprentice: { robe: "short", hat: "boy", prop: "book" },
    youth: { robe: "short", hat: "towel", prop: null },
    granny: { robe: "long", slim: true, hat: "bun", prop: "cane", stoop: 0.16, stride: 70 },
    boy: { robe: "short", hat: "boy", prop: null },
    auntie: { robe: "short", slim: true, hat: "bun", prop: "tub" },
    grandpa: { robe: "long", hat: "round", prop: "cane", beard: true, stoop: 0.12, stride: 76 },
    uncle: { robe: "short", hat: "round", prop: null, beard: true },
    teacher: { robe: "long", slim: true, hat: "bun", prop: "book" },
    bro: { robe: "short", hat: "wrap", prop: null },
    girl: { robe: "long", slim: true, hat: "flower", prop: null },
    cook: { robe: "short", fat: true, hat: "chef", prop: null },
    b_literal: { robe: "long", hat: "round", beard: true, prop: null, boss: true },
    b_order: { robe: "long", hat: "cap", prop: "foldfan", boss: true },
    b_default: { robe: "long", fat: true, hat: "round", prop: "cane", boss: true, stride: 80 },
    b_boundary: { robe: "long", slim: true, hat: "flower", prop: "roundfan", boss: true },
    keeper: { robe: "long", hat: "cap", prop: null },
  };

  // 身体语言
  const GEST = {
    bow: { dur: 1.3, f(a, g, e) { g.lean += 0.34 * e; g.hy += 1.5 * e; const w = clamp(e * 1.8, 0, 1); g.hand[0] = { x: 15, y: 13, w }; g.hand[1] = { x: 12, y: 14, w }; } },
    shake: { dur: 1.15, f(a, g, e) { g.hx += Math.sin(a.t * 21) * 1.9 * e; g.lean -= 0.06 * e; g.hand[0] = { x: 17 + 7 * Math.sin(a.t * 12), y: -3, w: e }; } },
    shock: { dur: 0.85, f(a, g, e) { const j = a.t < 0.36 ? Math.sin((Math.PI * a.t) / 0.36) : 0; g.hipY -= 8 * j; g.lean -= 0.13 * e; g.hand[0] = { x: 11, y: -24, w: e }; g.hand[1] = { x: -3, y: -21, w: e }; } },
    point: { hold: true, f(a, g, e) { g.lean += 0.07 * e; g.hand[0] = { x: 31, y: -5, w: e }; } },
    stamp: { dur: 0.85, f(a, g) {
      const K = [[0, 8, 22], [0.28, 13, -18], [0.38, 27, 30], [0.62, 27, 30], [0.85, 8, 22]];
      let i = 0; while (i < K.length - 2 && a.t > K[i + 1][0]) i++;
      const [t0, x0, y0] = K[i], [t1, x1, y1] = K[i + 1]; const u = clamp((a.t - t0) / (t1 - t0), 0, 1), e = ease(u);
      const w = a.t < 0.1 ? a.t / 0.1 : a.t > 0.75 ? Math.max(0, (0.85 - a.t) / 0.1) : 1;
      g.hand[0] = { x: lerp(x0, x1, e), y: lerp(y0, y1, e), w }; g.lean += 0.1 * w * (a.t > 0.3 ? 1 : 0.4);
      if (!a.hit && a.t >= 0.38) { a.hit = true; a.onHit && a.onHit(); }
    } },
  };

  const BUSY = { pole: [1, 1], melon: [1, 1], bricks: [1, 1], abacus: [1, 1], parasol: [1, 0], roundfan: [1, 0],
    foldfan: [1, 0], cane: [1, 0], kite: [1, 0], tub: [0, 1], book: [0, 1] };

  class Fig {
    constructor(look, opts) {
      const L = LOOKS[look] || LOOKS.farmer;
      Object.assign(this, { key: look, look: L, x: -60, y: G, s: 0.86, dir: 1, faceS: 1, faceFrom: 1, faceT: 1, v: 0,
        vmax: 100, stride: L.stride || 100, Le: 100, phase: Math.random(), amp: 0, t: Math.random() * 10, target: null,
        hemF: 9, hemB: -11, hvF: 0, hvB: 0, th: [0, 0], om: [0, 0], lastV: 0, fogMix: 0, rim: true,
        ribbon: 0, ribbonV: 0, kx: 0, kvx: 0, acts: [], layer: "street", dead: false, wisps: [] }, opts || {});
      if (opts && opts.dir) this.faceS = opts.dir;
      this.cv = document.createElement("canvas");
      this.c = this.cv.getContext("2d");
      this.pose(0, 0);
    }
    async walkTo(x, speed) {
      if (speed) this.vmax = speed;
      const d = Math.sign(x - this.x) || this.dir;
      if (d !== this.dir) await this.turn(d);
      if (this.dead) return;
      return new Promise((r) => { this.target = x; this.res = r; });
    }
    turn(d) {
      return new Promise((r) => {
        if (d === this.dir) return r();
        this.dir = d; this.faceFrom = this.faceS; this.faceT = 0; this.turnRes = r;
      });
    }
    face(d) { return this.turn(d); }
    act(name, opts = {}) {
      const def = GEST[name]; if (!def) return Promise.resolve();
      this.acts = this.acts.filter((a) => a.name !== name);
      return new Promise((res) => this.acts.push({ name, def, t: 0, rt: 0, release: false, res, onHit: opts.onHit }));
    }
    release(name) { this.acts.forEach((a) => { if (a.name === name) a.release = true; }); }
    remove() { this.dead = true; if (this.res) { const r = this.res; this.res = null; r(); } }
    update(dt) {
      this.t += dt;
      if (this.faceT < 1) {
        this.faceT = Math.min(1, this.faceT + dt / 0.34);
        this.faceS = lerp(this.faceFrom, this.dir, easeIO(this.faceT));
        if (this.faceT >= 1 && this.turnRes) { const r = this.turnRes; this.turnRes = null; r(); }
      }
      let vt = 0, dist = 0;
      if (this.target != null && this.faceT >= 1) {
        dist = (this.target - this.x) * this.dir;
        if (dist > 0.2) vt = Math.min(this.vmax, Math.sqrt(2 * 150 * dist));
        else this.target = null;
      }
      this.v += (vt - this.v) * Math.min(1, dt * (vt > this.v ? 3 : 8));
      if (this.target == null && this.v < 0.6) this.v = 0;
      let dx = this.v * dt;
      if (this.target != null) dx = Math.min(dx, Math.max(0, dist));
      this.x += dx * this.dir;
      if (this.target == null && this.v === 0 && this.res) { const r = this.res; this.res = null; r(); }

      const sp = this.v / this.vmax;
      this.Le = this.stride * clamp(sp, 0.32, 1);
      this.phase += dx / this.s / this.Le;
      this.amp += (clamp(sp / 0.35, 0, 1) - this.amp) * Math.min(1, dt * 6);

      for (const a of this.acts) { a.t += dt; if (a.release) a.rt += dt; }
      this.acts = this.acts.filter((a) => {
        const done = a.def.hold ? a.release && a.rt >= 0.3 : a.t >= a.def.dur;
        if (done) a.res();
        return !done;
      });
      const acc = (this.v - this.lastV) / Math.max(dt, 1e-4); this.lastV = this.v;
      this.pose(dt, acc / this.s);
      if (this.look.boss || this.possessed) this.stepWisps(dt);
    }
    gest() {
      const g = { lean: 0, hipY: 0, hx: 0, hy: 0, hand: [null, null] };
      for (const a of this.acts) {
        let e;
        if (a.def.hold) e = ease(clamp(a.t / 0.3, 0, 1)) * (a.release ? 1 - ease(clamp(a.rt / 0.3, 0, 1)) : 1);
        else e = Math.pow(Math.sin(Math.PI * clamp(a.t / a.def.dur, 0, 1)), 0.6);
        a.def.f(a, g, e);
      }
      return g;
    }
    pose(dt, accU) {
      const a = this.amp, ph = this.phase, L = this.Le, t = this.t, lk = this.look;
      const gs = this.gest();
      const bob = 1.8 * a * Math.cos(TAU * 2 * (ph - 0.3));
      const breathe = Math.sin(t * 1.7) * (1 - a);
      const sway = Math.sin(t * 0.55) * 1.4 * (1 - a);
      const P = { bob, breathe };
      P.hip = [sway, -72 + bob + breathe * 0.25 + gs.hipY];
      P.feet = []; P.knees = []; P.pitch = [];
      for (let i = 0; i < 2; i++) {
        const s = frac(ph + i * 0.5);
        let rx, ry = 0, pitch = 0;
        if (s < 0.6) {
          rx = L * (0.3 - s);
          if (s < 0.1) pitch = -0.22 * (1 - s / 0.1);
          else if (s > 0.44) pitch = 0.5 * ((s - 0.44) / 0.16);
        } else {
          const u = (s - 0.6) / 0.4;
          rx = -0.3 * L + L * ease(u) - 0.4 * L * u;
          ry = -(5 + L * 0.04) * Math.sin(Math.PI * u);
          pitch = lerp(0.5, -0.22, ease(u));
        }
        const stand = i === 0 ? 4 : -5;
        let ax = lerp(stand, rx, a), ay = -4 + ry * a; pitch *= a;
        if (pitch > 0 && ry === 0) {
          const px = ax + 11;
          ax = px - 11 * Math.cos(pitch) + 4 * Math.sin(pitch);
          ay = -11 * Math.sin(pitch) - 4 * Math.cos(pitch);
        }
        const j = ik(P.hip[0] + (i ? -2 : 2), P.hip[1], ax, ay - (gs.hipY < 0 ? -gs.hipY * 0.6 : 0), 35, 34, 1);
        P.knees.push([j.ex, j.ey]); P.feet.push([j.hx, j.hy]); P.pitch.push(pitch);
      }
      const lean = 0.035 + 0.06 * a + gs.lean + (lk.stoop || 0);
      P.neck = [P.hip[0] + Math.sin(lean) * 45, P.hip[1] - Math.cos(lean) * 45 + breathe * 0.5];
      const nod = Math.sin(t * 0.9) * 0.6 * (1 - a);
      P.head = [P.neck[0] + 3.5 + Math.sin(lean) * 4 + gs.hx, P.neck[1] - 13 + 0.8 * a * Math.cos(TAU * 2 * (ph - 0.38)) + nod + gs.hy];
      P.sh = [P.neck[0] - 1, P.neck[1] + 6];

      P.arms = [];
      for (let j = 0; j < 2; j++) {
        const sw = 0.4 * a * Math.cos(TAU * (ph + (j === 0 ? 0.5 : 0))) + (1 - a) * (0.05 + 0.025 * Math.sin(t * 1.1 + j));
        const bend = 0.22 + 0.4 * Math.max(0, sw) + (1 - a) * 0.05;
        const a1 = Math.PI / 2 - sw - lean * 0.5, a2 = a1 - bend;
        const ex = P.sh[0] + Math.cos(a1) * 25, ey = P.sh[1] + Math.sin(a1) * 25;
        P.arms.push({ ex, ey, hx: ex + Math.cos(a2) * 23, hy: ey + Math.sin(a2) * 23 });
      }
      const hold = (j, tx, ty, bend = -1) => { const r = ik(P.sh[0], P.sh[1], tx, ty, 25, 23, bend); P.arms[j] = r; };
      const [nx, ny] = P.neck;
      switch (lk.prop) {
        case "pole": {
          const py = P.sh[1] - 4;
          P.pole = { y: py, x1: P.sh[0] - 50, x2: P.sh[0] + 50, sag: 2 + 3 * a * Math.cos(TAU * 2 * (ph - 0.1)) };
          hold(0, P.sh[0] + 20, py + 1); hold(1, P.sh[0] - 20, py + 1, 1);
          for (let i = 0; i < 2; i++) {
            const l = 40, g = 860;
            const f = -(g / l) * Math.sin(this.th[i]) - (accU / l) * Math.cos(this.th[i]) - 2.2 * this.om[i] + 9 * a * Math.sin(TAU * 2 * ph + i);
            this.om[i] += f * dt; this.th[i] += this.om[i] * dt;
          }
          break;
        }
        case "parasol": {
          const hx = nx + 10, hy = ny + 18; hold(0, hx, hy);
          P.umb = { bx: hx + 1, by: hy + 6, tx: hx - 26, ty: P.head[1] - 22, tilt: -0.55 + 0.03 * Math.sin(t * 1.3), R: 34, col: ["#e7a5b5", "#a8506a"] };
          break;
        }
        case "roundfan": hold(0, nx + 12, ny + 14); P.fan = { kind: "round" }; break;
        case "foldfan": hold(0, P.sh[0] + 17, P.sh[1] + 3 + Math.sin(t * 5) * 3); P.fan = { kind: "fold", ang: -0.6 + Math.sin(t * 5) * 0.25 }; break;
        case "tub": hold(1, P.hip[0] + 16, P.hip[1] - 4, 1); P.tub = true; break;
        case "melon": hold(0, nx + 15, ny + 24); hold(1, nx + 11, ny + 26); P.melon = [nx + 17, ny + 21]; break;
        case "bricks": hold(0, nx + 14, ny + 26); hold(1, nx + 10, ny + 28); P.bricks = [nx + 15, ny + 22]; break;
        case "abacus": hold(0, nx + 18, ny + 22); hold(1, nx + 12, ny + 24); P.abacus = [nx + 20, ny + 18]; break;
        case "book": hold(1, P.sh[0] + 6, P.sh[1] + 22, 1); P.book = true; break;
        case "cane": {
          const hx = P.sh[0] + 18 + 6 * a * Math.cos(TAU * (ph + 0.5)), hy = P.hip[1] + 2;
          hold(0, hx, hy); P.cane = [hx, hy];
          break;
        }
        case "kite": {
          hold(0, P.sh[0] + 16, P.sh[1] - 12);
          const tx = -30 - this.v / this.s * 0.25, f = (tx - this.kx) * 40 - this.kvx * 5;
          this.kvx += f * dt; this.kx += this.kvx * dt;
          P.kite = { x: P.sh[0] + 6 + this.kx, y: P.sh[1] - 62 + Math.sin(t * 1.6) * 4, a: 0.25 + Math.sin(t * 1.2) * 0.12 };
          break;
        }
      }
      // 手势覆盖手臂（手里拿着东西的那只手不动，免得东西悬空）
      const busy = BUSY[lk.prop] || [0, 0];
      for (let j = 0; j < 2; j++) {
        const o = gs.hand[j]; if (!o || o.w <= 0.001 || busy[j]) continue;
        const cur = P.arms[j];
        hold(j, lerp(cur.hx, P.sh[0] + o.x, o.w), lerp(cur.hy, P.sh[1] + o.y, o.w));
      }

      // 衣摆弹簧
      const long = lk.robe === "long";
      P.hemY = long ? -15 : P.hip[1] + 17;
      const legX = (i) => xAtY([P.hip, P.knees[i], P.feet[i]], P.hemY);
      const fx = Math.max(legX(0), legX(1)), bx = Math.min(legX(0), legX(1));
      const fat = lk.fat ? 4 : 0;
      const tf = fx + (long ? (lk.slim ? 10 : 12) : 9) + fat, tb = bx - (long ? (lk.slim ? 11 : 13) : 9) - fat;
      if (dt > 0) {
        this.hvF += ((tf - this.hemF) * 230 - this.hvF * 15) * dt; this.hemF += this.hvF * dt;
        this.hvB += ((tb - this.hemB) * 230 - this.hvB * 15) * dt; this.hemB += this.hvB * dt;
        const rt = clamp(-0.25 - (this.v / this.s) * 0.008 - 0.12 * a * Math.sin(TAU * 2 * ph), -1.2, 0.2);
        this.ribbonV += ((rt - this.ribbon) * 60 - this.ribbonV * 7) * dt; this.ribbon += this.ribbonV * dt;
      } else { this.hemF = tf; this.hemB = tb; }
      P.hemF = this.hemF; P.hemB = this.hemB;
      this.P = P;
    }

    // 剪影（单色）
    shape(c, col, far) {
      const P = this.P, lk = this.look;
      c.lineCap = "round"; c.lineJoin = "round";
      const leg = (i, w1, w2) => {
        const [hx, hy] = P.hip, [kx, ky] = P.knees[i], [fx, fy] = P.feet[i];
        c.lineWidth = w1; c.beginPath(); c.moveTo(hx + (i ? -2 : 2), hy); c.lineTo(kx, ky); c.stroke();
        c.lineWidth = w2; c.beginPath(); c.moveTo(kx, ky); c.lineTo(fx, fy); c.stroke();
        c.save(); c.translate(fx, fy); c.rotate(P.pitch[i]);
        c.beginPath(); c.moveTo(-4, -3); c.quadraticCurveTo(3, -4, 8, -0.5); c.quadraticCurveTo(13, 1.5, 12, 4);
        c.lineTo(-4.5, 4); c.quadraticCurveTo(-6, 1, -4, -3); c.fill(); c.restore();
      };
      const arm = (j, sleeve) => {
        const A = P.arms[j];
        c.lineWidth = sleeve ? 10 : 8.5; c.beginPath(); c.moveTo(P.sh[0], P.sh[1]); c.lineTo(A.ex, A.ey); c.stroke();
        c.lineWidth = sleeve ? 8.5 : 7; c.beginPath(); c.moveTo(A.ex, A.ey); c.lineTo(A.hx, A.hy); c.stroke();
        if (sleeve) {
          const mx = lerp(A.ex, A.hx, 0.75), my = lerp(A.ey, A.hy, 0.75);
          c.beginPath(); c.moveTo(A.ex, A.ey); c.quadraticCurveTo(mx - 3, my + 10, mx + 2, my + 4); c.lineTo(mx, my); c.closePath(); c.fill();
        }
        c.beginPath(); c.arc(A.hx, A.hy, 3.6, 0, TAU); c.fill();
      };
      const long = lk.robe === "long";
      const lw = long ? [9, 7.5] : lk.slim ? [10, 8] : [12, 9.5];
      c.fillStyle = c.strokeStyle = far;
      leg(1, lw[0], lw[1]); arm(1, long);
      if (P.pole) this.basket(c, 0);
      if (P.book) { c.save(); c.translate(P.sh[0] + 5, P.sh[1] + 14); c.rotate(0.25); c.fillRect(-9, -4, 18, 8); c.restore(); }
      c.fillStyle = c.strokeStyle = col;
      leg(0, lw[0], lw[1]);
      const [nx, ny] = P.neck, [hx, hy] = P.hip, hemY = P.hemY, hf = P.hemF, hb = P.hemB, br = P.breathe;
      const slim = lk.slim ? -2 : 0, fat = lk.fat ? 6 : 0;
      c.beginPath();
      c.moveTo(nx - 4, ny);
      c.quadraticCurveTo(nx + 7, ny + 1, nx + 10 + slim + fat * 0.3, ny + 8);
      c.quadraticCurveTo(nx + 13 + br * 0.6 + slim + fat, ny + 24, hx + 9 + slim + fat * 0.8, hy - 2);
      c.quadraticCurveTo(lerp(hx + 9, hf, 0.6) + 2, lerp(hy, hemY, 0.5), hf, hemY);
      c.quadraticCurveTo((hf + hb) / 2, hemY + (long ? 5 : 3), hb, hemY);
      c.quadraticCurveTo(lerp(hx - 11, hb, 0.6) - 2, lerp(hy, hemY, 0.5), hx - 11 - slim - fat * 0.4, hy);
      c.quadraticCurveTo(nx - 13 - slim - fat * 0.4, ny + 20, nx - 9, ny + 4);
      c.closePath(); c.fill();
      c.lineWidth = 7; c.beginPath(); c.moveTo(nx, ny + 2); c.lineTo(P.head[0] - 2, P.head[1] + 6); c.stroke();
      const [qx, qy] = P.head;
      c.beginPath(); c.ellipse(qx, qy, 9.6, 10.8, 0.08, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(qx + 8.5, qy - 2); c.lineTo(qx + 11.6, qy + 2.6); c.lineTo(qx + 8.4, qy + 3.6); c.fill();
      c.beginPath(); c.moveTo(qx + 4, qy + 7); c.quadraticCurveTo(qx + 9, qy + 9, qx + 7.5, qy + 5); c.fill();
      if (lk.beard) { c.beginPath(); c.moveTo(qx + 2, qy + 6); c.quadraticCurveTo(qx + 9, qy + 9, qx + 6, qy + 22 + Math.sin(this.t * 2) * 0.8); c.quadraticCurveTo(qx + 2, qy + 14, qx + 2, qy + 6); c.fill(); }
      this.hat(c, qx, qy);
      if (P.pole) {
        const p = P.pole;
        c.lineWidth = 3; c.beginPath(); c.moveTo(p.x1, p.y + p.sag); c.quadraticCurveTo(P.sh[0], p.y - p.sag * 0.6, p.x2, p.y + p.sag); c.stroke();
        this.basket(c, 1);
      }
      if (P.umb) { c.lineWidth = 1.8; c.beginPath(); c.moveTo(P.umb.bx, P.umb.by); c.lineTo(P.umb.tx, P.umb.ty); c.stroke(); }
      if (P.tub) { const A = P.arms[1]; c.beginPath(); c.ellipse(A.hx + 4, A.hy - 2, 15, 6, -0.08, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(A.hx + 2, A.hy - 7, 11, 5, 0, Math.PI, TAU); c.fill(); }
      if (P.cane) { c.lineWidth = 2.4; c.beginPath(); c.moveTo(P.cane[0] - 1, P.cane[1] - 4); c.lineTo(P.cane[0] + 5, -1); c.stroke(); }
      if (P.kite) { c.lineWidth = 0.7; c.beginPath(); c.moveTo(P.arms[0].hx, P.arms[0].hy); c.quadraticCurveTo(P.kite.x + 10, P.arms[0].hy - 10, P.kite.x, P.kite.y + 10); c.stroke(); }
      if (P.fan && P.fan.kind === "round") { const A = P.arms[0]; c.lineWidth = 1.6; c.beginPath(); c.moveTo(A.hx, A.hy); c.lineTo(A.hx + 3, A.hy - 9); c.stroke(); }
      arm(0, long);
    }
    hat(c, qx, qy) {
      const h = this.look.hat, rb = this.ribbon;
      const ribbons = (x1, y1, n, l) => {
        c.lineWidth = 2.2;
        for (let i = 0; i < n; i++) {
          const an = Math.PI / 2 + 0.5 - rb * (1 + i * 0.25);
          c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(x1 - 6, y1 + 8, x1 - Math.cos(an) * (l + i * 5), y1 + Math.sin(an) * (l + i * 5)); c.stroke();
        }
      };
      const bun = () => { c.beginPath(); c.ellipse(qx - 7, qy - 9, 7, 6, -0.4, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(qx - 2, qy - 4, 11, 8.5, 0, Math.PI, TAU); c.fill(); };
      switch (h) {
        case "straw":
          c.save(); c.translate(qx + 1, qy - 4); c.rotate(-0.06 + this.P.bob * 0.01);
          c.beginPath(); c.moveTo(-27, 3); c.quadraticCurveTo(-8, -6, 0, -17); c.quadraticCurveTo(8, -6, 28, 3); c.quadraticCurveTo(0, 6, -27, 3); c.fill(); c.restore();
          break;
        case "bun": bun(); c.lineWidth = 1.4; c.beginPath(); c.moveTo(qx - 17, qy - 13); c.lineTo(qx + 1, qy - 7); c.stroke(); break;
        case "flower": bun(); break;
        case "crown":
          bun();
          c.beginPath(); c.moveTo(qx - 12, qy - 8); c.lineTo(qx - 6, qy - 20); c.lineTo(qx, qy - 13); c.lineTo(qx + 5, qy - 21); c.lineTo(qx + 9, qy - 7); c.closePath(); c.fill();
          c.lineWidth = 0.8;
          for (let i = 0; i < 4; i++) { const x = qx - 10 + i * 6, sw = Math.sin(this.t * 3 + i) * 1.2 * (0.4 + this.amp);
            c.beginPath(); c.moveTo(x, qy - 7); c.lineTo(x + sw, qy + 3); c.stroke(); c.beginPath(); c.arc(x + sw, qy + 4, 1.3, 0, TAU); c.fill(); }
          break;
        case "cap":
          c.beginPath(); c.moveTo(qx - 10, qy - 3); c.lineTo(qx - 9, qy - 15); c.lineTo(qx + 7, qy - 16); c.lineTo(qx + 10, qy - 4); c.closePath(); c.fill();
          ribbons(qx - 9, qy - 12, 2, 22);
          break;
        case "round":
          c.beginPath(); c.ellipse(qx, qy - 6, 10.5, 8, 0, Math.PI, TAU); c.fill(); c.fillRect(qx - 11, qy - 7, 22, 2.5);
          c.beginPath(); c.arc(qx, qy - 15, 2, 0, TAU); c.fill();
          break;
        case "towel":
          c.fillRect(qx - 10, qy - 8, 20, 4); c.beginPath(); c.ellipse(qx - 1, qy - 10, 10, 4, 0, Math.PI, TAU); c.fill();
          ribbons(qx - 9, qy - 6, 2, 11);
          break;
        case "wrap":
          c.beginPath(); c.ellipse(qx - 1, qy - 7, 11, 6, 0, Math.PI, TAU); c.fill(); c.fillRect(qx - 11, qy - 8, 22, 3);
          c.beginPath(); c.arc(qx - 10, qy - 7, 3, 0, TAU); c.fill();
          break;
        case "boy":
          c.beginPath(); c.arc(qx - 2, qy - 13, 4.5, 0, TAU); c.fill();
          c.beginPath(); c.ellipse(qx - 1, qy - 5, 10, 7, 0, Math.PI, TAU); c.fill();
          break;
        case "chef":
          c.beginPath(); c.moveTo(qx - 8, qy - 6); c.lineTo(qx - 9, qy - 16); c.quadraticCurveTo(qx - 14, qy - 26, qx - 4, qy - 27);
          c.quadraticCurveTo(qx + 2, qy - 33, qx + 8, qy - 26); c.quadraticCurveTo(qx + 16, qy - 22, qx + 9, qy - 15); c.lineTo(qx + 9, qy - 5); c.closePath(); c.fill();
          break;
        case "pheasant": {
          c.beginPath(); c.moveTo(qx - 11, qy - 3); c.quadraticCurveTo(qx - 4, qy - 20, qx + 9, qy - 9); c.lineTo(qx + 10, qy - 3); c.closePath(); c.fill();
          c.beginPath(); c.arc(qx + 2, qy - 14, 3.5, 0, TAU); c.fill();
          c.lineWidth = 1.6;
          for (let i = 0; i < 2; i++) {
            const sw = rb * 14 + Math.sin(this.t * 1.4 + i) * 4;
            c.beginPath(); c.moveTo(qx + 1 + i * 3, qy - 15);
            c.bezierCurveTo(qx + 12 + i * 4, qy - 50, qx - 10 + sw, qy - 78, qx - 34 + sw * 1.6 - i * 6, qy - 60 + i * 6); c.stroke();
          }
          break;
        }
      }
    }
    basket(c, i) {
      const p = this.P.pole; const ex = i ? p.x2 : p.x1, ey = p.y + p.sag;
      const th = this.th[i], l = 40, bx = ex + Math.sin(th) * l, by = ey + Math.cos(th) * l;
      c.lineWidth = 1.1; c.beginPath(); c.moveTo(ex, ey); c.lineTo(bx - 11, by); c.moveTo(ex, ey); c.lineTo(bx + 11, by); c.stroke();
      c.save(); c.translate(bx, by); c.rotate(-th * 0.6);
      c.beginPath(); c.moveTo(-13, 0); c.lineTo(13, 0); c.lineTo(10, 16); c.quadraticCurveTo(0, 19, -10, 16); c.closePath(); c.fill();
      c.beginPath(); c.arc(-5, -1, 5, Math.PI, TAU); c.arc(3, -1, 6, Math.PI, TAU); c.fill();
      c.restore();
    }
    // 有颜色的部分
    color(c) {
      const P = this.P, lk = this.look;
      if (P.umb) {
        const U = P.umb;
        c.save(); c.translate(U.tx, U.ty); c.rotate(U.tilt);
        const R = U.R;
        const gr = c.createRadialGradient(0, 8, 4, 0, 10, R);
        gr.addColorStop(0, U.col[0]); gr.addColorStop(1, U.col[1]);
        c.fillStyle = gr; c.globalAlpha = 0.96;
        c.beginPath(); c.moveTo(-R, 15); c.quadraticCurveTo(-R * 0.55, -6, 0, -7); c.quadraticCurveTo(R * 0.55, -6, R, 15);
        for (let i = 7; i >= 0; i--) { const x0 = -R + (2 * R * i) / 8; c.quadraticCurveTo(x0 + R / 8, 11, x0, 15); }
        c.fill(); c.globalAlpha = 1;
        c.strokeStyle = "rgba(255,230,210,0.4)"; c.lineWidth = 0.8;
        for (let i = 1; i < 8; i++) { const x0 = -R + (2 * R * i) / 8; c.beginPath(); c.moveTo(0, -6); c.lineTo(x0, 14); c.stroke(); }
        c.restore();
      }
      if (P.fan) {
        const A = P.arms[0];
        if (P.fan.kind === "round") {
          const g = c.createRadialGradient(A.hx + 3, A.hy - 16, 1, A.hx + 3, A.hy - 16, 9);
          g.addColorStop(0, "#e0574a"); g.addColorStop(1, "#8f2620"); c.fillStyle = g;
          c.beginPath(); c.arc(A.hx + 3, A.hy - 16, 8.5, 0, TAU); c.fill();
          c.strokeStyle = "#d8b65a"; c.lineWidth = 0.8; c.stroke();
        } else {
          c.save(); c.translate(A.hx, A.hy); c.rotate(P.fan.ang);
          c.fillStyle = "#d9b45a"; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 17, -Math.PI / 2 - 0.9, -Math.PI / 2 + 0.9); c.closePath(); c.fill();
          c.strokeStyle = "rgba(90,60,20,0.6)"; c.lineWidth = 0.6;
          for (let i = -4; i <= 4; i++) { const an = -Math.PI / 2 + i * 0.22; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(an) * 17, Math.sin(an) * 17); c.stroke(); }
          c.restore();
        }
      }
      if (P.melon) {
        const [x, y] = P.melon; const g = c.createRadialGradient(x - 3, y - 3, 1, x, y, 12);
        g.addColorStop(0, "#7fa65a"); g.addColorStop(1, "#2f5a2c"); c.fillStyle = g;
        c.beginPath(); c.ellipse(x, y, 12, 9.5, 0.1, 0, TAU); c.fill();
        c.strokeStyle = "rgba(20,50,20,0.7)"; c.lineWidth = 1.2;
        for (let i = -2; i <= 2; i++) { c.beginPath(); c.ellipse(x + i * 3.6, y, 1.5, 9, 0, 0, TAU); c.stroke(); }
      }
      if (P.bricks) {
        const [x, y] = P.bricks;
        for (let i = 0; i < 3; i++) { c.fillStyle = i % 2 ? "#8e4f35" : "#a8603f"; c.fillRect(x - 11 + (i % 2) * 2, y - i * 6, 22, 5.5); }
      }
      if (P.abacus) {
        const [x, y] = P.abacus; c.fillStyle = "#2a1a12"; c.fillRect(x - 14, y - 7, 28, 14);
        c.fillStyle = "#e2c060";
        for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(x - 10 + i * 4, y - 3 + r * 6 + Math.sin(this.t * 4 + i) * 0.6, 1.4, 0, TAU); c.fill(); }
      }
      if (P.kite) {
        const K = P.kite; c.save(); c.translate(K.x, K.y); c.rotate(K.a);
        c.fillStyle = "#c0392b"; c.beginPath(); c.moveTo(0, -13); c.lineTo(10, 0); c.lineTo(0, 15); c.lineTo(-10, 0); c.closePath(); c.fill();
        c.fillStyle = "#e2b84c"; c.beginPath(); c.moveTo(0, -13); c.lineTo(10, 0); c.lineTo(0, 0); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(0, 15); c.lineTo(-10, 0); c.lineTo(0, 0); c.closePath(); c.fill();
        c.strokeStyle = "#c0392b"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, 15);
        for (let i = 1; i <= 4; i++) c.lineTo(Math.sin(this.t * 4 + i) * 3, 15 + i * 6); c.stroke();
        c.restore();
      }
      if (lk.hat === "flower") { const [qx, qy] = P.head; c.fillStyle = "#e98aa2"; for (let i = 0; i < 5; i++) { const an = (i / 5) * TAU; c.beginPath(); c.arc(qx - 9 + Math.cos(an) * 2.6, qy - 13 + Math.sin(an) * 2.6, 2, 0, TAU); c.fill(); } c.fillStyle = "#f6d36b"; c.beginPath(); c.arc(qx - 9, qy - 13, 1.4, 0, TAU); c.fill(); }
      if (lk.boss || this.possessed) { // 心魔 / 被谣言附身的眼光
        const [qx, qy] = P.head;
        const g = c.createRadialGradient(qx + 5, qy - 1, 0, qx + 5, qy - 1, 6);
        const ec = this.possessed ? "190,120,255" : "255,214,120";
        g.addColorStop(0, `rgba(${ec},0.95)`); g.addColorStop(1, `rgba(${ec},0)`);
        c.fillStyle = g; c.beginPath(); c.arc(qx + 5, qy - 1, 6, 0, TAU); c.fill();
        c.fillStyle = "#fff1c4"; c.beginPath(); c.ellipse(qx + 5, qy - 1, 1.6, 1, 0, 0, TAU); c.fill();
      }
    }
    stepWisps(dt) {
      if (Math.random() < dt * 14) this.wisps.push({ x: (Math.random() - 0.5) * 40, y: -10 - Math.random() * 100, r: 6 + Math.random() * 10, t: 0, life: 1.6 + Math.random() });
      this.wisps.forEach((w) => { w.t += dt; w.y -= dt * 18; w.x += Math.sin(w.t * 2 + w.r) * dt * 8; });
      this.wisps = this.wisps.filter((w) => w.t < w.life);
    }
    render(scale) {
      const s = this.s, bw = 230, bh = 300, gy = 26;
      const pw = Math.ceil(bw * s * scale), phh = Math.ceil(bh * s * scale);
      if (this.cv.width !== pw || this.cv.height !== phh) { this.cv.width = pw; this.cv.height = phh; }
      const c = this.c;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, pw, phh);
      const fs = this.faceS;
      const base = (ox, oy) => c.setTransform(scale * s * fs, 0, 0, scale * s, ((bw * s) / 2 + ox) * scale, (bh * s - gy * s + oy) * scale);
      const ink = mix(env.ink, env.fog, this.fogMix);
      const far = mix(ink, env.fog, 0.1 + this.fogMix * 0.2);
      const inkS = rgb(ink), farS = rgb(far);
      c.globalCompositeOperation = "source-over";
      if (this.rim && env.rimA > 0.02) {
        base(0, 0); this.shape(c, rgb(env.rim, env.rimA), rgb(env.rim, env.rimA));
        c.globalCompositeOperation = "destination-out";
        base(-env.lx * 1.7, -env.ly * 1.7); this.shape(c, "#000", "#000");
        c.globalCompositeOperation = "destination-over";
        base(0, 0); this.shape(c, inkS, farS);
      } else { base(0, 0); this.shape(c, inkS, farS); }
      c.globalCompositeOperation = "source-over";
      base(0, 0); this.color(c);
      this.bw = bw * s; this.bh = bh * s; this.gy = gy * s;
    }
    draw(g, k) {
      if (this.dead) return;
      if (this.wisps.length) {
        for (const w of this.wisps) {
          const a = Math.sin((Math.PI * w.t) / w.life) * 0.22, r = w.r * (1 + w.t * 0.6) * this.s;
          const x = this.x + w.x * this.s, y = this.y + w.y * this.s;
          const rg = g.createRadialGradient(x, y, 0, x, y, r);
          rg.addColorStop(0, `rgba(70,40,90,${a})`); rg.addColorStop(1, "rgba(70,40,90,0)");
          g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
        }
      }
      this.render(k);
      const x0 = this.x - this.bw / 2, y0 = this.y - this.bh + this.gy;
      const sa = env.shadowA * (1 - this.fogMix);
      if (sa > 0.01 && this.layer !== "shop") {
        const r = 30 * this.s, sx = this.x - env.lx * 10 * this.s;
        const gr = g.createRadialGradient(sx, this.y, 1, sx, this.y, r);
        gr.addColorStop(0, `rgba(20,16,20,${sa})`); gr.addColorStop(1, "rgba(20,16,20,0)");
        g.save(); g.translate(0, this.y); g.scale(1, 0.18); g.translate(0, -this.y);
        g.fillStyle = gr; g.beginPath(); g.arc(sx, this.y, r, 0, TAU); g.fill(); g.restore();
      }
      if (env.wet > 0.05 && this.layer !== "shop") {
        g.save(); g.globalAlpha = 0.22 * env.wet * (1 - this.fogMix);
        g.translate(0, this.y * 2 + 2); g.scale(1, -1);
        g.drawImage(this.cv, x0, y0, this.bw, this.bh); g.restore();
      }
      g.drawImage(this.cv, x0, y0, this.bw, this.bh);
    }
  }


  function portrait(key, w = 140, h = 190, opts = {}) {
    const f = new Fig(key, Object.assign({ x: 0, y: 0, s: 1, dir: 1, rim: false }, opts));
    for (let i = 0; i < 30; i++) f.update(1 / 60);
    const c = document.createElement("canvas"); c.width = w * 2; c.height = h * 2;
    const g = c.getContext("2d");
    const sc = (h * 2) / 200 * (opts.s || 1);
    g.setTransform(sc, 0, 0, sc, w, h * 2 - 12 * sc);
    f.shape(g, opts.ink || "#2b2a33", opts.far || "#55535e");
    f.color(g);
    return c.toDataURL();
  }
  window.Ink = { Fig, LOOKS, GEST, BUSY, env, setEnv, portrait, util: { clamp, lerp, ease, easeIO, frac, hex, mix, rgb, mulberry, noise, ridge } };
})();
