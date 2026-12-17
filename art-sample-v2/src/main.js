// 机器人学徒 · 画面样品 v2：现代 3D 卡通厨房
// Learning to cook = learning to program. Blocks on the left are the program; the kitchen runs it.
// three.js + Poly Haven CC0 models/textures/HDRI; the robot, belt, signal and stove are built here.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

const A = window.ASSETS;
const Q = new URLSearchParams(location.search);
const CAPTURE = Q.has("capture");
const LOOP = 23;

// ---------- helpers ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
function track(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) {
    const [t0, a] = keys[i - 1], [t1, b] = keys[i], u = ease((t - t0) / (t1 - t0 || 1));
    return Array.isArray(a) ? a.map((v, k) => lerp(v, b[k], u)) : lerp(a, b, u);
  }
  return keys[keys.length - 1][1];
}
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const H1 = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const noise1 = (x) => { const i = Math.floor(x), f = x - i; return lerp(H1(i), H1(i + 1), f * f * (3 - 2 * f)); };
const buf = (d) => Uint8Array.from(atob(d.slice(d.indexOf(",") + 1)), (c) => c.charCodeAt(0)).buffer;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: CAPTURE });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.localClippingEnabled = true;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2a1f1a);
const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.05, 50);

async function setup() {
  for (const [fam, key] of [["ZCOOLKuaiLe", "ZCOOLKuaiLe-subset"], ["NotoSansSC", "NotoSansSC-subset"]]) {
    const f = new FontFace(fam, `url(${A[key]})`); await f.load(); document.fonts.add(f);
  }
  // HDRI: Poly Haven "Comfy Café" for warm reflections
  const hdr = new RGBELoader().parse(buf(A.comfy_cafe));
  const eq = new THREE.DataTexture(hdr.data, hdr.width, hdr.height, THREE.RGBAFormat, hdr.type);
  eq.colorSpace = THREE.LinearSRGBColorSpace; eq.mapping = THREE.EquirectangularReflectionMapping; eq.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromEquirectangular(eq).texture;
  scene.environmentIntensity = 0.55;

  const loader = new GLTFLoader();
  const models = {};
  for (const k of Object.keys(A).filter((k) => A[k].startsWith("data:model/gltf-binary"))) {
    const g = await loader.parseAsync(buf(A[k]), "");
    models[k] = g.scene;
  }
  const texLoader = new THREE.TextureLoader();
  const tex = (k, rep = 1, srgb = true) => {
    const t = texLoader.load(A[k]); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t;
  };
  return { models, tex };
}

/** normalise a model: largest dimension = size, centred on x/z, resting on y = 0 */
function prop(src, size, { axis = "max" } = {}) {
  const m = src.clone(true);
  const box = new THREE.Box3().setFromObject(m), s = box.getSize(new THREE.Vector3());
  const k = size / (axis === "y" ? s.y : Math.max(s.x, s.y, s.z));
  m.scale.setScalar(k);
  const b2 = new THREE.Box3().setFromObject(m), c = b2.getCenter(new THREE.Vector3());
  m.position.set(-c.x, -b2.min.y, -c.z);
  const g = new THREE.Group(); g.add(m);
  m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
function canvasTex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const std = (o) => new THREE.MeshStandardMaterial(o);
const shadowed = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

(async () => {
const { models, tex } = await setup();

// ---------- the room ----------
// wall: glazed subway tiles (drawn here) under a painted upper wall
const wallTex = canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = "#cfe3da"; g.fillRect(0, 0, w, h);
  const th = 64, tw = 128;
  for (let r = 0; r < h / th; r++) for (let c = -1; c < w / tw + 1; c++) {
    const x = c * tw + (r % 2) * tw / 2, y = r * th;
    const v = 0.94 + rnd() * 0.06;
    const gr = g.createLinearGradient(x, y, x, y + th);
    gr.addColorStop(0, `rgb(${226 * v},${240 * v},${233 * v})`); gr.addColorStop(1, `rgb(${196 * v},${218 * v},${208 * v})`);
    g.fillStyle = gr; g.beginPath(); g.roundRect(x + 3, y + 3, tw - 6, th - 6, 8); g.fill();
    g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(x + 10, y + 7, tw - 30, 4);
  }
});
wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping; wallTex.repeat.set(5, 2.2);
const wall = shadowed(new THREE.Mesh(new THREE.PlaneGeometry(9, 4), std({ map: wallTex, roughness: 0.25, metalness: 0 })));
wall.position.set(0, 2, -1.25); scene.add(wall);
const floorMat = std({ map: tex("interior_tiles_diff", 6), normalMap: tex("interior_tiles_nor", 6, false), roughnessMap: tex("interior_tiles_rough", 6, false) });
const floor = shadowed(new THREE.Mesh(new THREE.PlaneGeometry(9, 6), floorMat)); floor.rotation.x = -Math.PI / 2; floor.position.z = 1.5; scene.add(floor);

// window with evening sky; it is the key light
const skyTex = canvasTex(256, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#ffd9a0"); gr.addColorStop(0.6, "#ffb070"); gr.addColorStop(1, "#ff9a6a");
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(255,255,255,.5)"; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(40 + i * 50, 70 + (i % 2) * 30, 40, 10, 0, 0, 7); g.fill(); }
});
const win = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), new THREE.MeshBasicMaterial({ map: skyTex, toneMapped: false, color: new THREE.Color(1.6, 1.5, 1.4) }));
win.position.set(-1.25, 2.05, -1.24); scene.add(win);
const frameMat = std({ color: 0xf6efe2, roughness: 0.5 });
for (const [w, h, x, y] of [[1.22, 0.07, 0, 0.43], [1.22, 0.07, 0, -0.43], [0.07, 0.92, -0.58, 0], [0.07, 0.92, 0.58, 0], [0.04, 0.8, 0, 0], [1.1, 0.04, 0, 0]]) {
  const b = shadowed(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), frameMat)); b.position.set(-1.25 + x, 2.05 + y, -1.21); scene.add(b);
}

