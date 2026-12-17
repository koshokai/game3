// 机器人学徒 · 3D 后厨
// three.js kitchen behind the same window.Kitchen API the game already uses (init, load, process, clear, cheer,
// setBoss, bossBeaten, setView, speed, foodIcon, robotFace, robotPortrait, bossPortrait).
// Poly Haven CC0 models / textures / HDRI; the robot, food, people, belt and effects are built here.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const ASSET = "assets/";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeIO = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const H1 = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const noise1 = (x) => { const i = Math.floor(x), f = x - i; return lerp(H1(i), H1(i + 1), f * f * (3 - 2 * f)); };
const std = (o) => new THREE.MeshStandardMaterial(o);
const phys = (o) => new THREE.MeshPhysicalMaterial(o);
const shade = (m) => { m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return m; };
function canvasTex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

let speed = 1;
let T = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms / speed));
// tweens run on the render clock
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

// ---------------------------------------------------------------- scene
let renderer, composer, scene, camera, cv, ready = false;
const view = { top: 60, bottom: 300, z: 1 };
const pending = [];
const whenReady = () => (ready ? Promise.resolve() : new Promise((r) => pending.push(r)));

const COUNTER_Y = 0.92;
const HATCH = { x: -1.75, w: 1.1, y0: 0.98, y1: 1.78 };
const SERVE = V3(-1.75, COUNTER_Y + 0.08, -1.08);
const FRY = V3(-0.72, COUNTER_Y + 0.1, 0.0);
const BOT = V3(0.08, 0, -0.6);
const BELT = { x0: 0.5, x1: 3.4, z: 0.06, y: COUNTER_Y + 0.08 };
const SLOT = (i) => 0.66 + i * 0.44;
const TRASH = V3(0.66, 0, 0.64);
const BOSS_X = 1.4, BOSS_Z = -0.82;

let bot, armR, armL, head, eyeCanvas, eyeTex, ears = [], chestMat, lamps = [], panGlow, ringMat, beltTex, rollers = [], trash, trashTop = 0.6, pan, panTop = 1.0;
let mood = "idle", moodUntil = 0, stuckUntil = 0, shakeAmp = 0, hop = 0;
const botState = { x: BOT.x, lean: 0 };
const handR = { x: 0.62, y: 1.05, z: -0.2, w: 0 };       // arm target (world) and how far it reaches from rest
let held = null, slip = null, slipSprite;
let items = [], showTemp = false;
const customers = [];
let boss = null;
const puffs = [], sparks = [], badges = [];
let beltPos = 0;

