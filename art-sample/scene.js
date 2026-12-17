/* 机器人学徒 · 画面样品
   A painted kitchen built from cut-out museum paintings (CC0), lit by a flickering stove.
   PixiJS v8 + pixi-filters, all local. ?capture=1 steps time by hand for frame-exact video. */
(async () => {
  "use strict";
  const A = window.ASSETS;
  const Q = new URLSearchParams(location.search);
  const CAPTURE = Q.has("capture");
  const W = 1400, H = 1300;           // world size
  const LOOP = 23;                    // seconds in the scripted sequence

  // ---------- small helpers ----------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t * t * (3 - 2 * t);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const backOut = (t) => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  let rnd = mulberry(20261217);
  const H1 = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(H1(i), H1(i + 1), u); };
  const fbm = (x) => noise1(x) * 0.55 + noise1(x * 2.3 + 7) * 0.3 + noise1(x * 5.1 + 3) * 0.15;
  /** keyframe track: [[t, v], ...] with smooth easing; v may be a number or [x, y] */
  function track(keys, t) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) {
        const [t0, a] = keys[i - 1], [t1, b] = keys[i], u = ease((t - t0) / (t1 - t0 || 1));
        return Array.isArray(a) ? a.map((v, k) => lerp(v, b[k], u)) : lerp(a, b, u);
      }
    }
    return keys[keys.length - 1][1];
  }
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  function canvas(w, h) { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(h); return [c, c.getContext("2d")]; }

  // ---------- fonts & images ----------
  for (const [fam, key] of [["MaShanZheng", "MaShanZheng-subset"], ["NotoSerifSC", "NotoSerifSC-subset"]]) {
    const f = new FontFace(fam, `url(${A[key]})`); await f.load(); document.fonts.add(f);
  }
  const IMG = {};
  await Promise.all(Object.keys(A).filter((k) => A[k].startsWith("data:image")).map(async (k) => { IMG[k] = await loadImg(A[k]); }));
  document.documentElement.style.setProperty("--slip", `url(${A.slip})`);

  const app = new PIXI.Application();
  await app.init({ resizeTo: window, background: "#120c09", antialias: true, autoDensity: true,
    resolution: Math.min(2, window.devicePixelRatio || 1), autoStart: !CAPTURE, preference: "webgl" });
  document.body.prepend(app.canvas);
  const T = (img) => PIXI.Texture.from(img);

  // ---------- painting helpers (Canvas 2D, baked once into textures) ----------
  function pattern(g, img, scale = 1, rot = 0, ox = 0, oy = 0) {
    const p = g.createPattern(img, "repeat");
    p.setTransform(new DOMMatrix().translate(ox, oy).rotate(rot).scale(scale));
    return p;
  }
  /** a loose brush outline: several jittered passes of varying width */
  function brush(g, path, w, alpha = 0.55, passes = 3, col = "28,18,12") {
    g.save(); g.lineCap = "round"; g.lineJoin = "round";
    for (let i = 0; i < passes; i++) {
      g.save(); g.translate((rnd() - 0.5) * w * 0.6, (rnd() - 0.5) * w * 0.6);
      g.lineWidth = w * (0.5 + rnd() * 0.7); g.strokeStyle = `rgba(${col},${alpha * (0.55 + rnd() * 0.45)})`;
      g.beginPath(); path(g); g.stroke(); g.restore();
    }
    g.restore();
  }
  /** fill a shape with a painting texture, shade it like a lit, ink-washed object */
  function paintShape(g, w, h, path, { img = IMG["cedar-tile"], scale = 0.5, rot = 0, light = 0.3, dark = 0.55, wash = 0.32, outline = 3 } = {}) {
    g.save(); g.beginPath(); path(g); g.clip();
    g.fillStyle = pattern(g, img, scale, rot, rnd() * 300, rnd() * 300); g.fillRect(-20, -20, w + 40, h + 40);
    const gx = g.createLinearGradient(0, 0, w, 0);
    gx.addColorStop(0, `rgba(255,186,110,${light})`); gx.addColorStop(0.42, "rgba(0,0,0,0)"); gx.addColorStop(1, `rgba(18,8,4,${dark})`);
    g.fillStyle = gx; g.fillRect(0, 0, w, h);
    const gy = g.createLinearGradient(0, 0, 0, h);
    gy.addColorStop(0, "rgba(255,225,170,.10)"); gy.addColorStop(1, "rgba(12,5,2,.35)");
    g.fillStyle = gy; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "multiply"; g.globalAlpha = wash;
    g.drawImage(IMG.silk, rnd() * 500, rnd() * 300, w * 1.5 + 50, h * 1.5 + 50, 0, 0, w, h);
    g.restore();
    if (outline) brush(g, path, outline);
  }
  function bake(w, h, fn, pad = 12) {
    const [c, g] = canvas(w + pad * 2, h + pad * 2); g.translate(pad, pad); fn(g, w, h);
    return { tex: T(c), pad, w, h };
  }
  /** sprite from a baked part, anchored at (ax, ay) in part pixels */
  function part(b, ax, ay) { const s = new PIXI.Sprite(b.tex); s.anchor.set((ax + b.pad) / (b.w + b.pad * 2), (ay + b.pad) / (b.h + b.pad * 2)); return s; }
  const rr = (x, y, w, h, r) => (g) => g.roundRect(x, y, w, h, r);
  function gearPath(r0, r1, n, cx, cy) {
    return (g) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, s = Math.PI / n;
        const pts = [[a - s * 0.95, r0], [a - s * 0.45, r1], [a + s * 0.45, r1], [a + s * 0.95, r0]];
        pts.forEach(([an, r], k) => (i === 0 && k === 0 ? g.moveTo : g.lineTo).call(g, cx + Math.cos(an) * r, cy + Math.sin(an) * r));
      }
      g.closePath();
    };
  }
  function gear(r, n, spokes = 5) {
    return bake(r * 2, r * 2, (g) => {
      const c = r, path = gearPath(r * 0.8, r, n, c, c);
      paintShape(g, r * 2, r * 2, path, { img: IMG.gold, scale: 0.35, light: 0.25, dark: 0.5, wash: 0.2, outline: 0 });
      g.save(); g.globalCompositeOperation = "destination-out";
      for (let i = 0; i < spokes; i++) {
        const a0 = (i / spokes) * Math.PI * 2 + 0.25, a1 = a0 + (Math.PI * 2) / spokes - 0.5;
        g.beginPath(); g.arc(c, c, r * 0.62, a0, a1); g.arc(c, c, r * 0.3, a1, a0, true); g.closePath(); g.fill();
      }
      g.beginPath(); g.arc(c, c, r * 0.1, 0, 7); g.fill(); g.restore();
      brush(g, path, 2.2, 0.6, 2);
      brush(g, (g) => g.arc(c, c, r * 0.3, 0, 7), 1.6, 0.5, 1);
    }, 6);
  }
  function softDot(r, stops) {
    const [c, g] = canvas(r * 2, r * 2), gr = g.createRadialGradient(r, r, 0, r, r, r);
    stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2); return T(c);
  }
  function cloud(size, seed) {
    const r0 = rnd; rnd = mulberry(seed);
    const [c, g] = canvas(size, size);
    for (let i = 0; i < 26; i++) {
      const x = size * (0.25 + rnd() * 0.5), y = size * (0.25 + rnd() * 0.5), r = size * (0.08 + rnd() * 0.2);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, "rgba(255,255,255,.22)"); gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    rnd = r0; return T(c);
  }

  // ---------- world & layers ----------
  const world = new PIXI.Container();
  app.stage.addChild(world);
  const L = {};
  for (const [name, depth] of [["far", 0.55], ["wall", 0.85], ["mid", 1], ["robot", 1], ["front", 1], ["fx", 1], ["fg", 1.35]]) {
    const c = new PIXI.Container(); c.depth = depth; L[name] = c; world.addChild(c);
  }

  // window view: Tawaraya-school bamboo screen, seen through a round window, softly out of focus
  const WIN = { x: 700, y: 330, r: 132 };
  const view = new PIXI.Sprite(T(IMG["window-bamboo"]));
  view.anchor.set(0.5); view.scale.set(0.42); view.position.set(WIN.x + 30, WIN.y + 40);
  view.filters = [new PIXI.BlurFilter({ strength: 1.2, quality: 3 })];
  const winMask = new PIXI.Graphics().circle(WIN.x, WIN.y, WIN.r + 4).fill(0xffffff);
  L.far.addChild(view, winMask); view.mask = winMask;
  const skyGlow = new PIXI.Sprite(softDot(128, [[0, "rgba(255,214,140,.9)"], [1, "rgba(255,170,80,0)"]]));
  skyGlow.anchor.set(0.5); skyGlow.position.set(WIN.x + 40, WIN.y - 30); skyGlow.scale.set(2.2); skyGlow.blendMode = "add"; skyGlow.alpha = 0.5;
  L.far.addChild(skyGlow);

  // the wall: aged paper from a Chinese hanging scroll, darkened by evening and stained by soot above the stove
  const STOVE = { x: 380, y: 610, w: 260, h: 290 };
  const wallB = bake(W, 900, (g, w, h) => {
    g.fillStyle = pattern(g, IMG.silk, 1.25); g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "multiply";
    g.fillStyle = "rgb(112,80,60)"; g.fillRect(0, 0, w, h);
    const gy = g.createLinearGradient(0, 0, 0, h); gy.addColorStop(0, "rgba(24,12,8,.95)"); gy.addColorStop(0.5, "rgba(80,52,36,.25)"); gy.addColorStop(1, "rgba(30,18,10,.8)");
    g.fillStyle = gy; g.fillRect(0, 0, w, h);
    // soot column above the stove
    const sx = STOVE.x + STOVE.w / 2, sg = g.createRadialGradient(sx, 260, 20, sx, 360, 330);
    sg.addColorStop(0, "rgba(20,12,8,.75)"); sg.addColorStop(1, "rgba(20,12,8,0)"); g.fillStyle = sg; g.fillRect(0, 0, w, h);
    // wainscot: dark planks under the counter line
    g.globalCompositeOperation = "source-over";
    paintShape(g, w, h, (g) => g.rect(0, 690, w, 210), { scale: 0.7, rot: 0, light: 0.15, dark: 0.3, wash: 0.5, outline: 0 });
    g.fillStyle = "rgba(25,14,9,.55)"; g.fillRect(0, 690, w, 210);
    for (let x = 30; x < w; x += 96 + rnd() * 30) brush(g, (g) => { g.moveTo(x, 694); g.lineTo(x + (rnd() - 0.5) * 4, 900); }, 2.4, 0.6, 2);
    brush(g, (g) => { g.moveTo(0, 690); g.lineTo(w, 692); }, 5, 0.7);
    // the round window hole
    g.globalCompositeOperation = "destination-out";
    g.beginPath(); g.arc(WIN.x, WIN.y, WIN.r, 0, 7); g.fill();
    g.globalCompositeOperation = "source-over";
  }, 0);
  const wall = new PIXI.Sprite(wallB.tex); L.wall.addChild(wall);

  // round window frame with a simple lattice
  const frameB = bake(WIN.r * 2 + 50, WIN.r * 2 + 50, (g, w) => {
    const c = w / 2, R = WIN.r + 22, r = WIN.r;
    const ring = (g) => { g.arc(c, c, R, 0, Math.PI * 2); g.moveTo(c + r, c); g.arc(c, c, r, 0, Math.PI * 2, true); };
    g.save(); g.beginPath(); ring(g); g.clip("evenodd");
    paintShape(g, w, w, (g) => g.rect(0, 0, w, w), { scale: 0.45, rot: 90, light: 0.35, dark: 0.6, outline: 0 }); g.restore();
    brush(g, (g) => g.arc(c, c, R, 0, 7), 3.2); brush(g, (g) => g.arc(c, c, r, 0, 7), 2.6);
    for (const dx of [-46, 46]) paintShape(g, w, w, rr(c + dx - 3.5, c - r, 7, r * 2, 2), { scale: 0.3, rot: 0, light: 0.2, dark: 0.6, wash: 0.4, outline: 2 });
    paintShape(g, w, w, rr(c - r, c - 4, r * 2, 8, 2), { scale: 0.3, rot: 90, light: 0.2, dark: 0.6, wash: 0.4, outline: 2 });
  });
  const frame = part(frameB, frameB.w / 2, frameB.h / 2); frame.position.set(WIN.x, WIN.y); L.wall.addChild(frame);

  // serving hatch to the dining room, glowing with lantern light beyond
  const HATCH = { x: 860, y: 548, w: 150, h: 180 };
  const hatchGlow = new PIXI.Graphics().rect(HATCH.x, HATCH.y, HATCH.w, HATCH.h).fill(0x2a140a);
  const hatchLamp = new PIXI.Sprite(softDot(128, [[0, "rgba(255,190,110,.95)"], [0.5, "rgba(230,120,50,.35)"], [1, "rgba(120,40,10,0)"]]));
  hatchLamp.anchor.set(0.5); hatchLamp.position.set(HATCH.x + 95, HATCH.y + 70); hatchLamp.scale.set(1.2); hatchLamp.blendMode = "add";
  const hatchMask = new PIXI.Graphics().rect(HATCH.x, HATCH.y, HATCH.w, HATCH.h).fill(0xffffff);
  hatchLamp.mask = hatchMask;
  L.wall.addChildAt(hatchGlow, 0); L.wall.addChild(hatchLamp, hatchMask);
  const hatchB = bake(HATCH.w + 40, HATCH.h + 34, (g, w, h) => {
    const o = 20;
    g.save(); g.beginPath(); g.rect(0, 0, w, h); g.rect(o, o, HATCH.w, HATCH.h); g.clip("evenodd");
    paintShape(g, w, h, (g) => g.rect(0, 0, w, h), { scale: 0.42, rot: 90, light: 0.25, dark: 0.55, outline: 0 }); g.restore();
    brush(g, (g) => g.rect(0, 0, w, h), 3); brush(g, (g) => g.rect(o, o, HATCH.w, HATCH.h), 2.5);
    // noren curtain: two indigo panels with a pale crest
    for (let k = 0; k < 2; k++) {
      const x = o + k * (HATCH.w / 2) + 2, ww = HATCH.w / 2 - 4;
      g.save(); g.beginPath(); g.rect(x, o, ww, 58); g.clip();
      g.fillStyle = "#26324a"; g.fillRect(x, o, ww, 58);
      g.globalCompositeOperation = "multiply"; g.globalAlpha = 0.6; g.drawImage(IMG.silk, k * 200, 40, 300, 200, x, o, ww, 58);
      g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.restore();
      brush(g, (g) => g.rect(x, o, ww, 58), 1.6, 0.5, 2);
    }
    g.font = "34px MaShanZheng"; g.fillStyle = "rgba(236,222,196,.85)"; g.textAlign = "center";
    g.fillText("食", o + HATCH.w / 4, o + 44); g.fillText("堂", o + (HATCH.w * 3) / 4, o + 44);
    // ledge
    paintShape(g, w, h, rr(-4, h - 18, w + 8, 18, 3), { scale: 0.4, rot: 90, light: 0.35, dark: 0.5, outline: 2.6 });
  });
  const hatch = part(hatchB, 20, 20); hatch.position.set(HATCH.x, HATCH.y); L.wall.addChild(hatch);

  // shelf above the stove with Ryūryūkyo Shinsai's sushi and cup; ema plaque on the post
  const shelfB = bake(240, 16, (g, w, h) => paintShape(g, w, h, rr(0, 0, w, h, 3), { scale: 0.4, rot: 90, light: 0.3, dark: 0.55, outline: 2.4 }));
  const shelf = part(shelfB, 0, 0); shelf.position.set(395, 448); L.wall.addChild(shelf);
  const still = new PIXI.Sprite(T(IMG.stilllife)); still.anchor.set(0.5, 1); still.scale.set(0.34); still.position.set(512, 452); still.tint = 0xc9a483;
  L.wall.addChild(still);
  const ema = new PIXI.Sprite(T(IMG.ema)); ema.anchor.set(0.5, 0); ema.scale.set(0.3); ema.position.set(1200, 300); ema.rotation = 0.03; ema.tint = 0xa88a70;
  L.wall.addChild(ema);

  // beams and posts
  const beamB = bake(W + 40, 78, (g, w, h) => paintShape(g, w, h, rr(0, 0, w, h, 4), { scale: 0.6, rot: 90, light: 0.2, dark: 0.45, wash: 0.5, outline: 4 }));
  const beam = part(beamB, 20, 0); beam.position.set(0, 52); beam.tint = 0x8a6a56;
  const postB = bake(56, 900, (g, w, h) => paintShape(g, w, h, rr(0, 0, w, h, 3), { scale: 0.6, light: 0.35, dark: 0.6, wash: 0.5, outline: 4 }));
  const post1 = part(postB, 28, 0); post1.position.set(352, 100); post1.tint = 0x9a7a62;
  const post2 = part(postB, 28, 0); post2.position.set(1110, 100); post2.tint = 0x7a5c4a;
  L.wall.addChild(post1, post2, beam);

  // ---------- the stove ----------
  const fireBack = new PIXI.Container(); L.mid.addChild(fireBack);
  const MOUTH = { x: STOVE.x + STOVE.w / 2, y: STOVE.y + 215, w: 112, h: 74 };
  const mouthDark = new PIXI.Graphics().roundRect(MOUTH.x - 62, MOUTH.y - 44, 124, 90, 30).fill(0x1a0a04);
  fireBack.addChild(mouthDark);
  const flameTex = [0, 1, 2].map((k) => {
    const [c, g] = canvas(64, 128);
    const gr = g.createRadialGradient(32, 100, 2, 32, 92, 64);
    gr.addColorStop(0, "rgba(255,246,200,1)"); gr.addColorStop(0.25, "rgba(255,190,80,.95)"); gr.addColorStop(0.6, "rgba(230,80,20,.55)"); gr.addColorStop(1, "rgba(120,20,0,0)");
    g.fillStyle = gr; g.beginPath(); g.moveTo(32, 4 + k * 8); g.bezierCurveTo(54, 50, 62, 92, 32, 124); g.bezierCurveTo(2, 92, 10, 50, 32, 4 + k * 8); g.fill();
    return T(c);
  });
  const flames = [];
  for (let i = 0; i < 7; i++) {
    const f = new PIXI.Sprite(flameTex[i % 3]); f.anchor.set(0.5, 0.95); f.blendMode = "add";
    f.position.set(MOUTH.x - 44 + i * 15, MOUTH.y + 36); f.base = 0.6 + rnd() * 0.5; f.ph = rnd() * 10;
    fireBack.addChild(f); flames.push(f);
  }
  const coal = new PIXI.Sprite(softDot(64, [[0, "rgba(255,170,60,1)"], [1, "rgba(160,30,0,0)"]]));
  coal.anchor.set(0.5); coal.position.set(MOUTH.x, MOUTH.y + 34); coal.scale.set(1.8, 0.5); coal.blendMode = "add"; fireBack.addChild(coal);

  const stoveB = bake(STOVE.w, STOVE.h, (g, w, h) => {
    const body = (g) => { g.moveTo(10, 30); g.quadraticCurveTo(10, 8, 40, 6); g.lineTo(w - 40, 6); g.quadraticCurveTo(w - 10, 8, w - 10, 30); g.lineTo(w - 2, h); g.lineTo(2, h); g.closePath(); };
    g.save(); g.beginPath(); body(g); g.clip();
    // plaster: light aged paper + warm clay wash
    g.fillStyle = pattern(g, IMG.silk, 0.8, 0, 200, 100); g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "screen"; g.fillStyle = "rgba(150,110,80,.55)"; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "multiply";
    const gx = g.createLinearGradient(0, 0, w, 0); gx.addColorStop(0, "rgba(255,210,170,1)"); gx.addColorStop(1, "rgba(120,80,60,1)");
    g.fillStyle = gx; g.fillRect(0, 0, w, h);
    // brick courses in dry brush
    g.globalCompositeOperation = "source-over";
    for (let y = 48, row = 0; y < h; y += 30, row++) {
      brush(g, (g) => { g.moveTo(8, y + (rnd() - 0.5) * 3); g.lineTo(w - 8, y + (rnd() - 0.5) * 3); }, 2, 0.28, 2);
      for (let x = (row % 2) * 30 + 20; x < w - 10; x += 58 + rnd() * 8) brush(g, (g) => { g.moveTo(x, y); g.lineTo(x + 1, y + 30); }, 1.6, 0.22, 1);
    }
    // soot around the fire mouth
    const sg = g.createRadialGradient(w / 2, 215, 20, w / 2, 190, 140);
    sg.addColorStop(0, "rgba(18,8,4,.85)"); sg.addColorStop(1, "rgba(18,8,4,0)"); g.fillStyle = sg; g.fillRect(0, 0, w, h);
    const top = g.createLinearGradient(0, 0, 0, 70); top.addColorStop(0, "rgba(30,14,8,.6)"); top.addColorStop(1, "rgba(30,14,8,0)");
    g.fillStyle = top; g.fillRect(0, 0, w, 70);
    g.restore();
    brush(g, body, 4);
    // fire mouth: a hole the flames show through
    const mouth = (g) => g.roundRect(w / 2 - 56, 215 - 40, 112, 80, [36, 36, 6, 6]);
    g.save(); g.globalCompositeOperation = "destination-out"; g.beginPath(); mouth(g); g.fill(); g.restore();
    brush(g, mouth, 3.5, 0.7);
    // brass rim where the pot sits
    paintShape(g, w, h, rr(22, 18, w - 44, 16, 6), { img: IMG.gold, scale: 0.4, light: 0.3, dark: 0.6, outline: 2 });
  });
  const stove = part(stoveB, 0, 0); stove.position.set(STOVE.x, STOVE.y); L.mid.addChild(stove);
  const pot = new PIXI.Sprite(T(IMG.pot)); pot.anchor.set(0.5, 0.94); pot.scale.set(0.3); pot.position.set(STOVE.x + STOVE.w / 2, STOVE.y + 44);
  L.mid.addChildAt(pot, L.mid.getChildIndex(stove));

  // ---------- the robot: a wooden 机关木人 in separate painted parts ----------
  const BOT = { x: 760, top: 512 };
  const robot = new PIXI.Container();
  const botShadow = new PIXI.Sprite(softDot(64, [[0, "rgba(8,3,1,.9)"], [0.6, "rgba(8,3,1,.5)"], [1, "rgba(8,3,1,0)"]]));
  botShadow.anchor.set(0.5); botShadow.scale.set(2.4, 5.4); L.robot.addChild(botShadow, robot);
  const torsoB = bake(176, 250, (g, w, h) => {
    const body = (g) => { g.moveTo(16, 0); g.lineTo(w - 16, 0); g.quadraticCurveTo(w + 4, 90, w - 8, h); g.lineTo(8, h); g.quadraticCurveTo(-4, 90, 16, 0); g.closePath(); };
    paintShape(g, w, h, body, { scale: 0.55, light: 0.42, dark: 0.62, outline: 3.6 });
    // brass bands
    for (const y of [18, 196]) paintShape(g, w, h, rr(4, y, w - 8, 14, 4), { img: IMG.gold, scale: 0.35, light: 0.35, dark: 0.6, outline: 2 });
    // rivets
    for (let i = 0; i < 6; i++) for (const y of [25, 203]) { g.fillStyle = "rgba(40,24,10,.75)"; g.beginPath(); g.arc(18 + i * 28, y, 2.4, 0, 7); g.fill(); }
    // chest cavity where the gears turn
    g.save(); g.beginPath(); g.arc(w / 2, 66, 44, 0, 7); g.clip();
    const cg = g.createRadialGradient(w / 2 - 10, 56, 4, w / 2, 66, 46); cg.addColorStop(0, "#3a2214"); cg.addColorStop(1, "#0e0604");
    g.fillStyle = cg; g.fillRect(0, 0, w, h); g.restore();
    // panel seams
    brush(g, (g) => { g.moveTo(w / 2, 160); g.lineTo(w / 2, 196); }, 2, 0.5, 2);
    brush(g, (g) => { g.moveTo(24, 50); g.lineTo(24, 180); }, 1.4, 0.3, 1);
  });
  const torso = part(torsoB, 88, 0);
  const gearA = part(gear(40, 14), 40, 40), gearB = part(gear(24, 10, 4), 24, 24), gearS = part(gear(22, 9, 4), 22, 22);
  const portB = bake(108, 108, (g) => {
    const ring = (g) => { g.arc(54, 54, 54, 0, 7); g.moveTo(54 + 43, 54); g.arc(54, 54, 43, 0, 7, true); };
    g.save(); g.beginPath(); ring(g); g.clip("evenodd");
    paintShape(g, 108, 108, (g) => g.rect(0, 0, 108, 108), { img: IMG.gold, scale: 0.35, light: 0.35, dark: 0.6, outline: 0 }); g.restore();
    brush(g, (g) => g.arc(54, 54, 54, 0, 7), 2.4); brush(g, (g) => g.arc(54, 54, 43, 0, 7), 2);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.fillStyle = "rgba(50,28,10,.8)"; g.beginPath(); g.arc(54 + Math.cos(a) * 48.5, 54 + Math.sin(a) * 48.5, 2.2, 0, 7); g.fill(); }
  }, 6);
  const port = part(portB, 54, 54);
  const neckB = bake(46, 30, (g, w, h) => paintShape(g, w, h, rr(0, 0, w, h, 6), { img: IMG.gold, scale: 0.35, light: 0.3, dark: 0.7, outline: 2.4 }));
  const neck = part(neckB, 23, 0);
  const headB = bake(140, 112, (g, w, h) => {
    const shape = (g) => { g.moveTo(14, 18); g.lineTo(w - 14, 8); g.lineTo(w - 4, h - 8); g.quadraticCurveTo(w / 2, h + 4, 4, h - 8); g.closePath(); };
    paintShape(g, w, h, shape, { scale: 0.5, light: 0.45, dark: 0.6, outline: 3.4 });
    paintShape(g, w, h, (g) => { g.moveTo(10, 28); g.lineTo(w - 10, 20); g.lineTo(w - 9, 36); g.lineTo(10, 44); g.closePath(); }, { img: IMG.gold, scale: 0.35, light: 0.35, dark: 0.6, outline: 2 });
    // eye socket
    g.save(); g.beginPath(); g.arc(w / 2, 68, 21, 0, 7); g.fillStyle = "#120804"; g.fill(); g.restore();
    paintShape(g, w, h, (g) => { g.arc(w / 2, 68, 25, 0, 7); g.moveTo(w / 2 + 19, 68); g.arc(w / 2, 68, 19, 0, 7, true); }, { img: IMG.gold, scale: 0.3, light: 0.4, dark: 0.5, outline: 1.8 });
    // steam vents on top
    for (const x of [36, w - 44]) { g.fillStyle = "#1a0c06"; g.beginPath(); g.roundRect(x, 12 - (x > 60 ? 2 : 0), 10, 6, 2); g.fill(); }
    // cheek marks, like a carved mask
    brush(g, (g) => { g.moveTo(26, 82); g.quadraticCurveTo(36, 92, 30, 100); }, 1.6, 0.4, 1);
    brush(g, (g) => { g.moveTo(w - 26, 82); g.quadraticCurveTo(w - 36, 92, w - 30, 100); }, 1.6, 0.4, 1);
  });
  const head = part(headB, 70, 108);
  // a cook's touch: cinnabar headband (tied at the back, tails flutter) and an indigo apron
  const bandB = bake(142, 18, (g, w, h) => {
    paintShape(g, w, h, (g) => { g.moveTo(0, 9); g.quadraticCurveTo(w / 2, 1, w, 2); g.lineTo(w, 12); g.quadraticCurveTo(w / 2, 11, 0, 18); g.closePath(); }, { img: IMG.slip, scale: 0.6, light: 0.3, dark: 0.5, wash: 0.2, outline: 2 });
    g.save(); g.globalCompositeOperation = "multiply"; g.fillStyle = "#c2402a"; g.fillRect(0, 0, w, h); g.restore();
  }, 6);
  const band = part(bandB, 71, 9); head.addChild(band); band.position.set(0, -76);
  const tailB = bake(26, 64, (g, w, h) => {
    paintShape(g, w, h, (g) => { g.moveTo(4, 0); g.lineTo(18, 0); g.quadraticCurveTo(26, 30, 20, 64); g.lineTo(8, 58); g.quadraticCurveTo(10, 30, 4, 0); g.closePath(); }, { img: IMG.slip, scale: 0.6, light: 0.2, dark: 0.5, wash: 0.2, outline: 1.8 });
    g.save(); g.globalCompositeOperation = "multiply"; g.fillStyle = "#b23a26"; g.fillRect(0, 0, w, h); g.restore();
  }, 6);
  const tails = [part(tailB, 10, 2), part(tailB, 10, 2)]; tails.forEach((tl, k) => { tl.position.set(-60, -80 + k * 4); tl.scale.set(0.8 - k * 0.15); head.addChildAt(tl, 0); });
  const apronB = bake(128, 132, (g, w, h) => {
    const shape = (g) => { g.moveTo(8, 0); g.lineTo(w - 8, 0); g.lineTo(w, h); g.quadraticCurveTo(w / 2, h - 8, 0, h); g.closePath(); };
    g.save(); g.beginPath(); shape(g); g.clip(); g.fillStyle = "#23304a"; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "multiply"; g.globalAlpha = 0.7; g.drawImage(IMG.silk, 300, 200, 300, 300, 0, 0, w, h);
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    const sh = g.createLinearGradient(0, 0, w, 0); sh.addColorStop(0, "rgba(255,170,100,.22)"); sh.addColorStop(1, "rgba(0,0,0,.45)"); g.fillStyle = sh; g.fillRect(0, 0, w, h);
    for (let x = 22; x < w; x += 26) { g.strokeStyle = "rgba(10,12,20,.35)"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 4); g.lineTo(x + (x - w / 2) * 0.08, h); g.stroke(); }
    g.font = "44px MaShanZheng"; g.textAlign = "center"; g.fillStyle = "rgba(232,222,200,.82)"; g.fillText("徒", w / 2, 96);
    g.restore(); brush(g, shape, 2.4, 0.6, 2);
  });
  const apron = part(apronB, 64, 0);
  const eyeCore = new PIXI.Sprite(softDot(32, [[0, "rgba(255,255,240,1)"], [0.35, "rgba(255,255,255,.9)"], [1, "rgba(255,255,255,0)"]]));
  eyeCore.anchor.set(0.5); eyeCore.scale.set(0.75); eyeCore.blendMode = "add";
  const eyeGlow = new PIXI.Sprite(softDot(64, [[0, "rgba(255,255,255,.85)"], [0.3, "rgba(255,255,255,.35)"], [1, "rgba(255,255,255,0)"]]));
  eyeGlow.anchor.set(0.5); eyeGlow.scale.set(1.6); eyeGlow.blendMode = "add";
  const armSeg = (len, wdt) => bake(wdt, len, (g, w, h) => {
    paintShape(g, w, h, rr(0, 0, w, h, w / 2), { scale: 0.45, light: 0.45, dark: 0.6, outline: 3 });
    paintShape(g, w, h, rr(-1, h * 0.42, w + 2, 9, 3), { img: IMG.gold, scale: 0.3, light: 0.3, dark: 0.6, outline: 1.6 });
  });
  const upperB = armSeg(124, 30), foreB = armSeg(118, 26);
  const clawB = bake(60, 64, (g, w, h) => {
    const p = (g) => { g.moveTo(22, 0); g.lineTo(38, 0); g.lineTo(42, 18); g.lineTo(58, 44); g.lineTo(50, 62); g.lineTo(44, 44); g.lineTo(34, 26); g.lineTo(30, 52); g.lineTo(26, 26); g.lineTo(16, 44); g.lineTo(10, 62); g.lineTo(2, 44); g.lineTo(18, 18); g.closePath(); };
    paintShape(g, w, h, p, { img: IMG.gold, scale: 0.35, light: 0.4, dark: 0.6, outline: 2.2 });
  });
  function makeArm() {
    const c = new PIXI.Container();
    const up = part(upperB, 15, 10), fo = part(foreB, 13, 10), cl = part(clawB, 30, 6), jt = part(gear(16, 8, 3), 16, 16), el = part(gear(13, 7, 3), 13, 13);
    c.addChild(up, fo, cl, el, jt); return { c, up, fo, cl, jt, el };
  }
  const armL = makeArm(), armR = makeArm();
  robot.addChild(armL.c, torso, apron, gearA, gearB, port, neck, head, eyeGlow, eyeCore, armR.c, gearS);
  const thinkMark = new PIXI.Text({ text: "？", style: { fontFamily: "MaShanZheng", fontSize: 92, fill: "#f1e2c4", stroke: { color: "#1d1510", width: 6 } } });
  thinkMark.anchor.set(0.5, 1); thinkMark.alpha = 0; L.fx.addChild(thinkMark);

  function ik(sx, sy, tx, ty, l1, l2, bendSign) {
    let dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy) || 1;
    const m = l1 + l2 - 1; if (d > m) { dx *= m / d; dy *= m / d; d = m; }
    const th = Math.atan2(dy, dx), a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const an = th + bendSign * a, ex = sx + Math.cos(an) * l1, ey = sy + Math.sin(an) * l1;
    return { ex, ey, hx: sx + dx, hy: sy + dy };
  }
  function poseArm(arm, sx, sy, tx, ty, bend, open) {
    const L1 = 104, L2 = 100, p = ik(sx, sy, tx, ty, L1, L2, bend);
    const a1 = Math.atan2(p.ey - sy, p.ex - sx), a2 = Math.atan2(p.hy - p.ey, p.hx - p.ex);
    arm.up.position.set(sx, sy); arm.up.rotation = a1 - Math.PI / 2;
    arm.fo.position.set(p.ex, p.ey); arm.fo.rotation = a2 - Math.PI / 2;
    arm.el.position.set(p.ex, p.ey); arm.jt.position.set(sx, sy);
    arm.cl.position.set(p.hx, p.hy); arm.cl.rotation = a2 - Math.PI / 2; arm.cl.scale.set(1 + open * 0.25, 1);
    return { x: p.hx + Math.cos(a2) * 34, y: p.hy + Math.sin(a2) * 34 };
  }

  // ---------- counter, tray, bucket, ingredients ----------
  const COUNTER_Y = 880;
  const counterB = bake(W + 40, 230, (g, w, h) => {
    paintShape(g, w, h, (g) => g.rect(0, 26, w, h - 26), { scale: 0.75, rot: 90, light: 0.3, dark: 0.45, wash: 0.45, outline: 0 });
    const cg = g.createLinearGradient(0, 26, 0, h); cg.addColorStop(0, "rgba(30,16,10,.25)"); cg.addColorStop(1, "rgba(12,6,3,.85)"); g.fillStyle = cg; g.fillRect(0, 26, w, h);
    for (let x = 140; x < w; x += 230 + rnd() * 60) brush(g, (g) => { g.moveTo(x, 30); g.lineTo(x + 2, h); }, 2.6, 0.55, 2);
    paintShape(g, w, h, rr(0, 0, w, 30, 4), { scale: 0.6, rot: 90, light: 0.5, dark: 0.35, wash: 0.3, outline: 3.4 });
    brush(g, (g) => { g.moveTo(0, 30); g.lineTo(w, 31); }, 4, 0.7);
  });
  const counter = part(counterB, 20, 0); counter.position.set(0, COUNTER_Y - 10); L.front.addChild(counter);
  const floorB = bake(W, 240, (g, w, h) => {
    paintShape(g, w, h, (g) => g.rect(0, 0, w, h), { scale: 0.9, rot: 90, light: 0.1, dark: 0.3, wash: 0.5, outline: 0 });
    g.fillStyle = "rgba(14,8,5,.72)"; g.fillRect(0, 0, w, h);
    for (let y = 40; y < h; y += 54) brush(g, (g) => { g.moveTo(0, y); g.lineTo(w, y + 3); }, 2, 0.5, 2);
  }, 0);
  const floor = new PIXI.Sprite(floorB.tex); floor.position.set(0, COUNTER_Y + 205); L.front.addChildAt(floor, 0);

  const trayB = bake(640, 34, (g, w, h) => {
    paintShape(g, w, h, (g) => { g.moveTo(0, 6); g.lineTo(w, 6); g.lineTo(w - 10, h); g.lineTo(10, h); g.closePath(); }, { scale: 0.4, rot: 90, light: 0.45, dark: 0.5, outline: 3 });
    paintShape(g, w, h, rr(0, 0, w, 9, 3), { scale: 0.4, rot: 90, light: 0.6, dark: 0.4, outline: 2 });
  });
  const trayC = new PIXI.Container(); L.front.addChild(trayC);
  const tray = part(trayB, 0, 0); tray.position.set(-70, 0); trayC.addChild(tray);

  const bucketB = bake(150, 130, (g, w, h) => {
    const shape = (g) => { g.moveTo(0, 6); g.lineTo(w, 6); g.lineTo(w - 14, h); g.lineTo(14, h); g.closePath(); };
    paintShape(g, w, h, shape, { scale: 0.45, light: 0.4, dark: 0.6, outline: 3.4 });
    for (let x = 24; x < w - 10; x += 22) brush(g, (g) => { g.moveTo(x, 8); g.lineTo(x + (x - w / 2) * -0.1, h - 2); }, 1.4, 0.35, 1);
    for (const y of [24, h - 26]) paintShape(g, w, h, (g) => { const k = y / h * 14; g.moveTo(k - 1, y); g.lineTo(w - k + 1, y); g.lineTo(w - k - 1, y + 10); g.lineTo(k + 1, y + 10); g.closePath(); }, { img: IMG.inkfill, scale: 0.5, light: 0.2, dark: 0.4, outline: 1.4 });
    g.fillStyle = "#140a05"; g.beginPath(); g.ellipse(w / 2, 7, w / 2 - 3, 7, 0, 0, 7); g.fill();
  });
  const BUCKET = { x: 640, y: COUNTER_Y - 116 };
  const bucket = part(bucketB, 75, 0); bucket.position.set(BUCKET.x, BUCKET.y); L.front.addChild(bucket);
  const fly = []; for (let i = 0; i < 3; i++) { const d = new PIXI.Graphics().circle(0, 0, 2.6).fill(0x140c08); d.alpha = 0; L.fx.addChild(d); fly.push(d); }

  // ingredients: Hokkei's eggplant, Hiroshige's fish (gone off), Shunman's spiny lobster
  const items = [
    { key: "eggplant", s: 0.4, slot: 0, rot: 0.1 },
    { key: "fish", s: 0.38, slot: 1, rot: -0.03, spoiled: true },
    { key: "lobster", s: 0.36, slot: 2, rot: 0.06 },
  ].map((it) => { const sp = new PIXI.Sprite(T(IMG[it.key])); sp.anchor.set(0.5, 0.92); sp.scale.set(it.s); sp.rotation = it.rot; L.front.addChild(sp); return { ...it, sp }; });
  for (const it of items) it.sp.filters = [new PIXI.filters.DropShadowFilter({ offset: { x: 5, y: 7 }, alpha: 0.55, blur: 3, color: 0x0a0503, quality: 3 })];
  items[0].sp.tint = 0xa47cc8; items[1].sp.tint = 0xb7bd8c; items[2].sp.tint = 0xd08a6a;
  L.front.addChild(bucket); // bucket draws in front of falling things

  // ---------- light, smoke and effects ----------
  const warm = softDot(128, [[0, "rgba(255,170,90,.9)"], [0.4, "rgba(255,120,50,.35)"], [1, "rgba(160,50,10,0)"]]);
  const fireLight = new PIXI.Sprite(warm); fireLight.anchor.set(0.5); fireLight.position.set(MOUTH.x, MOUTH.y); fireLight.blendMode = "add"; L.fx.addChild(fireLight);
  const fireWash = new PIXI.Sprite(warm); fireWash.anchor.set(0.5); fireWash.position.set(MOUTH.x + 80, MOUTH.y - 160); fireWash.scale.set(4.2, 3.4); fireWash.blendMode = "add"; L.fx.addChild(fireWash);
  const robotRim = new PIXI.Sprite(warm); robotRim.anchor.set(0.5); robotRim.position.set(BOT.x - 70, 640); robotRim.scale.set(1.4, 2.6); robotRim.blendMode = "add"; L.fx.addChild(robotRim);

  // god rays through the window, with dust turning in them
  const rayAng = Math.atan2(560, -260), rayLen = 700;
  const rayTex = (() => {
    const [c, g] = canvas(256, 512);
    for (let x = 0; x < 256; x++) {
      const u = x / 255, edge = Math.pow(Math.sin(u * Math.PI), 1.6), lattice = (Math.abs(u - 0.33) < 0.03 || Math.abs(u - 0.67) < 0.03) ? 0.35 : 1;
      const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, `rgba(255,214,150,${0.55 * edge * lattice})`); gr.addColorStop(0.55, `rgba(255,190,120,${0.22 * edge * lattice})`); gr.addColorStop(1, "rgba(255,170,100,0)");
      g.fillStyle = gr; g.fillRect(x, 0, 1, 512);
    }
    return T(c);
  })();
  const rays = [0, 1].map((k) => {
    const r = new PIXI.Sprite(rayTex); r.anchor.set(0.5, 0); r.position.set(WIN.x + 10 + k * 18, WIN.y - 10);
    r.width = WIN.r * (1.9 - k * 0.5); r.height = rayLen; r.rotation = rayAng - Math.PI / 2; r.blendMode = "add"; r.alpha = 0.3 - k * 0.1;
    L.fx.addChild(r); return r;
  });
  const dotTex = softDot(16, [[0, "rgba(255,240,210,1)"], [1, "rgba(255,240,210,0)"]]);
  const dust = [];
  for (let i = 0; i < 70; i++) { const d = new PIXI.Sprite(dotTex); d.anchor.set(0.5); d.blendMode = "add"; d.u = rnd(); d.v = rnd() - 0.5; d.ph = rnd() * 9; d.sc = 0.16 + rnd() * 0.26; L.fx.addChild(d); dust.push(d); }

  // steam (rising from the pot, and puffs from the robot) and embers
  const cloudTex = [cloud(128, 1), cloud(128, 2), cloud(128, 3)];
  const steamC = new PIXI.Container(); L.fx.addChild(steamC);
  const steam = [];
  function puff(x, y, o = {}) {
    const s = steam.find((p) => !p.on) || (() => { const p = new PIXI.Sprite(cloudTex[steam.length % 3]); p.anchor.set(0.5); steamC.addChild(p); steam.push(p); return p; })();
    Object.assign(s, { on: true, x0: x, y0: y, t: 0, life: o.life || 3.2, vx: o.vx ?? (rnd() - 0.5) * 14, vy: o.vy ?? -(38 + rnd() * 24), s0: o.s0 || 0.5, s1: o.s1 || 2.2, a: o.a || 0.5, spin: (rnd() - 0.5) * 0.6, tintC: o.tint || 0xfff0e0 });
    s.rotation = rnd() * 6; s.visible = true; s.position.set(x, y);
  }
  function stepSteam(dt) {
    for (const s of steam) {
      if (!s.on) continue;
      s.t += dt; const u = s.t / s.life;
      if (u >= 1) { s.on = false; s.visible = false; continue; }
      s.x = s.x0 + s.vx * s.t + Math.sin(s.t * 1.3 + s.y0) * 10 * u; s.y = s.y0 + s.vy * s.t;
      s.scale.set(lerp(s.s0, s.s1, easeOut(u))); s.rotation += s.spin * dt;
      s.alpha = s.a * Math.sin(Math.PI * Math.min(1, u * 1.1)) * (1 - u * 0.4); s.tint = s.tintC;
    }
  }
  const embers = [];
  for (let i = 0; i < 26; i++) { const e = new PIXI.Sprite(dotTex); e.anchor.set(0.5); e.blendMode = "add"; e.tint = 0xffa040; e.life = 0; L.fx.addChild(e); embers.push(e); }

  // ink splash (printed black from Hokkei's eggplants) and the cinnabar 对 seal
  const splashTex = (() => {
    const S = 360, [c, g] = canvas(S, S), cx = S / 2, cy = S / 2;
    g.fillStyle = "#000"; g.strokeStyle = "#000"; g.lineCap = "round";
    // central blot with a ragged, wet edge
    g.beginPath();
    for (let i = 0; i <= 120; i++) { const a = (i / 120) * Math.PI * 2, r = 34 + 16 * noise1(i * 0.35) + 7 * noise1(i * 1.9 + 4) + (H1(i) > 0.9 ? 14 : 0); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.78); }
    g.fill();
    // tapered tendrils thrown outwards, each ending in a bead
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + (rnd() - 0.5) * 0.4, len = 50 + rnd() * 110, w0 = 7 + rnd() * 8;
      for (let k = 0; k < 12; k++) {
        const u = k / 11, r = 28 + u * len, w = w0 * (1 - u * 0.85);
        g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.78, w / 2, 0, 7); g.fill();
      }
      const r = 34 + len + 8 + rnd() * 14; g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.78, 2.5 + rnd() * 5, 0, 7); g.fill();
    }
    // fine spatter
    for (let i = 0; i < 90; i++) { const a = rnd() * 7, d = 40 + Math.pow(rnd(), 0.6) * 130, r = Math.max(0.8, 6 * (1 - d / 180) * rnd() + 0.6); g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.78, r, 0, 7); g.fill(); }
    // printed-ink body, slightly soft like wet sumi on paper
    g.globalCompositeOperation = "source-in"; g.drawImage(IMG.inkfill, 0, 0, S, S);
    g.globalCompositeOperation = "source-atop"; g.fillStyle = "rgba(14,10,9,.6)"; g.fillRect(0, 0, S, S);
    const [c2, g2] = canvas(S, S); g2.filter = "blur(0.7px)"; g2.drawImage(c, 0, 0);
    return T(c2);
  })();
  const dropTex = (() => { const [c, g] = canvas(24, 24); const gr = g.createRadialGradient(12, 12, 0, 12, 12, 11); gr.addColorStop(0, "rgba(14,10,8,1)"); gr.addColorStop(0.75, "rgba(14,10,8,.95)"); gr.addColorStop(1, "rgba(14,10,8,0)"); g.fillStyle = gr; g.fillRect(0, 0, 24, 24); return T(c); })();
  const splash = new PIXI.Sprite(splashTex); splash.anchor.set(0.5); splash.position.set(BUCKET.x - 6, BUCKET.y - 14); splash.alpha = 0; L.front.addChild(splash);
  const drops = []; for (let i = 0; i < 18; i++) { const d = new PIXI.Sprite(dropTex); d.anchor.set(0.5); d.scale.set(0.25 + rnd() * 0.45); d.visible = false; L.fx.addChild(d); drops.push(d); }
  const sealTex = (() => {
    const S = 140, [c, g] = canvas(S, S);
    g.fillStyle = "#b5321e"; g.beginPath(); g.roundRect(10, 10, S - 20, S - 20, 10); g.fill();
    g.globalCompositeOperation = "destination-out";
    g.strokeStyle = "#000"; g.lineWidth = 6; g.beginPath(); g.roundRect(20, 20, S - 40, S - 40, 6); g.stroke();
    g.font = "92px MaShanZheng"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("对", S / 2, S / 2 + 6);
    for (let i = 0; i < 260; i++) { g.globalAlpha = 0.25 + rnd() * 0.6; g.beginPath(); g.arc(rnd() * S, rnd() * S, rnd() * 2.6, 0, 7); g.fill(); }
    for (let i = 0; i < 40; i++) { const e = rnd() * 4 | 0, p = 10 + rnd() * (S - 20); g.beginPath(); g.arc(e % 2 ? p : (e ? S - 10 : 10), e % 2 ? (e > 1 ? S - 10 : 10) : p, 2 + rnd() * 5, 0, 7); g.fill(); }
    return T(c);
  })();
  const seal = new PIXI.Sprite(sealTex); seal.anchor.set(0.5); seal.alpha = 0; seal.position.set(HATCH.x + 56, HATCH.y + 150); seal.rotation = -0.12; L.fx.addChild(seal);
  const scan = new PIXI.Graphics(); scan.blendMode = "add"; L.fx.addChild(scan);

  // depth of field: the near beam is out of focus (the window view is blurred too); a basket of eggplants sits on the counter
  const basket = new PIXI.Sprite(T(IMG.basket)); basket.anchor.set(0.5, 0.95); basket.scale.set(0.32); basket.position.set(225, COUNTER_Y + 4); basket.tint = 0xc8a084;
  basket.filters = [new PIXI.filters.DropShadowFilter({ offset: { x: 6, y: 6 }, alpha: 0.5, blur: 3, color: 0x0a0503 })]; L.front.addChild(basket);
  const fgBeam = new PIXI.Sprite(beamB.tex); fgBeam.position.set(-20, -30); fgBeam.scale.set(1, 1.3); fgBeam.tint = 0x2a1c14;
  fgBeam.filters = [new PIXI.BlurFilter({ strength: 7, quality: 3 })]; L.fg.addChild(fgBeam);

  // ---------- heat shimmer + steam wobble: a displacement map that follows the world ----------
  const DM = 6; // world px per map px
  const [dmC, dmG] = canvas(W / DM, H / DM);
  const [nzC, nzG] = canvas(64, 64);
  { const img = nzG.createImageData(64, 64); for (let i = 0; i < 64 * 64; i++) { img.data[i * 4] = 128 + (rnd() - 0.5) * 230; img.data[i * 4 + 1] = 128 + (rnd() - 0.5) * 230; img.data[i * 4 + 2] = 128; img.data[i * 4 + 3] = 255; } nzG.putImageData(img, 0, 0); }
  const [nzBig] = canvas(256, 256); { const g = nzBig.getContext("2d"); g.imageSmoothingEnabled = true; g.filter = "blur(5px)"; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) g.drawImage(nzC, x * 256, y * 256, 256, 256); g.filter = "none"; g.drawImage(nzBig, 0, 0); }
  const dmTex = T(dmC);
  const dmSprite = new PIXI.Sprite(dmTex); dmSprite.scale.set(DM); dmSprite.renderable = false; world.addChild(dmSprite);
  const shimmer = new PIXI.DisplacementFilter({ sprite: dmSprite, scale: 9 });
  function drawDisplacement(t) {
    const g = dmG, w = dmC.width, h = dmC.height;
    g.globalCompositeOperation = "source-over"; g.fillStyle = "rgb(128,128,128)"; g.fillRect(0, 0, w, h);
    // heat column above the pot and the steam
    const cx = (STOVE.x + STOVE.w / 2) / DM, top = 120 / DM, bot = (STOVE.y + 20) / DM;
    g.save(); g.beginPath(); g.ellipse(cx, (top + bot) / 2, 150 / DM, (bot - top) / 2, 0, 0, 7); g.clip();
    const off = (t * 34) % 256;
    g.globalAlpha = 0.9; g.drawImage(nzBig, 0, off - 256, 256 / DM * 1.6, 256 / DM * 1.6); g.drawImage(nzBig, 0, off, 256 / DM * 1.6, 256 / DM * 1.6);
    for (let y = -256; y < h; y += 256 / DM * 1.6) g.drawImage(nzBig, cx - 30, y + (t * 22) % (256 / DM * 1.6) - 10, 256 / DM * 1.6, 256 / DM * 1.6);
    g.restore();
    // feather the edges back to neutral grey
    g.globalCompositeOperation = "source-over";
    const fe = g.createRadialGradient(cx, (top + bot) / 2, 8, cx, (top + bot) / 2, 160 / DM);
    fe.addColorStop(0, "rgba(128,128,128,0)"); fe.addColorStop(1, "rgba(128,128,128,1)");
    g.fillStyle = fe; g.fillRect(0, 0, w, h);
    dmTex.source.update();
  }

  // ---------- colour grade, grain, vignette ----------
  const grade = new PIXI.filters.AdjustmentFilter({ gamma: 0.96, contrast: 1.18, saturation: 1.08, brightness: 1.0, red: 1.04, green: 1.0, blue: 0.94 });
  world.filters = [shimmer, grade];
  const overlay = new PIXI.Container(); app.stage.addChild(overlay);
  const grainTex = (() => {
    const [c, g] = canvas(512, 512);
    g.drawImage(IMG.slip, 0, 0, 900, 475, 0, 0, 512, 512);
    const d = g.getImageData(0, 0, 512, 512), p = d.data; let m = 0; for (let i = 0; i < p.length; i += 4) m += p[i]; m /= p.length / 4;
    for (let i = 0; i < p.length; i += 4) { const v = clamp(235 + (p[i] - m) * 2.6 + (rnd() - 0.5) * 26, 0, 255); p[i] = v; p[i + 1] = v * 0.97; p[i + 2] = v * 0.9; }
    g.putImageData(d, 0, 0); return T(c);
  })();
  const grain = new PIXI.TilingSprite({ texture: grainTex, width: 10, height: 10 }); grain.blendMode = "multiply"; grain.alpha = 0.38; overlay.addChild(grain);
  const vignette = new PIXI.Sprite(softDot(256, [[0, "rgba(0,0,0,0)"], [0.55, "rgba(10,5,2,.08)"], [0.85, "rgba(10,5,2,.6)"], [1, "rgba(6,3,1,.92)"]]));
  vignette.anchor.set(0.5); overlay.addChild(vignette);

  // ---------- camera ----------
  const FOCUS = { x0: 380, x1: 1020, y0: 210, y1: 1160 };
  let base = { s: 1, cx: 700, cy: 680 };
  function layout() {
    const vw = app.screen.width, vh = app.screen.height;
    const s = Math.max(Math.min(vw / (FOCUS.x1 - FOCUS.x0), vh / (FOCUS.y1 - FOCUS.y0)), vw / (W - 60), vh / (H - 40));
    base = { s, cx: 700, cy: clamp(vh / s / 2, (FOCUS.y0 + FOCUS.y1) / 2, H - vh / s / 2 - 10) };
    if (vw > vh) base.cx = clamp(620, vw / s / 2 + 20, W - vw / s / 2 - 20);
    grain.width = vw; grain.height = vh; grain.tileScale.set(Math.max(0.6, vw / 1400));
    vignette.position.set(vw / 2, vh / 2); vignette.width = vw * 1.25; vignette.height = vh * 1.2;
  }
  window.addEventListener("resize", layout); layout();
  function camera(t) {
    const z = 1 + 0.035 * ease(clamp(t / 20, 0, 1)), s = base.s * z;
    const dx = Math.sin(t * 0.21) * 10 + track([[0, 0], [5, 0], [7, 12], [17, 12], [19, -6]], t), dy = Math.sin(t * 0.17 + 1) * 5;
    world.scale.set(s);
    const cx = base.cx + dx, cy = base.cy + dy;
    world.position.set(app.screen.width / 2 - cx * s, app.screen.height / 2 - cy * s);
    for (const k in L) { const d = L[k].depth; L[k].position.set((cx - base.cx) * (1 - d) * 1.6 + (d - 1) * (cx - 700) * 0.3, (cy - base.cy) * (1 - d)); }
  }

  // ---------- the scripted sequence ----------
  const $ = (id) => document.getElementById(id);
  const cards = [$("card1"), $("card2")];
  const CAPTIONS = [
    [0, "黄昏的后厨。木人只照你写的规则做事。"],
    [2.6, "托盘送来三样食材"],
    [5.0, "茄子。木人从上往下看规则……"],
    [7.4, "第一条对上了——上桌"],
    [10.2, "一条鱼，闻着不太对……"],
    [12.7, "第二条对上了——扔掉"],
    [15.2, "这是什么？从没见过"],
    [17.8, "一条规则都对不上，木人卡住了"],
    [19.9, "少了一条“否则”"],
  ];
  // card states: [time, card index, state]
  const CARD_EVENTS = [
    [6.4, 0, "check"], [7.4, 0, "yes"],
    [9.6, 0, ""], [11.4, 0, "check"], [12.0, 0, "no"], [12.1, 1, "check"], [12.7, 1, "yes"],
    [14.6, 0, ""], [14.6, 1, ""], [16.4, 0, "check"], [17.0, 0, "no"], [17.1, 1, "check"], [17.7, 1, "no"],
  ];
  const TRAY = [[0, 760], [2.6, 760], [4.6, 0], [9.4, 0], [10.2, -190], [14.4, -190], [15.2, -380]];
  const slotX = (i, t) => 922 + i * 190 + track(TRAY, t);
  const TRAY_Y = COUNTER_Y + 2;
  const INSPECT = [886, 506];
  // right claw target through the whole sequence
  const REST = [890, 800];
  const CLAW = (t) => track([
    [0, REST], [5.0, REST], [5.8, [922, 846]], [6.0, [922, 846]], [6.5, INSPECT], [7.9, INSPECT], [8.8, [962, 712]], [9.0, [962, 712]], [9.7, REST],
    [10.2, REST], [10.9, [922, 846]], [11.1, [922, 846]], [11.5, INSPECT], [12.8, INSPECT], [13.15, [905, 600]], [13.45, [720, 720]], [14.2, REST],
    [15.2, REST], [15.9, [922, 846]], [16.1, [922, 846]], [16.5, INSPECT], [23, INSPECT],
  ], t);
  const HELD = [[5.95, 8.95], [11.05, 13.4], [16.05, 99]]; // when each item is in the claw
  const THROW = { t0: 13.4, t1: 14.0 };
  const STUCK = 17.8;
  let ventT = 0, lastT = 0, cardState = ["", ""], capIdx = -1, puffT = 0, splashT = -1, sealT = -1;

  function resetSequence() {
    cardState = ["", ""]; cards.forEach((c) => (c.className = "card")); capIdx = -1; splashT = -1; sealT = -1;
    splash.alpha = 0; seal.alpha = 0; drops.forEach((d) => (d.visible = false));
  }

  function update(t, dt) {
    const tt = t % LOOP;
    if (tt < lastT) resetSequence();
    lastT = tt;
    camera(tt);
    $("fade").style.opacity = tt < 0.6 ? 1 - tt / 0.6 : tt > LOOP - 1.0 ? (tt - (LOOP - 1.0)) / 0.9 : 0;

    // captions & cards
    let ci = 0; CAPTIONS.forEach(([s], i) => { if (tt >= s) ci = i; });
    if (ci !== capIdx) { capIdx = ci; $("caption").textContent = CAPTIONS[ci][1]; }
    const want = ["", ""]; for (const [s, k, st] of CARD_EVENTS) if (tt >= s) want[k] = st;
    if (tt > STUCK + 0.2) want[0] = want[1] = "no";
    for (let k = 0; k < 2; k++) if (want[k] !== cardState[k]) { cardState[k] = want[k]; cards[k].className = "card " + want[k]; }

    // fire: layered noise flicker drives every warm light in the room
    const f = fbm(t * 2.3), f2 = fbm(t * 7.1 + 4);
    const fire = 0.72 + 0.28 * f + 0.12 * f2;
    flames.forEach((fl, i) => { const n = fbm(t * 6 + fl.ph); fl.scale.set(0.55 + 0.25 * n, fl.base * (0.65 + 0.6 * n)); fl.skew.x = (noise1(t * 3 + i) - 0.5) * 0.4; fl.alpha = 0.75 + 0.25 * n; });
    coal.alpha = 0.6 + 0.4 * f2;
    fireLight.scale.set(2.3 + f * 0.4); fireLight.alpha = 0.5 * fire;
    fireWash.alpha = 0.07 + 0.08 * fire;
    robotRim.alpha = 0.1 + 0.12 * fire;
    const warmTint = (k, lo = 0.62) => { const v = clamp(k, 0, 1), m = lo + (1 - lo) * v; return (Math.round(255 * m) << 16) | (Math.round((196 + 40 * v) * m) << 8) | Math.round((160 + 60 * v) * m); };
    wall.tint = warmTint(fire, 0.7); stove.tint = warmTint(0.4 + fire * 0.6, 0.75);
    for (const p of [torso, head, armL.up, armL.fo, armR.up, armR.fo, apron]) p.tint = warmTint(0.3 + fire * 0.7, 0.72);
    rays.forEach((r, k) => (r.alpha = (0.4 - k * 0.12) * (0.85 + 0.15 * Math.sin(t * 0.6 + k))));
    skyGlow.alpha = 0.3 + 0.05 * Math.sin(t * 0.5);

    // embers
    for (const e of embers) {
      if (e.life <= 0 && rnd() < dt * 2.2) { e.life = 1.2 + rnd() * 1.4; e.max = e.life; e.x = MOUTH.x + (rnd() - 0.5) * 70; e.y = MOUTH.y - 30; e.vx = (rnd() - 0.5) * 30; e.vy = -40 - rnd() * 50; }
      if (e.life > 0) { e.life -= dt; e.x += (e.vx + Math.sin(t * 4 + e.max * 9) * 18) * dt; e.y += e.vy * dt; e.alpha = clamp(e.life / e.max, 0, 1) * (0.6 + 0.4 * noise1(t * 20 + e.max * 7)); e.scale.set(0.18); }
      e.visible = e.life > 0;
    }
    // dust in the light
    const dirx = Math.cos(rayAng), diry = Math.sin(rayAng), px = -diry, py = dirx;
    for (const d of dust) {
      d.u += dt * (0.006 + 0.004 * Math.sin(d.ph + t * 0.3)); if (d.u > 1) d.u -= 1;
      d.v += Math.sin(t * 0.7 + d.ph) * dt * 0.03;
      const along = d.u * rayLen * 0.9, across = d.v * WIN.r * 1.6 * (0.6 + d.u * 0.6);
      d.x = WIN.x + 10 + dirx * along + px * across; d.y = WIN.y - 10 + diry * along + py * across;
      d.alpha = (1 - d.u) * (1 - Math.abs(d.v) * 1.6) * (0.35 + 0.65 * Math.max(0, Math.sin(t * 1.3 + d.ph * 3))) * 0.9;
      d.scale.set(d.sc);
    }
    // steam from the pot
    puffT -= dt;
    if (puffT <= 0) { puffT = 0.16 + rnd() * 0.12; puff(STOVE.x + STOVE.w / 2 + (rnd() - 0.5) * 40, STOVE.y - 110, { a: 0.24, s0: 0.5, s1: 2.6, life: 3.8, tint: 0xffe4c8 }); }

    // robot body: idle bob, turning gears, head following the work
    const stuck = tt >= STUCK;
    const shake = stuck ? (noise1(t * 30) - 0.5) * 6 * (tt < 21 ? 1 : 0.4) : 0;
    const bob = Math.sin(t * 1.8) * 3.5;
    robot.position.set(shake, bob);
    botShadow.alpha = 0.45 + 0.25 * fire; botShadow.position.set(BOT.x + 70 + f2 * 10 + shake, BOT.top + 210 + bob);
    torso.position.set(BOT.x, BOT.top + 120);
    const thinking = (tt > 6.3 && tt < 7.5) || (tt > 11.35 && tt < 12.75) || (tt > 16.35 && tt < 17.8);
    const gearSpeed = stuck ? Math.sin(t * 9) * 5 : thinking ? 5 : 0.9;
    gearA.rotation += gearSpeed * dt; gearB.rotation -= gearSpeed * 1.7 * dt; gearS.rotation += gearSpeed * 1.2 * dt;
    gearA.position.set(BOT.x - 8, BOT.top + 182); gearB.position.set(BOT.x + 26, BOT.top + 202); port.position.set(BOT.x, BOT.top + 186);
    neck.position.set(BOT.x, BOT.top + 98);
    apron.position.set(BOT.x, BOT.top + 236); apron.skew.x = Math.sin(t * 1.3) * 0.02;
    tails.forEach((tl, k) => (tl.rotation = 0.38 + k * 0.3 + Math.sin(t * 2.2 + k) * 0.1 + fbm(t * 1.7 + k) * 0.2 + (stuck ? Math.sin(t * 30) * 0.15 : 0)));
    const look = clamp((CLAW(tt)[0] - 820) / 200, -1, 1);
    head.position.set(BOT.x + look * 4, BOT.top + 112); head.rotation = look * 0.08 + (thinking ? Math.sin(t * 3) * 0.03 : 0) + (stuck ? (noise1(t * 22) - 0.5) * 0.12 : 0);
    const eyeX = head.x + Math.sin(head.rotation) * 40, eyeY = head.y - 40;
    // eye: amber by firelight, cyan while reading the rules, green when served, red when stuck
    let eyeCol = 0xffb050, eyeA = 0.75 + 0.25 * fire;
    if (thinking) { eyeCol = 0x8fe8ff; eyeA = 0.8 + 0.2 * Math.sin(t * 12); }
    if ((tt > 7.4 && tt < 9.2) || (tt > 12.7 && tt < 13.6)) eyeCol = 0xb8ff9a;
    if (stuck) { eyeCol = 0xff4a30; eyeA = 0.55 + 0.45 * (noise1(t * 14) > 0.45 ? 1 : 0.3); }
    eyeCore.position.set(eyeX + look * 3, eyeY); eyeGlow.position.set(eyeX + look * 3, eyeY);
    eyeCore.tint = eyeCol; eyeGlow.tint = eyeCol; eyeCore.alpha = eyeA; eyeGlow.alpha = eyeA * 0.8; eyeGlow.scale.set(1.5 + 0.2 * fire);
    gearS.position.set(BOT.x + 86, BOT.top + 152);

    // arms
    const [cx, cy] = CLAW(tt);
    const open = HELD.some(([a, b]) => tt >= a - 0.25 && tt < a) || (tt > 8.85 && tt < 9.2) ? 1 : 0;
    const hand = poseArm(armR, BOT.x + 86, BOT.top + 152 + bob * 0.2, cx + shake, cy, 1, open);
    poseArm(armL, BOT.x - 86, BOT.top + 152, BOT.x - 104 + Math.sin(t * 1.1) * 4, BOT.top + 330 + Math.sin(t * 1.8) * 4, -1, 0);

    // tray and ingredients
    trayC.position.set(slotX(0, tt) - 30, TRAY_Y - 8);
    items.forEach((it, i) => {
      const sp = it.sp, [h0, h1] = HELD[i];
      sp.visible = true; sp.alpha = 1;
      if (tt < h0) { sp.position.set(slotX(i, tt), TRAY_Y); sp.rotation = it.rot; }
      else if (tt < h1) { sp.position.set(hand.x, hand.y + sp.height * 0.45); sp.rotation = it.rot + Math.sin(t * 2) * 0.03 + (stuck && i === 2 ? shake * 0.01 : 0); }
      else if (i === 0) { sp.position.set(962, HATCH.y + HATCH.h - 14); sp.rotation = 0.02; }
      else if (i === 1) {
        const u = clamp((tt - THROW.t0) / (THROW.t1 - THROW.t0), 0, 1);
        const sx = 760, sy = 640, ex = BUCKET.x, ey = BUCKET.y + 46;
        sp.position.set(lerp(sx, ex, u), lerp(sy, ey, u) - Math.sin(u * Math.PI) * 150); sp.rotation = it.rot - u * 5.5;
        sp.visible = u < 1;
      }
    });
    // spoiled fish: a few flies
    const fishSp = items[1].sp;
    fly.forEach((d, k) => {
      const on = fishSp.visible && tt < THROW.t1 && tt > 3; d.alpha = on ? 0.85 : 0;
      d.position.set(fishSp.x + Math.cos(t * (5 + k) + k * 2) * (30 + k * 12), fishSp.y - 50 + Math.sin(t * (7 + k) + k) * 18);
    });
    // scanning light from the eye onto the item being judged
    scan.clear();
    if (thinking) {
      const it = items.find((it, i) => tt >= HELD[i][0] && tt < HELD[i][1]);
      if (it) {
        const sx = it.sp.x, sy = it.sp.y - it.sp.height * 0.45, sw = it.sp.width * 0.42, k = 0.12 + 0.06 * Math.sin(t * 16);
        scan.poly([eyeX, eyeY, sx - sw, sy - 20 + Math.sin(t * 5) * 20, sx + sw, sy + 10 + Math.sin(t * 5) * 20]).fill({ color: 0x8fe8ff, alpha: k });
      }
    }

    // served: the cinnabar seal comes down
    if (tt >= 9.0 && sealT < 0) sealT = tt;
    if (sealT >= 0) { const u = clamp((tt - sealT) / 0.28, 0, 1); seal.alpha = clamp(u * 2, 0, 0.95); seal.scale.set(lerp(1.9, 0.62, backOut(u))); }
    // thrown away: ink splash and flying drops
    if (tt >= THROW.t1 && splashT < 0) {
      splashT = tt;
      drops.forEach((d) => { d.visible = true; d.x0 = BUCKET.x + (rnd() - 0.5) * 40; d.y0 = BUCKET.y - 4; d.vx = (rnd() - 0.5) * 420; d.vy = -160 - rnd() * 320; });
    }
    if (splashT >= 0) {
      const u = clamp((tt - splashT) / 0.22, 0, 1), age = tt - splashT;
      splash.alpha = 0.9 * clamp(1 - (age - 4) / 2, 0, 1); splash.scale.set(lerp(0.15, 0.86, easeOut(u)), lerp(0.15, 0.7, easeOut(u)));
      drops.forEach((d) => { d.position.set(d.x0 + d.vx * age, d.y0 + d.vy * age + 600 * age * age); d.visible = age < 1.2 && d.y < COUNTER_Y + 20; });
    }

    // stuck: ? mark, steam venting from the head, eye flashing red
    if (stuck) {
      ventT -= dt;
      if (ventT <= 0) {
        ventT = 0.28 + rnd() * 0.2;
        for (const vx of [-1, 1]) puff(head.x + vx * 30, head.y - 100, { vx: vx * (50 + rnd() * 50), vy: -110 - rnd() * 50, s0: 0.3, s1: 1.6, life: 1.5, a: 0.75, tint: 0xfff6ea });
      }
    }
    thinkMark.alpha = stuck ? clamp((tt - STUCK) * 3, 0, 1) : thinking && tt > 16 ? 0.0 : 0;
    thinkMark.position.set(head.x - 92, head.y - 96 + Math.sin(t * 3) * 4); thinkMark.rotation = 0.12 + Math.sin(t * 2) * 0.05;
    thinkMark.scale.set(stuck ? lerp(1.6, 1, backOut(clamp((tt - STUCK) * 2.5, 0, 1))) : 1);

    stepSteam(dt);
    drawDisplacement(t);
  }

  // ---------- run ----------
  let clock = 0;
  if (Q.has("t")) { const t0 = parseFloat(Q.get("t")); for (let x = 0; x < t0; x += 1 / 30) update(x, 1 / 30); clock = t0; }
  if (CAPTURE) {
    window.__frame = (dt) => { clock += dt; update(clock, dt); app.render(); return clock; };
    window.__seek = (t) => { resetSequence(); lastT = 0; for (let x = clock = 0; x < t; x += 1 / 30) update(x, 1 / 30); clock = t; app.render(); };
    update(clock, 0.001); app.render();
  } else {
    app.ticker.add((tk) => { const dt = Math.min(0.05, tk.deltaMS / 1000); clock += dt; update(clock, dt); });
  }
  window.__ready = true;
})();