// lights: warm sun through the window, soft fill, a little rim from the stove
const sun = new THREE.DirectionalLight(0xffd2a0, 2.6);
sun.position.set(-2.6, 4.2, 2.6); sun.target.position.set(0, 0.9, -0.4);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -1.5, near: 0.5, far: 10 });
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xfff1e0, 0x4a3a30, 0.5));
const stoveGlow = new THREE.PointLight(0xff7a30, 0, 1.6, 2); stoveGlow.position.set(-0.95, 1.05, 0.05); scene.add(stoveGlow);
const alarm = new THREE.PointLight(0xff2a1a, 0, 3, 2); alarm.position.set(0.9, 1.7, 0.2); scene.add(alarm);

// counter: painted cabinets with a butcher-block wood top
const COUNTER_Y = 0.92;
const cab = shadowed(new THREE.Mesh(new RoundedBoxGeometry(5.2, COUNTER_Y - 0.05, 0.62, 4, 0.03), std({ color: 0x2f7f86, roughness: 0.55 })));
cab.position.set(0, (COUNTER_Y - 0.05) / 2, 0); scene.add(cab);
for (let i = 0; i < 6; i++) {
  const door = shadowed(new THREE.Mesh(new RoundedBoxGeometry(0.8, 0.62, 0.02, 3, 0.012), std({ color: 0x37919a, roughness: 0.5 })));
  door.position.set(-2.1 + i * 0.84, 0.45, 0.315); scene.add(door);
  const knob = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), std({ color: 0xd9b25c, metalness: 1, roughness: 0.25 })));
  knob.position.set(-2.1 + i * 0.84 + (i % 2 ? -0.3 : 0.3), 0.62, 0.34); scene.add(knob);
}
const woodTop = std({ map: tex("wood_table_001_diff", 1), normalMap: tex("wood_table_001_nor", 1, false), roughnessMap: tex("wood_table_001_rough", 1, false), color: 0xffe2c8 });
woodTop.map.repeat.set(3, 0.5); woodTop.normalMap.repeat.set(3, 0.5); woodTop.roughnessMap.repeat.set(3, 0.5);
const top = shadowed(new THREE.Mesh(new RoundedBoxGeometry(5.3, 0.06, 0.7, 3, 0.02), woodTop)); top.position.set(0, COUNTER_Y - 0.03, 0); scene.add(top);
const toe = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.06, 0.02), std({ color: 0x1d3f44 })); toe.position.set(0, 0.03, 0.29); scene.add(toe);

// shelf with kettle and jug
const shelf = shadowed(new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.04, 0.24, 2, 0.01), woodTop)); shelf.position.set(-0.35, 1.78, -1.12); scene.add(shelf);
const kettle = prop(models.vintage_electric_kettle, 0.26); kettle.position.set(-0.7, 1.8, -1.12); kettle.rotation.y = 0.5; scene.add(kettle);
const jug = prop(models.jug_01, 0.24); jug.position.set(-0.2, 1.8, -1.12); scene.add(jug);
const spoon = prop(models.wooden_spoon, 0.3); spoon.position.set(0.12, 1.8, -1.1); spoon.rotation.set(0, 0.3, Math.PI / 2 - 0.15); scene.add(spoon);

// wall clock (the kitchen timer is also drawn over the pot)
const clock = prop(models.wall_clock, 0.42); clock.rotation.x = Math.PI / 2; clock.position.set(1.0, 2.25, -1.22); scene.add(clock);
{ const b = new THREE.Box3().setFromObject(clock); if (b.max.z - b.min.z > 0.2) { clock.rotation.set(0, 0, 0); clock.position.set(1.0, 2.05, -1.2); } }

// ---------- stations ----------
// stove: a dark enamel cooktop on the counter with a glowing burner ring
const STOVE = V3(-0.95, COUNTER_Y, 0.02);
const cook = shadowed(new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.08, 0.5, 3, 0.02), std({ color: 0x23262b, roughness: 0.35, metalness: 0.4 })));
cook.position.set(STOVE.x, COUNTER_Y + 0.04, STOVE.z); scene.add(cook);
const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.9, 0.3), toneMapped: false });
const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 8, 48), ringMat); ring.rotation.x = Math.PI / 2; ring.position.set(STOVE.x, COUNTER_Y + 0.085, STOVE.z); scene.add(ring);
for (const dx of [-0.2, 0.2]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 20), std({ color: 0xd9d4cc, metalness: 0.6, roughness: 0.3 })); k.rotation.x = Math.PI / 2; k.position.set(STOVE.x + dx, COUNTER_Y + 0.04, STOVE.z + 0.26); scene.add(k); }
const pot = prop(models.pot_enamel_01, 0.36); pot.position.set(STOVE.x, COUNTER_Y + 0.08, STOVE.z); scene.add(pot);
const potTop = new THREE.Box3().setFromObject(pot).max.y;
const soupMat = std({ color: 0xe8a050, roughness: 0.2, emissive: 0x401800 });
const soup = new THREE.Mesh(new THREE.CircleGeometry(0.12, 32), soupMat); soup.rotation.x = -Math.PI / 2; soup.position.set(STOVE.x, potTop - 0.05, STOVE.z); scene.add(soup);

// cutting board in front of the robot
const BOARD = V3(-0.2, COUNTER_Y, 0.08);
const board = prop(models.wooden_cutting_board, 0.5); board.position.copy(BOARD); board.rotation.y = 0.05; scene.add(board);
const boardTop = new THREE.Box3().setFromObject(board).max.y;

