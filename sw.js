// 离线缓存：装到手机上以后没网也能玩
const CACHE = "robot-chef-v4-3d";
const FILES = [
  "./",
  "index.html",
  "style.css",
  "theme.css",
  "kitchen.js",
  "game.js",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "assets/fonts/NotoSansSC-subset.woff2",
  "assets/fonts/ZCOOLKuaiLe-subset.woff2",
  "assets/hdri/comfy_cafe.hdr",
  "assets/models/brass_pan_01.glb",
  "assets/models/jug_01.glb",
  "assets/models/metal_trash_can.glb",
  "assets/models/pot_enamel_01.glb",
  "assets/models/vintage_electric_kettle.glb",
  "assets/models/wall_clock.glb",
  "assets/models/wooden_spoon.glb",
  "assets/tex/interior_tiles_diff.webp",
  "assets/tex/interior_tiles_nor.webp",
  "assets/tex/interior_tiles_rough.webp",
  "assets/tex/wood_table_001_diff.webp",
  "assets/tex/wood_table_001_nor.webp",
  "assets/tex/wood_table_001_rough.webp",
  "assets/ui/b_boundary.png",
  "assets/ui/b_default.png",
  "assets/ui/b_literal.png",
  "assets/ui/b_order.png",
  "assets/ui/food-fish-bad.png",
  "assets/ui/food-fish.png",
  "assets/ui/food-meat-bad.png",
  "assets/ui/food-meat.png",
  "assets/ui/food-mush-bad.png",
  "assets/ui/food-mush.png",
  "assets/ui/food-veg-bad.png",
  "assets/ui/food-veg.png",
  "assets/ui/robot-face.png",
  "assets/ui/robot.png",
];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request).then((r) => {
      const copy = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match("index.html")))
  );
});