async function build(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x2a1f1a);
  camera = new THREE.PerspectiveCamera(34, 1, 0.05, 60);

  await Promise.all([document.fonts.load("40px NotoSansSC"), document.fonts.load("40px ZCOOLKuaiLe")]).catch(() => {});
  const [hdrBuf, models] = await Promise.all([
    fetch(ASSET + "hdri/comfy_cafe.hdr").then((r) => r.arrayBuffer()),
    loadModels(["brass_pan_01", "metal_trash_can", "wall_clock", "vintage_electric_kettle", "jug_01", "wooden_spoon", "pot_enamel_01"]),
  ]);
  const hdr = new RGBELoader().parse(hdrBuf);
  const eq = new THREE.DataTexture(hdr.data, hdr.width, hdr.height, THREE.RGBAFormat, hdr.type);
  eq.mapping = THREE.EquirectangularReflectionMapping; eq.needsUpdate = true;
  scene.environment = new THREE.PMREMGenerator(renderer).fromEquirectangular(eq).texture;
  scene.environmentIntensity = 0.55;

  const tl = new THREE.TextureLoader();
  const tex = (k, rx = 1, ry = rx, srgb = true) => { const t = tl.load(ASSET + "tex/" + k + ".webp"); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t; };

  // ---- room
  const wallTex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = "#cfe3da"; g.fillRect(0, 0, w, h);
    const th = 64, tw = 128; let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let row = 0; row < h / th; row++) for (let c = -1; c < w / tw + 1; c++) {
      const x = c * tw + (row % 2) * tw / 2, y = row * th, v = 0.94 + r() * 0.06;
      const gr = g.createLinearGradient(x, y, x, y + th); gr.addColorStop(0, `rgb(${226 * v},${240 * v},${233 * v})`); gr.addColorStop(1, `rgb(${196 * v},${218 * v},${208 * v})`);
      g.fillStyle = gr; g.beginPath(); g.roundRect(x + 3, y + 3, tw - 6, th - 6, 8); g.fill();
      g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(x + 10, y + 7, tw - 30, 4);
    }
  });
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  const wallMat = (w, h) => { const t = wallTex.clone(); t.needsUpdate = true; t.repeat.set(w / 1.8, h / 1.8); return std({ map: t, roughness: 0.25 }); };
  const wallPiece = (x0, x1, y0, y1) => { const w = x1 - x0, h = y1 - y0, m = shade(new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat(w, h))); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, -1.25); m.material.map.offset.set(x0 / 1.8, y0 / 1.8); scene.add(m); };
  const hx0 = HATCH.x - HATCH.w / 2, hx1 = HATCH.x + HATCH.w / 2;
  wallPiece(-6, hx0, 0, 4.2); wallPiece(hx1, 6, 0, 4.2); wallPiece(hx0, hx1, 0, HATCH.y0); wallPiece(hx0, hx1, HATCH.y1, 4.2);
  const floor = shade(new THREE.Mesh(new THREE.PlaneGeometry(12, 7), std({ map: tex("interior_tiles_diff", 8, 4.6), normalMap: tex("interior_tiles_nor", 8, 4.6, false), roughnessMap: tex("interior_tiles_rough", 8, 4.6, false) })));
  floor.rotation.x = -Math.PI / 2; floor.position.z = 2; scene.add(floor);

  // the hatch to the dining room: warm light, a back wall, customers
  const frameMat = std({ color: 0xf6efe2, roughness: 0.5 });
  for (const [w, h, x, y] of [[HATCH.w + 0.12, 0.08, HATCH.x, HATCH.y1 + 0.02], [0.07, HATCH.y1 - HATCH.y0, hx0 - 0.02, (HATCH.y0 + HATCH.y1) / 2], [0.07, HATCH.y1 - HATCH.y0, hx1 + 0.02, (HATCH.y0 + HATCH.y1) / 2]]) {
    const b = shade(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), frameMat)); b.position.set(x, y, -1.22); scene.add(b);
  }
  const woodTop = std({ map: tex("wood_table_001_diff", 3, 0.5), normalMap: tex("wood_table_001_nor", 3, 0.5, false), roughnessMap: tex("wood_table_001_rough", 3, 0.5, false), color: 0xffe2c8 });
  const ledge = shade(new THREE.Mesh(new RoundedBoxGeometry(HATCH.w + 0.2, 0.05, 0.42, 2, 0.015), woodTop)); ledge.position.set(HATCH.x, HATCH.y0 + 0.005, -1.17); scene.add(ledge);
  const dining = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), std({ color: 0xc9874e, roughness: 0.9 })); dining.position.set(HATCH.x, 1.4, -2.6); scene.add(dining);
  const dfloor = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.5), std({ color: 0x6a3e24 })); dfloor.rotation.x = -Math.PI / 2; dfloor.position.set(HATCH.x, 0.0, -1.95); scene.add(dfloor);
  const lampD = new THREE.PointLight(0xffb36a, 4, 3, 1.6); lampD.position.set(HATCH.x, 2.1, -1.9); scene.add(lampD);
  const shadeD = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 24, 1, true), std({ color: 0xd9472f, side: THREE.DoubleSide })); shadeD.position.set(HATCH.x, 2.05, -1.9); scene.add(shadeD);
  const bulbD = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 1.2), toneMapped: false })); bulbD.position.set(HATCH.x, 1.98, -1.9); scene.add(bulbD);
  const noren = canvasTex(512, 128, (g, w, h) => {
    for (let k = 0; k < 3; k++) { g.fillStyle = "#26466e"; g.fillRect(k * w / 3 + 3, 0, w / 3 - 6, h); }
    g.fillStyle = "#f3ead8"; g.font = "bold 64px ZCOOLKuaiLe, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    ["出", "菜", "口"].forEach((c, k) => g.fillText(c, k * w / 3 + w / 6, h / 2 + 4));
  });
  const nm = new THREE.Mesh(new THREE.PlaneGeometry(HATCH.w, 0.26), std({ map: noren, roughness: 0.9, side: THREE.DoubleSide })); nm.position.set(HATCH.x, HATCH.y1 - 0.13, -1.2); scene.add(nm);
  ["youth", "teacher", "uncle"].forEach((k, i) => { const f = makeFigure(k); f.root.position.set(HATCH.x - 0.36 + i * 0.36, 0, -1.75 - (i % 2) * 0.12); f.root.rotation.y = (i - 1) * -0.2; scene.add(f.root); customers.push(f); });

  // window on the right with evening sky
  const sky = canvasTex(256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#ffd9a0"); gr.addColorStop(0.6, "#ffb070"); gr.addColorStop(1, "#ff9a6a"); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(255,255,255,.5)"; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(40 + i * 50, 70 + (i % 2) * 30, 40, 10, 0, 0, 7); g.fill(); } });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.75), new THREE.MeshBasicMaterial({ map: sky, toneMapped: false, color: new THREE.Color(1.6, 1.5, 1.4) })); win.position.set(1.05, 2.1, -1.24); scene.add(win);
  for (const [w, h, x, y] of [[1.12, 0.07, 0, 0.41], [1.12, 0.07, 0, -0.41], [0.07, 0.88, -0.53, 0], [0.07, 0.88, 0.53, 0], [0.04, 0.75, 0, 0], [1.0, 0.04, 0, 0]]) {
    const b = shade(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), frameMat)); b.position.set(1.05 + x, 2.1 + y, -1.21); scene.add(b);
  }

  // lights
  const sun = new THREE.DirectionalLight(0xffd2a0, 2.5);
  sun.position.set(2.4, 4.2, 2.8); sun.target.position.set(0, 0.9, -0.4);
  sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -3.2, right: 3.2, top: 3, bottom: -1.5, near: 0.5, far: 10 });
  scene.add(sun, sun.target, new THREE.HemisphereLight(0xfff1e0, 0x4a3a30, 0.5));
  panGlow = new THREE.PointLight(0xff7a30, 0, 1.6, 2); panGlow.position.set(FRY.x, FRY.y + 0.2, FRY.z + 0.1); scene.add(panGlow);

  // counter, shelf, clock
  const cab = shade(new THREE.Mesh(new RoundedBoxGeometry(6.6, COUNTER_Y - 0.05, 0.62, 4, 0.03), std({ color: 0x2f7f86, roughness: 0.55 }))); cab.position.set(0.2, (COUNTER_Y - 0.05) / 2, 0); scene.add(cab);
  for (let i = 0; i < 8; i++) {
    const x = -2.85 + i * 0.84;
    const door = shade(new THREE.Mesh(new RoundedBoxGeometry(0.8, 0.62, 0.02, 3, 0.012), std({ color: 0x37919a, roughness: 0.5 }))); door.position.set(x, 0.45, 0.315); scene.add(door);
    const knob = shade(new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), std({ color: 0xd9b25c, metalness: 1, roughness: 0.25 }))); knob.position.set(x + (i % 2 ? -0.3 : 0.3), 0.62, 0.34); scene.add(knob);
  }
  const top = shade(new THREE.Mesh(new RoundedBoxGeometry(6.7, 0.06, 0.7, 3, 0.02), woodTop)); top.position.set(0.2, COUNTER_Y - 0.03, 0); scene.add(top);
  const shelf = shade(new THREE.Mesh(new RoundedBoxGeometry(1.2, 0.04, 0.24, 2, 0.01), woodTop)); shelf.position.set(-0.45, 1.85, -1.12); scene.add(shelf);
  const kettle = prop(models.vintage_electric_kettle, 0.26); kettle.position.set(-0.8, 1.87, -1.12); kettle.rotation.y = 0.5; scene.add(kettle);
  const jug = prop(models.jug_01, 0.24); jug.position.set(-0.3, 1.87, -1.12); scene.add(jug);
  const spoon = prop(models.wooden_spoon, 0.3); spoon.position.set(0.0, 1.87, -1.1); spoon.rotation.set(0, 0.3, Math.PI / 2 - 0.15); scene.add(spoon);
  const pot = prop(models.pot_enamel_01, 0.3); pot.position.set(-1.05, COUNTER_Y + 0.08, -0.08); scene.add(pot);
  const clock = prop(models.wall_clock, 0.4); clock.rotation.x = Math.PI / 2; clock.position.set(-0.2, 2.35, -1.22);
  { const b = new THREE.Box3().setFromObject(clock); if (b.max.z - b.min.z > 0.2) { clock.rotation.set(0, 0, 0); clock.position.set(-0.2, 2.15, -1.2); } }
  scene.add(clock);

  // stove with the brass frying pan
  const cook = shade(new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.08, 0.5, 3, 0.02), std({ color: 0x23262b, roughness: 0.35, metalness: 0.4 }))); cook.position.set(FRY.x - 0.15, COUNTER_Y + 0.04, FRY.z - 0.03); scene.add(cook);
  ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.15, 0.05), toneMapped: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.011, 8, 48), ringMat); ring.rotation.x = Math.PI / 2; ring.position.set(FRY.x, COUNTER_Y + 0.085, FRY.z); scene.add(ring);
  pan = prop(models.brass_pan_01, 0.5); pan.position.set(FRY.x, COUNTER_Y + 0.08, FRY.z); pan.rotation.y = -0.6; scene.add(pan);
  panTop = new THREE.Box3().setFromObject(pan).max.y;

  // conveyor belt: the queue of ingredients
  beltTex = canvasTex(64, 256, (g, w, h) => { g.fillStyle = "#2b2c30"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) { g.fillStyle = "#3a3c42"; g.fillRect(0, y, w, 6); g.fillStyle = "#1c1d20"; g.fillRect(0, y + 6, w, 2); } });
  beltTex.wrapS = beltTex.wrapT = THREE.RepeatWrapping; beltTex.repeat.set(1, 10); beltTex.rotation = Math.PI / 2; beltTex.center.set(0.5, 0.5);
  const bl = BELT.x1 - BELT.x0, dk = std({ color: 0x2b2c30 });
  const belt = shade(new THREE.Mesh(new THREE.BoxGeometry(bl, 0.03, 0.3), [dk, dk, std({ map: beltTex, roughness: 0.7 }), dk, dk, dk])); belt.position.set((BELT.x0 + BELT.x1) / 2, BELT.y - 0.015, BELT.z); scene.add(belt);
  const railMat = std({ color: 0xc8ccd2, metalness: 0.9, roughness: 0.25 });
  for (const dz of [-0.17, 0.17]) { const r = shade(new THREE.Mesh(new RoundedBoxGeometry(bl + 0.06, 0.07, 0.03, 2, 0.01), railMat)); r.position.set(belt.position.x, BELT.y - 0.01, BELT.z + dz); scene.add(r); }
  for (let i = 0; i < 2; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 16), railMat); r.rotation.x = Math.PI / 2; r.position.set(BELT.x0 + i * bl, BELT.y - 0.02, BELT.z); scene.add(r); rollers.push(r); }

  // signal light: thinking / matched / stuck
  const signal = new THREE.Group(); signal.position.set(0.84, COUNTER_Y, -0.2); scene.add(signal);
  const post = shade(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.6), railMat)); post.position.y = 0.3; signal.add(post);
  const housing = shade(new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.32, 0.09, 3, 0.03), std({ color: 0x1e2226, roughness: 0.4 }))); housing.position.y = 0.75; signal.add(housing);
  lamps = [0xff3020, 0xffb020, 0x30e070].map((c, i) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(0.12), toneMapped: false }); const l = new THREE.Mesh(new THREE.SphereGeometry(0.033, 18, 12), m); l.position.set(0, 0.85 - i * 0.095, 0.04); signal.add(l); return { m, base: new THREE.Color(c) }; });

  // trash can (the scan holds two; keep one)
  const ts = models.metal_trash_can.clone(true); ts.updateMatrixWorld(true);
  { const all = new THREE.Box3().setFromObject(ts), mid = (all.min.x + all.max.x) / 2, drop = []; ts.traverse((o) => { if (o.isMesh && new THREE.Box3().setFromObject(o).getCenter(V3()).x > mid) drop.push(o); }); drop.forEach((o) => o.parent.remove(o)); }
  trash = prop(ts, 0.6, "y"); trash.position.copy(TRASH); scene.add(trash); trashTop = new THREE.Box3().setFromObject(trash).max.y;

  buildRobot();
  slipSprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, toneMapped: false })); slipSprite.renderOrder = 10; slipSprite.visible = false; scene.add(slipSprite);

  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.4, 0.55, 0.93));
  composer.addPass(new OutputPass());
}