// serving pass at the left end, with a bell
const PASS = V3(-1.85, COUNTER_Y, 0.02);
const passMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.2, 0.8), toneMapped: false });
const passLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.12, 32, 1, true), std({ color: 0xd9b25c, metalness: 1, roughness: 0.3, side: THREE.DoubleSide }));
passLamp.position.set(PASS.x, 1.95, PASS.z); scene.add(passLamp);
const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), passMat); bulb.position.set(PASS.x, 1.9, PASS.z); scene.add(bulb);
const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.2), std({ color: 0x222222 })); cord.position.set(PASS.x, 2.6, PASS.z); scene.add(cord);
const passLight = new THREE.PointLight(0xffc887, 1.2, 2.2, 2); passLight.position.set(PASS.x, 1.85, PASS.z); scene.add(passLight);
const bowl = prop(models.wooden_bowl_01, 0.3); bowl.visible = false; scene.add(bowl);
const bowlTop = new THREE.Box3().setFromObject(bowl).max.y;
const bowlSoup = new THREE.Mesh(new THREE.CircleGeometry(0.11, 32), soupMat); bowlSoup.rotation.x = -Math.PI / 2; bowl.add(bowlSoup);

// conveyor belt bringing ingredients in from the right (the loop)
const BELT = { x0: 0.45, x1: 3.0, z: 0.06, y: COUNTER_Y + 0.08 };
const beltTex = canvasTex(64, 256, (g, w, h) => {
  g.fillStyle = "#2b2c30"; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) { g.fillStyle = "#3a3c42"; g.fillRect(0, y, w, 6); g.fillStyle = "#1c1d20"; g.fillRect(0, y + 6, w, 2); }
});
beltTex.wrapS = beltTex.wrapT = THREE.RepeatWrapping; beltTex.repeat.set(1, 8); beltTex.rotation = Math.PI / 2; beltTex.center.set(0.5, 0.5);
const beltLen = BELT.x1 - BELT.x0;
const belt = shadowed(new THREE.Mesh(new THREE.BoxGeometry(beltLen, 0.03, 0.3), [std({ color: 0x2b2c30 }), std({ color: 0x2b2c30 }), std({ map: beltTex, roughness: 0.7 }), std({ color: 0x2b2c30 }), std({ color: 0x2b2c30 }), std({ color: 0x2b2c30 })]));
belt.position.set((BELT.x0 + BELT.x1) / 2, BELT.y - 0.015, BELT.z); scene.add(belt);
const railMat = std({ color: 0xc8ccd2, metalness: 0.9, roughness: 0.25 });
for (const dz of [-0.17, 0.17]) { const r = shadowed(new THREE.Mesh(new RoundedBoxGeometry(beltLen + 0.06, 0.07, 0.03, 2, 0.01), railMat)); r.position.set(belt.position.x, BELT.y - 0.01, BELT.z + dz); scene.add(r); }
const rollers = [];
for (let i = 0; i < 2; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 16), railMat); r.rotation.x = Math.PI / 2; r.position.set(BELT.x0 + i * beltLen, BELT.y - 0.02, BELT.z); scene.add(r); rollers.push(r); }
// arrows painted on the belt side: the belt is the loop
const loopSign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.12), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, map: canvasTex(256, 64, (g) => {
  g.fillStyle = "rgba(255,170,40,.95)"; g.font = "bold 40px NotoSansSC"; g.textBaseline = "middle"; g.fillText("重复", 8, 34);
  for (let i = 0; i < 4; i++) { const x = 110 + i * 36; g.beginPath(); g.moveTo(x + 18, 18); g.lineTo(x, 32); g.lineTo(x + 18, 46); g.closePath(); g.fill(); }
}) }));
loopSign.position.set(1.6, BELT.y - 0.01, BELT.z + 0.187); scene.add(loopSign);

// signal light on a post: the condition lamp
const signal = new THREE.Group(); signal.position.set(0.82, COUNTER_Y, -0.18); scene.add(signal);
const post = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62), railMat)); post.position.y = 0.31; signal.add(post);
const housing = shadowed(new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.34, 0.1, 3, 0.03), std({ color: 0x1e2226, roughness: 0.4 }))); housing.position.y = 0.78; signal.add(housing);
const lamps = [0xff3020, 0xffb020, 0x30e070].map((c, i) => {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(0.12), toneMapped: false });
  const l = new THREE.Mesh(new THREE.SphereGeometry(0.036, 20, 14), m); l.position.set(0, 0.88 - i * 0.1, 0.045); signal.add(l);
  const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 20, 1, true, 0, Math.PI), std({ color: 0x1e2226, side: THREE.DoubleSide })); hood.rotation.set(Math.PI / 2, 0, 0); hood.position.set(0, 0.91 - i * 0.1, 0.07); signal.add(hood);
  return { m, base: new THREE.Color(c) };
});
function setLamp(i, on) { lamps.forEach((l, k) => l.m.color.copy(l.base).multiplyScalar(k === i ? 4 * on + 0.12 : 0.12)); }

// trash can in front of the counter
const TRASH = V3(1.35, 0, 0.62);
// the scan holds two cans; keep the left one and its lid
const trashSrc = models.metal_trash_can.clone(true);
{ trashSrc.updateMatrixWorld(true); const all = new THREE.Box3().setFromObject(trashSrc), mid = (all.min.x + all.max.x) / 2, drop = [];
  trashSrc.traverse((o) => { if (o.isMesh && new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).x > mid) drop.push(o); });
  drop.forEach((o) => o.parent.remove(o)); }
const trash = prop(trashSrc, 0.62, { axis: "y" }); trash.position.copy(TRASH); scene.add(trash);
const trashTop = new THREE.Box3().setFromObject(trash).max.y;

// ---------- ingredients ----------
const onion = prop(models.yellow_onion, 0.17);
const apple = prop(models.food_apple_01, 0.16);
const can = prop(models.russian_food_cans_01, 0.25);
// the spoiled apple: browned, bruised, with flies
apple.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color = new THREE.Color(0x7a6a3a); o.material.roughness = 0.9; } });
const items = [onion, apple, can]; items.forEach((m) => scene.add(m));
const flies = []; for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), std({ color: 0x111111 })); scene.add(f); flies.push(f); }
// onion slices: the same scanned onion, cut with clipping planes
const slices = [];
{
  const ob = new THREE.Box3().setFromObject(onion), w = ob.max.x - ob.min.x, n = 4;
  for (let i = 0; i < n; i++) {
    const s = onion.clone(true), x0 = ob.min.x + (w * i) / n, x1 = ob.min.x + (w * (i + 1)) / n;
    const planes = [new THREE.Plane(V3(1, 0, 0), -x0), new THREE.Plane(V3(-1, 0, 0), x1)];
    s.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.clippingPlanes = planes; o.material.side = THREE.DoubleSide; } });
    s.userData = { planes, x0, x1, cx: (x0 + x1) / 2 }; s.visible = false; scene.add(s); slices.push(s);
  }
}
// knife: steel blade + wooden handle
const knife = new THREE.Group();
{
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.006), std({ color: 0xdfe4ea, metalness: 1, roughness: 0.15 })); blade.position.x = 0.13;
  const handle = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.03, 0.022, 2, 0.008), std({ color: 0x6b3f22, roughness: 0.6 })); handle.position.x = -0.02;
  knife.add(blade, handle); knife.traverse((o) => (o.castShadow = true));
}