async function loadModels(keys) {
  const loader = new GLTFLoader(), out = {};
  await Promise.all(keys.map(async (k) => { out[k] = (await loader.loadAsync(ASSET + "models/" + k + ".glb")).scene; }));
  return out;
}
function prop(src, size, axis) {
  const m = src.clone(true), s = new THREE.Box3().setFromObject(m).getSize(V3());
  m.scale.setScalar(size / (axis === "y" ? s.y : Math.max(s.x, s.y, s.z)));
  const b = new THREE.Box3().setFromObject(m), c = b.getCenter(V3());
  m.position.set(-c.x, -b.min.y, -c.z);
  const g = new THREE.Group(); g.add(m); return shade(g);
}

// ---------------------------------------------------------------- robot
const Y = V3(0, 1, 0);
function buildRobot() {
  bot = new THREE.Group(); bot.position.copy(BOT); scene.add(bot);
  const shell = phys({ color: 0xf4efe6, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const accent = phys({ color: 0xff8a3d, roughness: 0.35, clearcoat: 0.6 });
  const dark = std({ color: 0x24282e, roughness: 0.4, metalness: 0.3 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.36, 8, 32), shell); body.position.y = 1.05; bot.add(body);
  const belly = new THREE.Mesh(new THREE.TorusGeometry(0.272, 0.025, 12, 48), accent); belly.rotation.x = Math.PI / 2; belly.position.y = 0.98; bot.add(belly);
  const apron = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.3, 0.3, 32, 1, true, -Math.PI * 0.42, Math.PI * 0.84), std({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide })); apron.position.y = 0.86; apron.rotation.y = Math.PI / 2; bot.add(apron);
  chestMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.6, 2.2), toneMapped: false });
  const chest = new THREE.Mesh(new THREE.CircleGeometry(0.05, 32), chestMat); chest.position.set(0, 1.18, 0.272); bot.add(chest);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.01, 8, 32), accent); rim.position.copy(chest.position); bot.add(rim);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.08, 24), dark); neck.position.y = 1.38; bot.add(neck);
  head = new THREE.Group(); head.position.y = 1.58; bot.add(head);
  head.add(new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.36, 0.38, 6, 0.1), shell));
  const face = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.25, 0.04, 4, 0.04), phys({ color: 0x0b0e12, roughness: 0.1, clearcoat: 1 })); face.position.z = 0.175; head.add(face);
  eyeCanvas = document.createElement("canvas"); eyeCanvas.width = 256; eyeCanvas.height = 160;
  eyeTex = new THREE.CanvasTexture(eyeCanvas); eyeTex.colorSpace = THREE.SRGBColorSpace;
  const eyes = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.225), new THREE.MeshBasicMaterial({ map: eyeTex, transparent: true, toneMapped: false, color: new THREE.Color(2.2, 2.2, 2.2) })); eyes.position.z = 0.197; head.add(eyes);
  ears = [-1, 1].map((s) => {
    const e = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 24), accent); e.rotation.z = Math.PI / 2; e.position.x = s * 0.265; head.add(e);
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.6, 2.2), toneMapped: false });
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.052, 20), m); l.rotation.z = Math.PI / 2; l.position.x = s * 0.27; head.add(l); return m;
  });
  const hat = new THREE.Group(); hat.position.set(0, 0.2, -0.01); head.add(hat); bot.userData.hat = hat;
  const cloth = std({ color: 0xffffff, roughness: 0.85 });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.1, 32), cloth); band.position.y = 0.04; hat.add(band);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, p = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 16), cloth); p.position.set(Math.cos(a) * 0.09, 0.14, Math.sin(a) * 0.09); hat.add(p); }
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 16), cloth); crown.position.y = 0.19; hat.add(crown);
  const makeArm = (side) => {
    const g = { side, sh: V3(side * 0.33, 1.2, 0) };
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), accent); ball.position.copy(g.sh); bot.add(ball);
    g.up = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.18, 6, 16), shell); g.fo = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.17, 6, 16), shell);
    g.el = new THREE.Mesh(new THREE.SphereGeometry(0.058, 20, 14), dark); g.hand = new THREE.Group();
    g.hand.add(new THREE.Mesh(new THREE.SphereGeometry(0.055, 20, 14), accent));
    g.fingers = [-1, 1].map((s) => { const f = new THREE.Mesh(new RoundedBoxGeometry(0.025, 0.08, 0.04, 2, 0.01), dark); f.position.set(s * 0.03, -0.06, 0); g.hand.add(f); return f; });
    bot.add(g.up, g.fo, g.el, g.hand); return g;
  };
  armL = makeArm(-1); armR = makeArm(1);
  shade(bot);
}
function poseArm(g, target, open = 0) {
  const Tl = bot.worldToLocal(target.clone()), S = g.sh.clone(), l1 = 0.3, l2 = 0.3;
  let d = Tl.clone().sub(S), dist = d.length(); const m = l1 + l2 - 0.005;
  if (dist > m) { d.multiplyScalar(m / dist); dist = m; }
  const dir = d.clone().normalize(), p0 = V3(g.side * 0.4, -1, 0.5);
  const pole = p0.sub(dir.clone().multiplyScalar(p0.dot(dir))).normalize();
  const a = Math.acos(clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1));
  const E = S.clone().add(dir.clone().multiplyScalar(Math.cos(a) * l1)).add(pole.multiplyScalar(Math.sin(a) * l1)), Hh = S.clone().add(d);
  const place = (mesh, p, q) => { mesh.position.copy(p).add(q).multiplyScalar(0.5); mesh.quaternion.setFromUnitVectors(Y, q.clone().sub(p).normalize()); };
  place(g.up, S, E); place(g.fo, E, Hh); g.el.position.copy(E);
  g.hand.position.copy(Hh); g.hand.quaternion.setFromUnitVectors(V3(0, -1, 0), Hh.clone().sub(E).normalize());
  g.fingers.forEach((f, k) => (f.position.x = (k ? 1 : -1) * (0.03 + open * 0.025)));
  return bot.localToWorld(Hh.clone().add(Hh.clone().sub(E).normalize().multiplyScalar(0.09)));
}
const MOOD_COL = { idle: [0.3, 1.6, 2.2], think: [0.3, 1.6, 2.2], ok: [0.4, 2.4, 0.8], err: [3, 0.3, 0.2] };
function drawEyes(m, t) {
  const g = eyeCanvas.getContext("2d"), w = 256, h = 160; g.clearRect(0, 0, w, h);
  const col = { idle: "#7fe8ff", think: "#7fe8ff", ok: "#7dffa0", err: "#ff5a48" }[m];
  g.fillStyle = col; g.strokeStyle = col; g.lineCap = "round"; g.lineWidth = 14; g.shadowColor = col; g.shadowBlur = 18;
  const blink = m === "idle" && t % 3.7 < 0.12 ? 0.12 : 1;
  for (const s of [-1, 1]) {
    const cx = 128 + s * 58, cy = 80;
    if (m === "ok") { g.beginPath(); g.arc(cx, cy + 14, 26, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    else if (m === "err") { g.beginPath(); for (let a = 0; a < 12; a += 0.2) { const r = 3 + a * 2.4; g.lineTo(cx + Math.cos(a + t * 8 * s) * r, cy + Math.sin(a + t * 8 * s) * r); } g.lineWidth = 7; g.stroke(); g.lineWidth = 14; }
    else if (m === "think") { g.beginPath(); g.roundRect(cx - 24, cy - 26, 48, 52, 20); g.fill(); g.fillStyle = "#0b0e12"; g.fillRect(cx - 24, cy - 30 + ((t * 120) % 60), 48, 6); g.fillStyle = col; }
    else { g.beginPath(); g.ellipse(cx, cy, 22, 30 * blink, 0, 0, 7); g.fill(); }
  }
  eyeTex.needsUpdate = true;
}
function setLamp(i, on) { lamps.forEach((l, k) => l.m.color.copy(l.base).multiplyScalar(k === i ? 4 * on + 0.12 : 0.12)); }

// ---------------------------------------------------------------- food (procedural, cartoon)
const FOOD_COL = {
  meat: { raw: 0xd0505a, fat: 0xf4ddd0 }, fish: { body: 0x88aecb, belly: 0xe9eef2, fin: 0x5a86a8 },
  veg: { leaf: 0x58b04a, stem: 0xeef5df }, mush: { cap: 0xd8392a, spot: 0xfff6ea, stem: 0xf1e6cf },
};
function spoil(m, bad) { if (!bad) return m; m.color.lerp(new THREE.Color(0x5e5326), 0.7); m.roughness = 0.95; if (m.clearcoat) m.clearcoat = 0; return m; }
function makeFood(kind, bad) {
  const g = new THREE.Group(), C = FOOD_COL[kind];
  if (kind === "meat") {
    const sh = new THREE.Shape(); sh.moveTo(-0.1, 0); sh.bezierCurveTo(-0.11, 0.07, 0.02, 0.09, 0.08, 0.06); sh.bezierCurveTo(0.13, 0.03, 0.12, -0.06, 0.05, -0.07); sh.bezierCurveTo(-0.02, -0.08, -0.09, -0.06, -0.1, 0);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 4, curveSegments: 24 });
    geo.rotateX(-Math.PI / 2); geo.translate(0, 0.012, 0);
    const fat = new THREE.Mesh(geo.clone().scale(1.035, 0.7, 1.035), spoil(phys({ color: C.fat, roughness: 0.5, clearcoat: 0.3 }), bad));
    const lean = new THREE.Mesh(geo, spoil(phys({ color: C.raw, roughness: 0.45, clearcoat: 0.5 }), bad)); lean.position.y = 0.006;
    g.add(fat, lean); g.scale.setScalar(1.3);
  } else if (kind === "fish") {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.06, 32, 20), spoil(phys({ color: C.body, roughness: 0.3, metalness: 0.2, clearcoat: 0.8 }), bad)); body.scale.set(2.1, 0.95, 0.75); body.position.y = 0.055;
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.08, 3), spoil(std({ color: C.fin, roughness: 0.4 }), bad)); tail.rotation.z = Math.PI / 2; tail.scale.set(1, 1, 0.25); tail.position.set(-0.15, 0.055, 0);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.05, 3), tail.material); fin.position.set(0, 0.11, 0); fin.scale.set(1.4, 1, 0.2);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), std({ color: bad ? 0x9a9a7a : 0xffffff })); eye.position.set(0.085, 0.07, 0.035);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.007, 10, 8), std({ color: 0x111111 })); pupil.position.set(0.092, 0.07, 0.042);
    g.add(body, tail, fin, eye, pupil); if (bad) { pupil.scale.set(1.4, 0.2, 1); }
  } else if (kind === "veg") {
    const leaf = spoil(phys({ color: C.leaf, roughness: 0.45, clearcoat: 0.4, side: THREE.DoubleSide }), bad), stem = spoil(std({ color: C.stem, roughness: 0.5 }), bad);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2, s = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.06, 4, 10), stem); s.position.set(Math.cos(a) * 0.02, 0.04, Math.sin(a) * 0.02); s.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); g.add(s);
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.05, 18, 12), leaf); l.scale.set(0.55, 1.15, 0.28); l.position.set(Math.cos(a) * 0.045, 0.13, Math.sin(a) * 0.045); l.rotation.set(Math.sin(a) * 0.45, -a, -Math.cos(a) * 0.45); g.add(l);
    }
  } else {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), spoil(phys({ color: C.cap, roughness: 0.35, clearcoat: 0.7 }), bad)); cap.scale.set(1, 0.75, 1); cap.position.y = 0.09;
    const under = new THREE.Mesh(new THREE.CircleGeometry(0.075, 32), std({ color: 0xe8d6b8, side: THREE.DoubleSide })); under.rotation.x = Math.PI / 2; under.position.y = 0.09;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.034, 0.09, 20), spoil(std({ color: C.stem, roughness: 0.6 }), bad)); stem.position.y = 0.045;
    g.add(cap, under, stem);
    for (let i = 0; i < 7; i++) { const a = i * 2.4, r = i ? 0.045 : 0, sp = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), std({ color: C.spot })); sp.position.set(Math.cos(a) * r, 0.09 + 0.055 * Math.sqrt(1 - (r / 0.08) ** 2) * 0.75, Math.sin(a) * r); sp.scale.y = 0.4; g.add(sp); }
  }
  return shade(g);
}
const tagTex = {};
function tempSprite(temp) {
  const k = String(temp);
  if (!tagTex[k]) tagTex[k] = canvasTex(160, 64, (g) => {
    const hot = temp >= 70; g.fillStyle = hot ? "#e9583b" : "#3d79e0"; g.beginPath(); g.roundRect(4, 6, 152, 52, 26); g.fill();
    g.fillStyle = "#fff"; g.font = "bold 36px NotoSansSC, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(temp + "°C", 80, 34);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex[k], transparent: true, depthTest: false, toneMapped: false })); s.scale.set(0.2, 0.08, 1); s.renderOrder = 9; return s;
}

// ---------------------------------------------------------------- people (customers and the misconception bosses)
const LOOKS = {
  youth: { coat: 0x4f8fd6, skin: 0xf2c9a0, hat: "band", hatCol: 0xffffff },
  teacher: { coat: 0x8a6bb8, skin: 0xf6d2b0, hat: "bun", hatCol: 0x3a2a22, prop: "book" },
  uncle: { coat: 0x6aa46a, skin: 0xe8b88e, hat: "cap", hatCol: 0x30485e, beard: true },
  b_literal: { coat: 0xb0703a, skin: 0xe9b48a, hat: "round", hatCol: 0x5a3a24, beard: true, boss: true },
  b_order: { coat: 0x3a6fb0, skin: 0xf2c9a0, hat: "cap", hatCol: 0x1d2c44, prop: "clipboard", boss: true },
  b_default: { coat: 0xd0a040, skin: 0xf0c49a, hat: "round", hatCol: 0x7a4a24, prop: "cane", fat: true, boss: true },
  b_boundary: { coat: 0xd25a7a, skin: 0xf7d6bd, hat: "bun", hatCol: 0x2a1a16, prop: "ruler", boss: true },
};
function makeFigure(key) {
  const L = LOOKS[key], root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const coat = phys({ color: L.coat, roughness: 0.55, clearcoat: 0.3 }), skin = phys({ color: L.skin, roughness: 0.6, clearcoat: 0.2 });
  const w = L.fat ? 1.25 : 1;
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2 * w, 0.42, 8, 24), coat); torso.position.y = 0.82; body.add(torso);
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.4, 6, 12), std({ color: 0x2e2e38 })); leg.position.set(s * 0.09, 0.3, 0); body.add(leg); const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.34, 6, 12), coat); arm.position.set(s * (0.25 * w), 0.86, 0.02); arm.rotation.z = s * 0.15; body.add(arm); }
  const head = new THREE.Group(); head.position.y = 1.36; body.add(head);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.18, 32, 24), skin));
  const faceT = canvasTex(256, 256, (g) => {
    g.fillStyle = "#2a1c16"; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(128 + s * 44, 112, 11, 15, 0, 0, 7); g.fill(); }
    g.fillStyle = "rgba(240,120,110,.35)"; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(128 + s * 64, 150, 18, 10, 0, 0, 7); g.fill(); }
    g.strokeStyle = "#7a3a2a"; g.lineWidth = 7; g.lineCap = "round"; g.beginPath(); g.arc(128, 150, 22, 0.2, Math.PI - 0.2); g.stroke();
    if (L.beard) { g.fillStyle = "#3a2a22"; g.beginPath(); g.ellipse(128, 196, 46, 26, 0, 0, Math.PI); g.fill(); }
  });
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.181, 32, 24, Math.PI * 0.25, Math.PI * 0.5, Math.PI * 0.25, Math.PI * 0.5), new THREE.MeshStandardMaterial({ map: faceT, transparent: true, roughness: 0.7 }));
  head.add(face);
  const hm = std({ color: L.hatCol, roughness: 0.7 });
  if (L.hat === "round") { const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.02, 32), hm); brim.position.y = 0.12; const dome = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), hm); dome.position.y = 0.12; head.add(brim, dome); }
  else if (L.hat === "cap") { const dome = new THREE.Mesh(new THREE.SphereGeometry(0.185, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), hm); dome.position.y = 0.03; const peak = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.015, 24, 1, false, -Math.PI / 2, Math.PI), hm); peak.position.set(0, 0.05, 0.12); head.add(dome, peak); }
  else if (L.hat === "bun") { const hair = new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), hm); hair.position.y = 0.0; hair.rotation.x = -0.25; const bun = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), hm); bun.position.set(0, 0.17, -0.08); head.add(hair, bun); }
  else { const band = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.03, 10, 32), hm); band.rotation.x = Math.PI / 2 - 0.2; band.position.y = 0.08; head.add(band); }
  if (L.prop === "cane") { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.9), std({ color: 0x5a3a24 })); c.position.set(0.32 * w, 0.45, 0.08); body.add(c); }
  if (L.prop === "book" || L.prop === "clipboard") { const b = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.24, 0.03, 2, 0.01), std({ color: L.prop === "book" ? 0xc94a3a : 0xe8dcc0 })); b.position.set(0.12, 0.85, 0.22); b.rotation.set(-0.3, 0, 0.1); body.add(b); }
  if (L.prop === "ruler") { const r = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.01), std({ color: 0xf2d24a })); r.position.set(0.25, 0.95, 0.2); r.rotation.z = 0.6; body.add(r); }
  shade(root);
  const f = { root, body, head, key, walk: 0, x: 0, async act(kind) {
    const t0 = T, dur = 0.9 / speed;
    f.anim = (t) => { const u = clamp((t - t0) / dur, 0, 1); if (kind === "bow") { body.rotation.x = Math.sin(u * Math.PI) * 0.35; head.rotation.y = 0; } else { head.rotation.y = Math.sin(u * Math.PI * 4) * 0.45 * (1 - u); body.rotation.x = 0; } return u >= 1; };
    await sleep(900);
  } };
  return f;
}
function figPortrait(key, w, h) { const f = makeFigure(key); return snapshot(f.root, w, h, V3(0, 1.08, 0), 3.4); }