// ---------- the robot apprentice (procedural) ----------
const BOT = V3(0.12, 0, -0.62);
const bot = new THREE.Group(); bot.position.copy(BOT); scene.add(bot);
const shell = new THREE.MeshPhysicalMaterial({ color: 0xf4efe6, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 });
const accent = new THREE.MeshPhysicalMaterial({ color: 0xff8a3d, roughness: 0.35, clearcoat: 0.6 });
const dark = std({ color: 0x24282e, roughness: 0.4, metalness: 0.3 });
const body = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.36, 8, 32), shell)); body.position.y = 1.05; bot.add(body);
const belly = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.272, 0.025, 12, 48), accent)); belly.rotation.x = Math.PI / 2; belly.position.y = 0.98; bot.add(belly);
const apron = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.3, 0.3, 32, 1, true, -Math.PI * 0.42, Math.PI * 0.84), std({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide })));
apron.position.y = 0.86; apron.rotation.y = Math.PI / 2; bot.add(apron);
// chest program light: shows which block is running
const chestMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.6, 2.2), toneMapped: false });
const chest = new THREE.Mesh(new THREE.CircleGeometry(0.05, 32), chestMat); chest.position.set(0, 1.18, 0.272); bot.add(chest);
const chestRim = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.01, 8, 32), accent); chestRim.position.copy(chest.position); bot.add(chestRim);
const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.08, 24), dark); neck.position.y = 1.38; bot.add(neck);
const head = new THREE.Group(); head.position.y = 1.58; bot.add(head);
const skull = shadowed(new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.36, 0.38, 6, 0.1), shell)); head.add(skull);
const face = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.25, 0.04, 4, 0.04), new THREE.MeshPhysicalMaterial({ color: 0x0b0e12, roughness: 0.1, clearcoat: 1 }));
face.position.z = 0.175; head.add(face);
const eyeCanvas = document.createElement("canvas"); eyeCanvas.width = 256; eyeCanvas.height = 160;
const eyeTex = new THREE.CanvasTexture(eyeCanvas); eyeTex.colorSpace = THREE.SRGBColorSpace;
const eyes = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.225), new THREE.MeshBasicMaterial({ map: eyeTex, transparent: true, toneMapped: false, color: new THREE.Color(2.2, 2.2, 2.2) }));
eyes.position.z = 0.197; head.add(eyes);
const ears = [-1, 1].map((s) => {
  const e = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 24), accent)); e.rotation.z = Math.PI / 2; e.position.x = s * 0.265; head.add(e);
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.6, 2.2), toneMapped: false });
  const l = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.052, 20), m); l.rotation.z = Math.PI / 2; l.position.x = s * 0.27; head.add(l);
  return m;
});
// chef's hat
const hat = new THREE.Group(); hat.position.set(0, 0.2, -0.01); head.add(hat);
const cloth = std({ color: 0xffffff, roughness: 0.85 });
const band = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.1, 32), cloth)); band.position.y = 0.04; hat.add(band);
for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, p = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 16), cloth)); p.position.set(Math.cos(a) * 0.09, 0.14, Math.sin(a) * 0.09); hat.add(p); }
const crown = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 16), cloth)); crown.position.y = 0.19; hat.add(crown);
// arms: shoulder ball, two capsule segments, a two-finger gripper
function makeArm(side) {
  const g = { side, sh: V3(side * 0.33, 1.2, 0) };
  g.ball = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), accent)); g.ball.position.copy(g.sh); bot.add(g.ball);
  g.up = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.18, 6, 16), shell));
  g.fo = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.17, 6, 16), shell));
  g.el = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.058, 20, 14), dark));
  g.hand = new THREE.Group();
  const palm = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.055, 20, 14), accent)); g.hand.add(palm);
  g.fingers = [-1, 1].map((s) => { const f = shadowed(new THREE.Mesh(new RoundedBoxGeometry(0.025, 0.08, 0.04, 2, 0.01), dark)); f.position.set(s * 0.03, -0.06, 0); g.hand.add(f); return f; });
  bot.add(g.up, g.fo, g.el, g.hand);
  return g;
}
const armL = makeArm(-1), armR = makeArm(1);
armL.hand.add(knife); knife.position.set(0, -0.08, 0.02); knife.rotation.set(0, Math.PI / 2, -Math.PI / 2);
const Y = V3(0, 1, 0);
function poseArm(g, targetWorld, open = 0) {
  const T = bot.worldToLocal(targetWorld.clone()), S = g.sh.clone(), l1 = 0.3, l2 = 0.3;
  let d = T.clone().sub(S), dist = d.length(); const m = l1 + l2 - 0.005;
  if (dist > m) { d.multiplyScalar(m / dist); dist = m; }
  const dir = d.clone().normalize();
  const pole = V3(g.side * 0.4, -1, 0.5).sub(dir.clone().multiplyScalar(V3(g.side * 0.4, -1, 0.5).dot(dir))).normalize();
  const a = Math.acos(clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1));
  const E = S.clone().add(dir.clone().multiplyScalar(Math.cos(a) * l1)).add(pole.multiplyScalar(Math.sin(a) * l1));
  const H = S.clone().add(d);
  const place = (mesh, p, q) => { mesh.position.copy(p).add(q).multiplyScalar(0.5); mesh.quaternion.setFromUnitVectors(Y, q.clone().sub(p).normalize()); };
  place(g.up, S, E); place(g.fo, E, H); g.el.position.copy(E);
  g.hand.position.copy(H); g.hand.quaternion.setFromUnitVectors(V3(0, -1, 0), H.clone().sub(E).normalize());
  g.fingers.forEach((f, k) => (f.position.x = (k ? 1 : -1) * (0.03 + open * 0.025)));
  return bot.localToWorld(H.clone().add(H.clone().sub(E).normalize().multiplyScalar(0.09)));
}
// face: eyes drawn per mood
function drawEyes(mood, t) {
  const g = eyeCanvas.getContext("2d"), w = 256, h = 160; g.clearRect(0, 0, w, h);
  const col = { idle: "#7fe8ff", think: "#7fe8ff", yes: "#7dffa0", no: "#ffb050", stuck: "#ff5a48" }[mood];
  g.fillStyle = col; g.strokeStyle = col; g.lineCap = "round"; g.lineWidth = 14; g.shadowColor = col; g.shadowBlur = 18;
  const blink = mood === "idle" && (t % 3.7) < 0.12 ? 0.12 : 1;
  for (const s of [-1, 1]) {
    const cx = 128 + s * 58, cy = 80;
    if (mood === "yes") { g.beginPath(); g.arc(cx, cy + 14, 26, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    else if (mood === "stuck") { g.beginPath(); for (let a = 0; a < 12; a += 0.2) { const r = 3 + a * 2.4; g.lineTo(cx + Math.cos(a + t * 8 * s) * r, cy + Math.sin(a + t * 8 * s) * r); } g.lineWidth = 7; g.stroke(); g.lineWidth = 14; }
    else if (mood === "think") { g.beginPath(); g.roundRect(cx - 24, cy - 26, 48, 52, 20); g.fill(); g.fillStyle = "#0b0e12"; g.fillRect(cx - 24, cy - 30 + ((t * 120) % 60), 48, 6); g.fillStyle = col; }
    else { g.beginPath(); g.ellipse(cx, cy, 22, 30 * blink, 0, 0, 7); g.fill(); }
  }
  if (mood === "no") { g.beginPath(); g.moveTo(80, 128); g.quadraticCurveTo(128, 112, 176, 128); g.stroke(); }
  eyeTex.needsUpdate = true;
}

// ---------- steam, bubbles, puffs ----------
const puffTex = canvasTex(128, 128, (g) => {
  for (let i = 0; i < 14; i++) { const x = 34 + Math.random() * 60, y = 34 + Math.random() * 60, r = 18 + Math.random() * 26; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, "rgba(255,255,255,.35)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
});
const puffs = [];
function puff(p, o = {}) {
  let s = puffs.find((x) => !x.userData.on);
  if (!s) { s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false })); scene.add(s); puffs.push(s); }
  s.userData = { on: true, p: p.clone(), t: 0, life: o.life || 2.4, v: o.v || V3((rnd() - 0.5) * 0.05, 0.22 + rnd() * 0.1, 0), s0: o.s0 || 0.08, s1: o.s1 || 0.4, a: o.a || 0.45 };
  s.material.color.set(o.color || 0xffffff); s.material.rotation = rnd() * 6; s.visible = true;
}
function stepPuffs(dt) {
  for (const s of puffs) { const d = s.userData; if (!d.on) continue; d.t += dt; const u = d.t / d.life; if (u >= 1) { d.on = false; s.visible = false; continue; }
    s.position.copy(d.p).addScaledVector(d.v, d.t); s.position.x += Math.sin(d.t * 2 + d.p.x * 9) * 0.02 * u;
    s.scale.setScalar(lerp(d.s0, d.s1, easeOut(u))); s.material.opacity = d.a * Math.sin(Math.PI * Math.min(1, u * 1.15)); s.material.rotation += dt * 0.3; }
}
const bubbles = []; for (let i = 0; i < 10; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), std({ color: 0xffd39a, roughness: 0.1 })); b.visible = false; scene.add(b); bubbles.push({ m: b, ph: rnd() * 3, r: rnd() * 0.09, a: rnd() * 7 }); }
// kitchen timer over the pot: a ring that fills
const timerCanvas = document.createElement("canvas"); timerCanvas.width = timerCanvas.height = 128;
const timerT = new THREE.CanvasTexture(timerCanvas); timerT.colorSpace = THREE.SRGBColorSpace;
const timer = new THREE.Sprite(new THREE.SpriteMaterial({ map: timerT, transparent: true, depthWrite: false, toneMapped: false }));
timer.scale.setScalar(0.24); timer.position.set(STOVE.x, potTop + 0.36, STOVE.z); scene.add(timer);
function drawTimer(u, label) {
  const g = timerCanvas.getContext("2d"); g.clearRect(0, 0, 128, 128);
  g.fillStyle = "rgba(20,24,30,.85)"; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fill();
  g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 10; g.beginPath(); g.arc(64, 64, 42, 0, 7); g.stroke();
  g.strokeStyle = "#ffb020"; g.lineCap = "round"; g.beginPath(); g.arc(64, 64, 42, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2); g.stroke();
  g.fillStyle = "#fff"; g.font = "bold 34px NotoSansSC"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(label, 64, 66);
  timerT.needsUpdate = true;
}

// ---------- post: bloom, vignette ----------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.45, 0.6, 0.92); composer.addPass(bloom);
composer.addPass(new OutputPass());
composer.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime) * 43758.5453); }
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = vUv - .5; float v = smoothstep(.85, .2, length(d * vec2(1.1, 1.0)));
      c.rgb *= mix(.55, 1., v); c.rgb += (h(vUv * 800.) - .5) * .025; gl_FragColor = c; }`,
}));

// ---------- camera framing ----------
function frameCamera(t) {
  const w = innerWidth, h = innerHeight, asp = w / h;
  camera.aspect = asp;
  if (asp >= 1) { // landscape: whole kitchen, the program sits on the left
    camera.fov = 36; const x = -0.15 + Math.sin(t * 0.2) * 0.05;
    camera.position.set(x, 2.45, 4.2 - 0.2 * ease(clamp(t / 20, 0, 1))); camera.lookAt(x - 0.2, 1.05, 0);
  } else { // portrait: follow the action along the counter
    camera.fov = 52; const fx = track([[0, 0.2], [4.6, 0.45], [6.8, -0.2], [8.7, -0.75], [10.8, -1.25], [12.4, 0.5], [16, 0.6], [23, 0.5]], t);
    camera.position.set(fx, 2.25, 3.3); camera.lookAt(fx, 1.4, 0);
  }
  camera.updateProjectionMatrix();
}
function resize() { renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); }
addEventListener("resize", resize);

// ---------- the program (DOM blocks) and the timeline ----------
const $ = (id) => document.getElementById(id);
const BLOCKS = ["b-loop", "b-if1", "b-cut", "b-boil", "b-plate", "b-if2", "b-trash", "b-else"];
// [from, to, block, state]
const STATES = [
  [2.4, 4.4, "b-loop", "run"], [11.8, 13.2, "b-loop", "run"], [15.6, 17.0, "b-loop", "run"],
  [5.5, 6.4, "b-if1", "run"], [6.4, 10.9, "b-if1", "yes"],
  [7.2, 8.6, "b-cut", "run"], [8.6, 10.9, "b-cut", "done"], [8.6, 10.6, "b-boil", "run"], [10.6, 10.9, "b-boil", "done"], [10.6, 11.6, "b-plate", "run"],
  [13.6, 14.1, "b-if1", "run"], [14.1, 15.6, "b-if1", "no"], [14.1, 14.6, "b-if2", "run"], [14.6, 15.6, "b-if2", "yes"], [14.6, 15.6, "b-trash", "run"],
  [17.0, 17.5, "b-if1", "run"], [17.5, 23, "b-if1", "no"], [17.5, 18.2, "b-if2", "run"], [18.2, 23, "b-if2", "no"], [18.4, 23, "b-else", "want"],
];
const CAPTIONS = [
  [0, "机器人学徒只会照程序做菜"], [2.4, "传送带转一圈，送来一样食材——这就是“重复”"],
  [5.5, "判断：是蔬菜吗？"], [6.4, "是！绿灯，往下执行"], [7.2, "第一步：切"], [8.6, "第二步：煮，计时 3 分钟"], [10.6, "第三步：装盘，出菜！"],
  [11.8, "下一样：一个坏苹果"], [14.1, "不是蔬菜，看下一条：坏了吗？"], [14.6, "坏了——扔掉"],
  [15.6, "再下一样：一个罐头"], [18.2, "两条都对不上，红灯，机器人卡住了"], [19.8, "少了一块“否则”积木"],
];
const HELD = [[4.95, 6.9], [13.1, 15.0], [16.9, 99]];
const PICK = V3(0.62, BELT.y, BELT.z);
const SCAN = V3(0.5, 1.42, -0.18);
const beltPos = (t) => track([[0, -1.3], [2.4, -1.3], [4.4, 0], [11.8, 0], [13.2, 0.55], [15.6, 0.55], [17.0, 1.1], [23, 1.1]], t);
const itemX = (i, t) => PICK.x + i * 0.55 - beltPos(t);
const restR = V3(0.62, 1.05, -0.2), restL = V3(-0.3, 1.0, -0.1);
const handR = (t) => track([
  [0, restR.toArray()], [4.4, restR.toArray()], [4.95, [PICK.x, PICK.y + 0.17, PICK.z]], [5.5, SCAN.toArray()], [6.4, SCAN.toArray()],
  [6.9, [BOARD.x + 0.02, boardTop + 0.18, BOARD.z]], [7.3, restR.toArray()],
  [8.6, restR.toArray()], [8.8, [BOARD.x + 0.05, boardTop + 0.12, BOARD.z]], [9.2, [STOVE.x + 0.25, potTop + 0.2, STOVE.z]], [9.6, restR.toArray()],
  [10.6, restR.toArray()], [11.0, [STOVE.x + 0.15, potTop + 0.15, STOVE.z]], [11.6, [PASS.x + 0.35, COUNTER_Y + 0.35, PASS.z]], [12.2, restR.toArray()],
  [12.6, restR.toArray()], [13.1, [PICK.x, PICK.y + 0.17, PICK.z]], [13.6, SCAN.toArray()], [14.6, SCAN.toArray()], [14.9, [0.95, 1.55, 0.1]], [15.0, [1.1, 1.45, 0.2]], [15.5, restR.toArray()],
  [16.4, restR.toArray()], [16.9, [PICK.x, PICK.y + 0.17, PICK.z]], [17.4, SCAN.toArray()], [23, SCAN.toArray()],
], t);
const handL = (t) => {
  const base = track([[0, restL.toArray()], [7.0, restL.toArray()], [7.3, [BOARD.x - 0.05, boardTop + 0.24, BOARD.z + 0.02]], [8.4, [BOARD.x - 0.05, boardTop + 0.24, BOARD.z + 0.02]], [8.7, restL.toArray()]], t);
  const chop = t > 7.3 && t < 8.4 ? Math.max(0, Math.sin((t - 7.3) * Math.PI * 2 / 0.45)) * 0.13 : 0;
  return V3(base[0] + (t > 7.3 && t < 8.4 ? (t - 7.3) * 0.05 : 0), base[1] - chop, base[2]);
};

let lastT = -1, capIdx = -1, puffClock = 0, ventClock = 0;
function update(T, dt) {
  const t = T % LOOP;
  if (t < lastT) { capIdx = -1; }
  lastT = t;
  frameCamera(t);
  $("fade").style.opacity = t < 0.6 ? 1 - t / 0.6 : t > LOOP - 1 ? (t - (LOOP - 1)) / 0.9 : 0;

  // program blocks & caption
  for (const id of BLOCKS) { let st = ""; for (const [a, b, k, s] of STATES) if (k === id && t >= a && t < b) st = s; const el = $(id); const cls = "blk " + el.dataset.kind + (st ? " " + st : ""); if (el.className !== cls) el.className = cls; }
  let ci = 0; CAPTIONS.forEach(([s], i) => { if (t >= s) ci = i; });
  if (ci !== capIdx) { capIdx = ci; $("caption").textContent = CAPTIONS[ci][1]; }

  // signal lamp & robot mood
  const stuck = t >= 18.2;
  const thinking = (t > 5.5 && t < 6.4) || (t > 13.6 && t < 14.6) || (t > 17.0 && t < 18.2);
  let lamp = 1, on = 0.6 + 0.4 * Math.sin(t * 10);
  if ((t > 6.4 && t < 7.2) || (t > 14.6 && t < 15.4)) { lamp = 2; on = 1; }
  else if ((t > 14.1 && t < 14.6) || (t > 17.5 && t < 18.2)) { lamp = 0; on = 1; }
  else if (stuck) { lamp = 0; on = Math.sin(t * 9) > 0 ? 1 : 0.1; }
  else if (!thinking) { lamp = 2; on = 0.25; }
  setLamp(lamp, on);
  alarm.intensity = stuck ? (Math.sin(t * 9) > 0 ? 2.5 : 0) : 0;
  const mood = stuck ? "stuck" : thinking ? "think" : (t > 6.4 && t < 7.4) || (t > 10.6 && t < 12) || (t > 14.6 && t < 15.6) ? "yes" : (t > 14.1 && t < 14.6) || (t > 17.5 && t < 18.2) ? "no" : "idle";
  drawEyes(mood, T);
  const moodCol = { idle: [0.3, 1.6, 2.2], think: [0.3, 1.6, 2.2], yes: [0.4, 2.4, 0.8], no: [2.4, 1.2, 0.2], stuck: [3, 0.3, 0.2] }[mood];
  ears.forEach((m) => m.color.setRGB(...moodCol)); chestMat.color.setRGB(...moodCol.map((v) => v * (thinking ? 0.7 + 0.5 * Math.sin(T * 12) : 1)));

  // robot body
  const shake = stuck ? (noise1(T * 25) - 0.5) * 0.03 : 0;
  bot.position.set(BOT.x + shake, Math.sin(T * 2) * 0.012, BOT.z);
  bot.rotation.y = Math.sin(T * 0.7) * 0.04;
  const look = handR(t)[0] < 0.2 ? -0.25 : thinking ? 0.35 : 0;
  head.rotation.set(thinking ? 0.12 : 0, look + (stuck ? (noise1(T * 18) - 0.5) * 0.3 : 0), stuck ? Math.sin(T * 7) * 0.06 : 0);
  hat.rotation.z = Math.sin(T * 2.3) * 0.04;
  bot.updateMatrixWorld(true);
  const open = HELD.some(([a]) => t > a - 0.3 && t < a) ? 1 : 0;
  const hR = poseArm(armR, V3(...handR(t)), open);
  poseArm(armL, handL(t), 0);

  // belt
  beltTex.offset.x = -beltPos(t) * 3.2; rollers.forEach((r) => (r.rotation.y = beltPos(t) * 20));

  // onion: belt -> scan -> board -> sliced -> pot
  const chopN = t < 7.4 ? 0 : t < 7.85 ? 1 : t < 8.3 ? 2 : 3;
  items.forEach((m, i) => {
    const [h0, h1] = HELD[i];
    m.visible = true; m.rotation.set(0, 0, 0);
    if (t < h0) m.position.set(itemX(i, t), BELT.y, BELT.z);
    else if (t < h1) { m.position.copy(hR).add(V3(0, -0.15, 0)); m.rotation.y = T * 0.6; }
    else if (i === 0) { m.position.set(BOARD.x, boardTop, BOARD.z); m.visible = chopN === 0; }
    else if (i === 1) { const u = seg(t, 15.0, 15.55); m.position.set(lerp(1.1, TRASH.x, u), lerp(1.3, trashTop - 0.05, u) + Math.sin(u * Math.PI) * 0.4, lerp(0.2, TRASH.z, u)); m.rotation.set(u * 8, 0, u * 5); m.visible = u < 1; }
  });
  slices.forEach((s, k) => {
    const into = seg(t, 8.8 + k * 0.12, 9.25 + k * 0.12);
    s.visible = chopN > 0 && t < 9.4 + k * 0.12;
    const spread = Math.min(chopN, 3) / 3 * (k - 1.5) * 0.035;
    const board0 = V3(BOARD.x + spread, boardTop, BOARD.z), potP = V3(STOVE.x, potTop - 0.04, STOVE.z);
    const p = board0.clone().lerp(potP, into); p.y += Math.sin(into * Math.PI) * 0.35;
    s.position.copy(p);
    // clipping planes live in world space: slide them with the slice
    const off = s.position.x;
    s.userData.planes[0].set(V3(1, 0, 0), -(s.userData.x0 + off)); s.userData.planes[1].set(V3(-1, 0, 0), s.userData.x1 + off);
  });
  // flies over the bad apple
  flies.forEach((f, k) => { const a = items[1]; f.visible = a.visible && t > 1 && t < 15.5; f.position.copy(a.position).add(V3(Math.cos(T * (6 + k) + k * 2) * 0.1, 0.18 + Math.sin(T * (8 + k)) * 0.04, Math.sin(T * (5 + k) + k) * 0.08)); });

  // stove: heat on while cooking, bubbles, steam, timer
  const heat = t > 8.5 && t < 11.2 ? 1 : 0.25;
  ringMat.color.setRGB(3 * heat + 0.3, 0.9 * heat + 0.1, 0.3 * heat);
  stoveGlow.intensity = heat * (1.2 + 0.3 * noise1(T * 8));
  soup.visible = t > 9.0 && t < 11.0; soup.scale.setScalar(soup.visible ? 1 : 0.01);
  bubbles.forEach((b) => { b.m.visible = soup.visible; const u = ((T + b.ph) % 0.8) / 0.8; b.m.position.set(STOVE.x + Math.cos(b.a) * b.r, potTop - 0.05 + u * 0.03, STOVE.z + Math.sin(b.a) * b.r); b.m.scale.setScalar(1 - u); });
  puffClock -= dt;
  if (puffClock <= 0) { puffClock = heat > 0.5 ? 0.12 : 0.5; puff(V3(STOVE.x + (rnd() - 0.5) * 0.12, potTop, STOVE.z), { a: heat > 0.5 ? 0.5 : 0.2, s1: 0.5 }); }
  timer.visible = t > 8.9 && t < 10.9;
  if (timer.visible) { const u = seg(t, 9.0, 10.6); drawTimer(u, u < 1 ? String(3 - Math.floor(u * 3)) : "好"); timer.scale.setScalar(0.24 * easeOut(seg(t, 8.9, 9.1))); }

  // plating: the bowl appears at the pass and fills
  bowl.visible = t > 11.2;
  if (bowl.visible) { const u = easeOut(seg(t, 11.2, 11.6)); bowl.position.set(PASS.x, COUNTER_Y, PASS.z); bowl.scale.setScalar(lerp(0.3, 1, u)); bowlSoup.position.y = lerp(0.02, bowlTop * 0.8 / Math.max(0.3, lerp(0.3, 1, u)), seg(t, 11.3, 11.7)); bowlSoup.scale.setScalar(1);
    if (Math.floor(T * 6) % 3 === 0 && rnd() < 0.5) puff(V3(PASS.x + (rnd() - 0.5) * 0.1, COUNTER_Y + bowlTop, PASS.z), { a: 0.3, s1: 0.3, life: 1.8 }); }
  // stuck: steam from the head, alarm
  if (stuck) { ventClock -= dt; if (ventClock <= 0) { ventClock = 0.3; for (const s of [-1, 1]) puff(bot.localToWorld(V3(s * 0.28, 1.6, 0)), { v: V3(s * 0.35, 0.35, 0), a: 0.7, s0: 0.06, s1: 0.35, life: 1.2 }); } }
  // trash bump
  const bump = seg(t, 15.55, 15.9); trash.rotation.z = Math.sin(bump * Math.PI * 3) * 0.05 * (1 - bump);
  if (t > 15.55 && t < 15.6) puff(V3(TRASH.x, trashTop, TRASH.z), { a: 0.5, s1: 0.4, life: 0.8, color: 0xd8c8a8 });

  // floating labels follow 3D points
  label("tag-plate", V3(PASS.x, COUNTER_Y + 0.3, PASS.z), t > 11.6 && t < 15.5);
  label("tag-q", bot.localToWorld(V3(0.55, 1.78, 0)), stuck);
  label("tag-trash", V3(TRASH.x, trashTop + 0.25, TRASH.z), t > 15.5 && t < 17.5);
  stepPuffs(dt);
  composer.passes[3].uniforms.uTime.value = T % 10;
}
function label(id, p, show) {
  const el = $(id); el.classList.toggle("on", show); if (!show) return;
  const v = p.clone().project(camera); el.style.transform = `translate(${(v.x * 0.5 + 0.5) * innerWidth}px, ${(-v.y * 0.5 + 0.5) * innerHeight}px) translate(-50%, -100%)`;
}

// ---------- run ----------
let clockT = 0;
function render() { composer.render(); }
if (Q.has("t")) { const t0 = parseFloat(Q.get("t")); for (let x = 0; x < t0; x += 1 / 30) update(x, 1 / 30); clockT = t0; }
if (CAPTURE) {
  window.__frame = (dt) => { clockT += dt; update(clockT, dt); render(); return clockT; };
  window.__seek = (t) => { lastT = -1; for (let x = (clockT = 0); x < t; x += 1 / 30) update(x, 1 / 30); clockT = t; update(t, 1 / 30); render(); };
  update(0.001, 0.001); render();
} else {
  let last = performance.now();
  renderer.setAnimationLoop((now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; clockT += dt; update(clockT, dt); render(); });
}
window.__ready = true;
})();