// ---------------------------------------------------------------- effects
let puffTex, sparkTex;
function fxInit() {
  puffTex = canvasTex(128, 128, (g) => { let s = 3; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 14; i++) { const x = 34 + r() * 60, y = 34 + r() * 60, rr = 18 + r() * 26; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, "rgba(255,255,255,.35)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } });
  sparkTex = canvasTex(32, 32, (g) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, "rgba(255,240,200,1)"); gr.addColorStop(1, "rgba(255,140,40,0)"); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
}
function puff(p, o = {}) {
  let s = puffs.find((x) => !x.userData.on);
  if (!s) { s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false })); scene.add(s); puffs.push(s); }
  s.userData = { on: true, p: p.clone(), t: 0, life: o.life || 2, v: o.v || V3((Math.random() - 0.5) * 0.06, 0.25 + Math.random() * 0.1, 0), s0: o.s0 || 0.08, s1: o.s1 || 0.4, a: o.a || 0.45 };
  s.material.color.set(o.color || 0xffffff); s.material.rotation = Math.random() * 6; s.visible = true;
}
function spark(p, n) {
  for (let i = 0; i < n; i++) {
    let s = sparks.find((x) => !x.userData.on);
    if (!s) { s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, color: new THREE.Color(3, 2, 1) })); scene.add(s); sparks.push(s); }
    s.userData = { on: true, p: p.clone(), v: V3((Math.random() - 0.5) * 0.8, 0.5 + Math.random() * 0.9, (Math.random() - 0.5) * 0.5), t: 0, life: 0.5 + Math.random() * 0.5 }; s.visible = true;
  }
}
const badgeTex = {};
function badge(p, ch, kind) {
  const k = ch + kind;
  if (!badgeTex[k]) badgeTex[k] = canvasTex(160, 160, (g) => {
    const col = { ok: "#2fb36a", bad: "#e2504a", stuck: "#8a4fd0", win: "#f29a2e" }[kind];
    g.fillStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.arc(82, 86, 66, 0, 7); g.fill();
    g.fillStyle = col; g.beginPath(); g.arc(80, 80, 66, 0, 7); g.fill();
    g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 6; g.beginPath(); g.arc(80, 80, 56, 0, 7); g.stroke();
    g.fillStyle = "#fff"; g.font = "bold 74px ZCOOLKuaiLe, NotoSansSC, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(ch, 80, 86);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex[k], transparent: true, depthTest: false, toneMapped: false })); s.renderOrder = 11; s.position.copy(p); scene.add(s);
  badges.push({ s, t: 0, big: kind === "win" || kind === "stuck" });
}
function setSlip(s) {
  slip = s; if (!slipSprite) return; if (!s) { slipSprite.visible = false; return; }
  const t = canvasTex(320, 96, (g) => {
    g.fillStyle = s.none ? "#8a4fd0" : "#3d79e0"; g.beginPath(); g.roundRect(4, 4, 312, 76, 22); g.fill();
    g.beginPath(); g.moveTo(140, 80); g.lineTo(160, 94); g.lineTo(180, 80); g.fill();
    g.fillStyle = "#fff"; g.textBaseline = "middle"; g.textAlign = "center";
    g.font = "bold 40px NotoSansSC, sans-serif"; g.fillText(s.text + (s.sub ? " · " + s.sub : ""), 160, 44);
  });
  if (slipSprite.material.map) slipSprite.material.map.dispose();
  slipSprite.material.map = t; slipSprite.material.needsUpdate = true; slipSprite.scale.set(0.62, 0.186, 1); slipSprite.visible = true; s.t = 0;
}

// ---------------------------------------------------------------- frame
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (!ready) return;
  const real = Math.min(0.5, (now - (last || now)) / 1000), dt = Math.min(0.05, real); last = now; T += real;
  stepAnims(real); // game timing follows the wall clock even when frames are slow
  adapt(real);
  const W = cv.clientWidth || innerWidth, H = cv.clientHeight || innerHeight;
  if (renderer.domElement.width !== Math.round(W * renderer.getPixelRatio()) || renderer.domElement.height !== Math.round(H * renderer.getPixelRatio())) { renderer.setSize(W, H, false); composer.setSize(W, H); }
  // camera: the kitchen fills the band the UI leaves open
  const band = Math.max(120, H - view.top - view.bottom), fov = 34, tn = Math.tan((fov * Math.PI) / 360);
  const spanW = W < H ? 3.0 : 4.4, spanH = 1.55;
  const d = Math.max((spanH * H) / band, (spanW * H) / W) / (2 * tn) / (view.z || 1);
  const focusX = W < H ? clamp(0.12 + (botState.x - BOT.x) * 0.75, -0.6, 0.3) : -0.1;
  camera.fov = fov; camera.aspect = W / H;
  camera.position.set(focusX, 1.25 + d * 0.3, d); camera.lookAt(focusX, 1.16, -0.2);
  camera.setViewOffset(W, H, 0, H / 2 - (view.top + band / 2), W, H);
  camera.updateProjectionMatrix();

  // robot
  const stuck = T < stuckUntil;
  if (mood !== "idle" && moodUntil && T > moodUntil) { mood = "idle"; moodUntil = 0; }
  const m = stuck ? "err" : mood;
  drawEyes(m, T);
  ears.forEach((e) => e.color.setRGB(...MOOD_COL[m])); chestMat.color.setRGB(...MOOD_COL[m].map((v) => v * (m === "think" ? 0.7 + 0.5 * Math.sin(T * 12) : 1)));
  setLamp(m === "err" ? 0 : m === "think" ? 1 : 2, m === "err" ? (Math.sin(T * 9) > 0 ? 1 : 0.1) : m === "think" ? 0.6 + 0.4 * Math.sin(T * 10) : m === "ok" ? 1 : 0.25);
  const shake = stuck ? (noise1(T * 25) - 0.5) * 0.04 : 0;
  bot.position.set(botState.x + shake, Math.sin(T * 2) * 0.012 + hop, BOT.z);
  bot.rotation.y = botState.lean + Math.sin(T * 0.7) * 0.04;
  head.rotation.set(m === "think" ? 0.12 : 0, clamp((handR.x - botState.x) * 0.5, -0.4, 0.4) * handR.w + (stuck ? (noise1(T * 18) - 0.5) * 0.3 : 0), stuck ? Math.sin(T * 7) * 0.06 : 0);
  bot.userData.hat.rotation.z = Math.sin(T * 2.3) * 0.04;
  bot.updateMatrixWorld(true);
  const rest = bot.localToWorld(V3(0.42, 1.0, 0.35)), tgt = rest.clone().lerp(V3(handR.x, handR.y, handR.z), handR.w);
  const hand = poseArm(armR, tgt, held ? 0 : 0.6);
  poseArm(armL, bot.localToWorld(V3(-0.42, 0.98 + Math.sin(T * 1.8) * 0.01, 0.3)), 0);
  if (slip) { slip.t += dt; slipSprite.position.copy(bot.localToWorld(V3(0, 2.12, 0.1))); const s = Math.min(1, slip.t * 6); slipSprite.scale.set(0.62 * easeOut(s), 0.186 * easeOut(s), 1); }

  // belt and items
  beltTex.offset.x = -beltPos * 2.7; rollers.forEach((r) => (r.rotation.y = beltPos * 20));
  for (const it of items) {
    if (it === held) { it.g.position.copy(hand).add(V3(0, -0.12, 0)); it.g.rotation.y += dt * 0.8; }
    else if (it.free) { /* positioned by its own tween */ it.g.position.set(it.x, it.y, it.z); }
    else it.g.position.set(it.x, BELT.y, BELT.z);
    it.g.scale.setScalar(it.s);
    it.g.visible = it.s > 0.01;
    if (it.tag) { it.tag.visible = showTemp && it.g.visible && it !== held; it.tag.position.copy(it.g.position).add(V3(0, 0.3, 0)); }
    if (it.flies) it.flies.forEach((f, k) => { f.visible = it.g.visible; f.position.copy(it.g.position).add(V3(Math.cos(T * (6 + k) + k * 2) * 0.1, 0.2 + Math.sin(T * (8 + k)) * 0.04, Math.sin(T * (5 + k) + k) * 0.08)); });
  }
  // pan heat
  const heat = Math.max(0, panHeat -= dt * 0.6);
  ringMat.color.setRGB(0.5 + 2.6 * heat, 0.15 + 0.8 * heat, 0.05 + 0.25 * heat); panGlow.intensity = heat * (1.5 + 0.4 * noise1(T * 8));
  if (heat > 0.2 && Math.random() < dt * 8) puff(V3(FRY.x + (Math.random() - 0.5) * 0.15, panTop + 0.02, FRY.z), { a: 0.35 * heat, s1: 0.45, color: panSmoke });
  // people
  for (const f of [...customers, boss].filter(Boolean)) {
    if (f.anim && f.anim(T)) f.anim = null;
    f.body.position.y = f.walking ? Math.abs(Math.sin(T * 9)) * 0.03 : Math.sin(T * 1.6 + f.root.position.x) * 0.008;
  }
  if (boss) boss.root.position.x = boss.x;
  // fx
  for (const s of puffs) { const u0 = s.userData; if (!u0.on) continue; u0.t += dt; const u = u0.t / u0.life; if (u >= 1) { u0.on = false; s.visible = false; continue; } s.position.copy(u0.p).addScaledVector(u0.v, u0.t); s.scale.setScalar(lerp(u0.s0, u0.s1, easeOut(u))); s.material.opacity = u0.a * Math.sin(Math.PI * Math.min(1, u * 1.15)); s.material.rotation += dt * 0.3; }
  for (const s of sparks) { const u0 = s.userData; if (!u0.on) continue; u0.t += dt; if (u0.t > u0.life) { u0.on = false; s.visible = false; continue; } u0.v.y -= dt * 2.4; u0.p.addScaledVector(u0.v, dt); s.position.copy(u0.p); s.scale.setScalar(0.03 * (1 - u0.t / u0.life)); }
  for (let i = badges.length - 1; i >= 0; i--) {
    const b = badges[i]; b.t += dt; const u = clamp(b.t * 5, 0, 1), k = b.big ? 0.32 : 0.22;
    b.s.scale.setScalar(k * (u < 1 ? lerp(1.8, 1, easeOut(u)) : 1)); b.s.material.opacity = clamp(2.2 - b.t, 0, 1);
    if (b.t > 2.2) { scene.remove(b.s); b.s.material.dispose(); badges.splice(i, 1); }
  }
  composer.render();
}
let panHeat = 0, panSmoke = 0xffffff;
// adaptive quality: slow devices drop resolution, then bloom and soft shadows
let slowT = 0, level = 0;
function adapt(real) {
  slowT = real > 0.045 ? slowT + real : Math.max(0, slowT - real * 0.5);
  if (slowT > 1.5 && level < 2) {
    level++; slowT = 0;
    if (level === 1) renderer.setPixelRatio(1);
    if (level === 2) { composer.passes[1].enabled = false; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.needsUpdate = true; }
  }
}

// ---------------------------------------------------------------- snapshots for UI images
function snapshot(obj, w, h, look, dist, up = 0.25) {
  // reuse the main renderer (the HDRI lives in its context); the UI never sees this frame
  const size = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio();
  renderer.setPixelRatio(1); renderer.setSize(w, h, false);
  const s = new THREE.Scene(); s.environment = scene.environment; s.environmentIntensity = 0.8;
  const key = new THREE.DirectionalLight(0xfff0e0, 2.4); key.position.set(1.5, 3, 3); s.add(key, new THREE.HemisphereLight(0xffffff, 0x806050, 0.8));
  const parent = obj.parent; s.add(obj);
  const cam = new THREE.PerspectiveCamera(28, w / h, 0.01, 20); cam.position.set(look.x + dist * 0.15, look.y + dist * up, look.z + dist); cam.lookAt(look);
  renderer.setClearColor(0x000000, 0); renderer.render(s, cam);
  const url = renderer.domElement.toDataURL("image/png");
  if (parent) parent.add(obj); else s.remove(obj);
  renderer.setClearColor(0x2a1f1a, 1); renderer.setPixelRatio(pr); renderer.setSize(size.x, size.y, false);
  return url;
}

// ---------------------------------------------------------------- API
const PICK = () => V3(SLOT(0), BELT.y, BELT.z);
const STATION = {
  serve: { rx: -0.85, lean: 0.35, t: () => V3(SERVE.x + 0.25, SERVE.y + 0.18, SERVE.z + 0.15), drop: () => V3(SERVE.x + (Math.random() - 0.5) * 0.4, SERVE.y + 0.02, SERVE.z) },
  fry: { rx: -0.3, lean: 0.25, t: () => V3(FRY.x + 0.05, panTop + 0.2, FRY.z + 0.05), drop: () => V3(FRY.x, panTop - 0.04, FRY.z) },
  trash: { rx: 0.2, lean: -0.15, t: () => V3(TRASH.x - 0.05, COUNTER_Y + 0.22, 0.38), drop: () => V3(TRASH.x, trashTop - 0.12, TRASH.z) },
};
function setQueue() { items.filter((it) => it.queued).forEach((it, i) => { const x = i < 6 ? SLOT(i) : 4; if (Math.abs(it.x - x) > 0.01) tween(it, "x", x, 380); }); }
async function reach(p, ms) { handR.x = p.x; handR.y = p.y; handR.z = p.z; await tween(handR, "w", 1, ms); }
let gen = 0;
const pathTo = async (it, to, ms, arc = 0.25) => {
  it.free = true; const from = V3(it.x, it.y, it.z), o = { u: 0 };
  const stepper = () => { const u = o.u; it.x = lerp(from.x, to.x, u); it.z = lerp(from.z, to.z, u); it.y = lerp(from.y, to.y, u) + Math.sin(u * Math.PI) * arc; };
  const iv = setInterval(stepper, 16); await tween(o, "u", 1, ms, (u) => u); stepper(); clearInterval(iv);
};

const Kitchen = {
  init(canvas) {
    cv = canvas;
    build(canvas).then(() => { fxInit(); ready = true; pending.splice(0).forEach((r) => r()); window.__kitchenReady = true; }).catch((e) => { console.error(e); });
    requestAnimationFrame(frame);
  },
  resize() {},
  setView(v) { Object.assign(view, v); },
  set speed(v) { speed = v; }, get speed() { return speed; },
  load(list, withTemp) {
    showTemp = !!withTemp;
    const go = () => {
      items.forEach((it) => { scene.remove(it.g); if (it.tag) scene.remove(it.tag); (it.flies || []).forEach((f) => scene.remove(f)); });
      items = list.map((x, i) => {
        const g = makeFood(x.kind, x.bad); scene.add(g);
        const it = { kind: x.kind, bad: x.bad, temp: x.temp, g, x: SLOT(i) + 2.6, y: BELT.y, z: BELT.z, s: 1, queued: true };
        if (x.temp != null) { it.tag = tempSprite(x.temp); scene.add(it.tag); }
        if (x.bad) it.flies = [0, 1].map(() => { const f = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), std({ color: 0x111111 })); scene.add(f); return f; });
        tween(it, "x", i < 6 ? SLOT(i) : 4, 700 + i * 60, easeOut);
        return it;
      });
      const b0 = beltPos; const o = { u: 0 }; tween(o, "u", 1, 760, easeOut); const iv = setInterval(() => { beltPos = b0 + o.u * 2.6; if (o.u >= 1) clearInterval(iv); }, 16);
    };
    if (ready) go(); else whenReady().then(go);
  },
  clear() {
    gen++; anims.splice(0).forEach((a) => a.res());
    handR.w = 0; botState.x = BOT.x; botState.lean = 0; held = null; setSlip(null); mood = "idle"; stuckUntil = 0; hop = 0;
    if (ready) items.forEach((it) => { scene.remove(it.g); if (it.tag) scene.remove(it.tag); (it.flies || []).forEach((f) => scene.remove(f)); });
    items = [];
  },
  async process(x, res, truthAct) {
    await whenReady();
    const g0 = gen, gone = () => g0 !== gen;
    const it = items.find((q) => q.queued);
    if (!it) return;
    it.queued = false; setQueue();
    const b0 = beltPos, o = { u: 0 }; const iv = setInterval(() => { beltPos = b0 + o.u * 0.44; }, 16); tween(o, "u", 1, 380).then(() => clearInterval(iv));
    await tween(it, "x", SLOT(0) - 0.0, 380);
    if (gone()) return;
    mood = "think"; moodUntil = 0;
    setSlip({ text: res.rule >= 0 ? `第${res.rule + 1}条` : "？", sub: res.rule >= 0 ? res.label || "" : "没有规则", none: res.rule < 0 });
    await sleep(560);
    if (gone()) return;
    if (res.act === null) {
      stuckUntil = T + 1.6 / Math.max(1, speed * 0.7);
      for (const s of [-1, 1]) puff(bot.localToWorld(V3(s * 0.28, 1.6, 0)), { v: V3(s * 0.35, 0.35, 0), a: 0.7, s0: 0.06, s1: 0.35, life: 1.2 });
      badge(bot.localToWorld(V3(0.45, 1.75, 0.2)), "卡", "stuck");
      await sleep(900);
      for (const s of [-1, 1]) puff(bot.localToWorld(V3(s * 0.28, 1.6, 0)), { v: V3(s * 0.35, 0.35, 0), a: 0.7, s0: 0.06, s1: 0.35, life: 1.2 });
      await sleep(400);
      if (gone()) return;
      setSlip(null);
      await Promise.all([tween(it, "x", 3.6, 700), tween(it, "s", 0, 700)]);
      if (gone()) return;
      mood = "idle";
      return;
    }
    await reach(V3(it.x, BELT.y + 0.16, BELT.z), 280);
    if (gone()) return;
    held = it; it.free = true;
    await sleep(120);
    if (gone()) return;
    setSlip(null);
    const st = STATION[res.act];
    await Promise.all([tween(botState, "x", st.rx, 520), tween(botState, "lean", st.lean, 400), reach(st.t(), 520)]);
    if (gone()) return;
    held = null;
    const hp = V3().copy(it.g.position); it.x = hp.x; it.y = hp.y; it.z = hp.z;
    const ok = res.act === truthAct;
    const dropP = st.drop();
    if (res.act === "serve") {
      await pathTo(it, dropP, 260, 0.05);
      const c = customers[Math.floor(Math.random() * customers.length)];
      setTimeout(() => { if (c) c.act(ok ? "bow" : "shake"); tween(it, "s", 0, 600); }, 600 / speed);
    } else if (res.act === "fry") {
      await pathTo(it, dropP, 240, 0.05);
      const done = it.kind === "veg" || ((it.kind === "meat" || it.kind === "fish") && it.temp >= 70);
      panHeat = 1; panSmoke = done || it.bad || it.kind === "mush" ? 0x2a2420 : 0xffffff;
      spark(V3(FRY.x, panTop + 0.03, FRY.z), 14);
      setTimeout(() => tween(it, "s", 0, 500), 300 / speed);
    } else {
      await pathTo(it, dropP, 320, 0.12);
      tween(it, "s", 0, 150);
      puff(V3(TRASH.x, trashTop, TRASH.z), { a: 0.4, s1: 0.35, life: 0.8, color: 0xd8c8a8 });
      const o2 = { k: 0 }; tween(o2, "k", 1, 500, (u) => u); const iv2 = setInterval(() => { trash.rotation.z = Math.sin(o2.k * Math.PI * 3) * 0.05 * (1 - o2.k); if (o2.k >= 1) clearInterval(iv2); }, 16);
    }
    const bp = dropP.clone().add(V3(0, 0.32, 0.1));
    if (ok) badge(bp, "对", "ok"); else badge(bp, "错", "bad");
    mood = ok ? "ok" : "err"; moodUntil = T + 1.0 / speed;
    if (ok) tween({ get h() { return hop; }, set h(v) { hop = v; } }, "h", 0.05, 120).then(() => { hop = 0; });
    await sleep(260);
    if (gone()) return;
    handR.w = 1; await Promise.all([tween(handR, "w", 0, 320), tween(botState, "x", BOT.x, 480), tween(botState, "lean", 0, 400)]);
    if (gone()) return;
    if (!moodUntil) mood = "idle";
  },
  mood(m) { mood = m; },
  async setBoss(key) {
    await whenReady();
    if (boss) { const b = boss; boss = null; scene.remove(b.root); }
    if (!key) return;
    const f = makeFigure(key); f.x = 3.4; f.root.position.set(f.x, 0, BOSS_Z); f.root.rotation.y = -0.35; f.root.scale.setScalar(1.12); scene.add(f.root); boss = f;
    f.walking = true; await tween(f, "x", BOSS_X, 1600, (u) => u); f.walking = false;
  },
  async bossBeaten() {
    if (!boss) return;
    const b = boss;
    badge(b.root.position.clone().add(V3(0, 1.75, 0.2)), "破", "win");
    await b.act("bow");
    b.walking = true; b.root.rotation.y = Math.PI / 2;
    tween(b, "x", 3.6, 1500, (u) => u).then(() => { if (boss === b) { boss = null; } scene.remove(b.root); });
  },
  cheer(ok) {
    customers.forEach((c, i) => setTimeout(() => c.act(ok ? "bow" : "shake"), i * 150));
    mood = ok ? "ok" : "err"; moodUntil = T + 1.6;
    if (ok && ready) { spark(V3(SERVE.x, SERVE.y + 0.3, SERVE.z), 18); panHeat = 0.6; panSmoke = 0xffffff; }
    else stuckUntil = T + 0.8;
  },
  // UI images are pre-rendered from this scene (see tools/render-ui.js) and shipped as PNGs
  foodIcon(x) { return `assets/ui/food-${x.kind}${x.bad ? "-bad" : ""}.png`; },
  robotFace() { return "assets/ui/robot-face.png"; },
  robotPortrait() { return "assets/ui/robot.png"; },
  bossPortrait(look) { return `assets/ui/${look}.png`; },
  // used by tools/render-ui.js
  async renderUI() {
    await whenReady();
    const out = {};
    for (const k of ["meat", "fish", "veg", "mush"]) for (const bad of [false, true]) {
      const f = makeFood(k, bad); out[`food-${k}${bad ? "-bad" : ""}`] = snapshot(f, 176, 152, V3(0, 0.07, 0), 0.42, 0.9);
    }
    for (const k of ["b_literal", "b_order", "b_default", "b_boundary"]) out[k] = figPortrait(k, 280, 380);
    const keep = { x: bot.position.x, r: bot.rotation.y }; bot.position.set(0, 0, 0); bot.rotation.y = 0; drawEyes("ok", 1); bot.updateMatrixWorld(true);
    poseArm(armR, bot.localToWorld(V3(0.42, 1.0, 0.35))); poseArm(armL, bot.localToWorld(V3(-0.42, 1.0, 0.35)));
    const parent = bot.parent;
    out.robot = snapshot(bot, 280, 380, V3(0, 1.3, 0), 3.1);
    out["robot-face"] = snapshot(bot, 128, 128, V3(0, 1.62, 0), 1.25);
    parent.add(bot); bot.position.x = keep.x; bot.rotation.y = keep.r;
    return out;
  },
};
window.Kitchen = Kitchen;
