// The 3D town. Drive with the buttons, arrow keys or WASD, or tap where you want to go.
// Distances are in metres. The road is a circle around the middle of the island.
import * as THREE from "./three.module.min.js";
import { Sky } from "./Sky.js"; // comes with three.js

const stops = [
  { name: "Depot", text: "Plan a delivery round, then compare it with the shortest route possible.", id: "round", label: "Open route planner" },
  { name: "Campus", text: "Route finding for new students, which adapts when a path is closed.", id: "campus", label: "Open campus routes" },
  { name: "Office", text: "A segmented network that keeps guests away from private systems.", id: "network", label: "Open network demo" },
  { name: "Shop", text: "A task app connecting managers and their teams.", id: "tasks", label: "Open task app" },
  { name: "Caravan park", text: "A rental platform, and what it taught me about storing passwords.", id: "caravans", label: "Open security demo" },
  { name: "Health centre", text: "My dissertation question: who should be seen first?", id: "queue", label: "Open queue model" },
  { name: "Your company", text: "I’m looking for a software developer role.", id: "contact", label: "Get in touch" },
];
const ROAD = 30, BUILDINGS = 45, EDGE = 57, POND = 8;
const byId = (id) => document.getElementById(id);
const hero = byId("top"), canvas = byId("road"), dialog = byId("inside");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const angleOf = (i) => (i / stops.length) * Math.PI * 2;
const onCircle = (angle, r, y = 0) => new THREE.Vector3(Math.sin(angle) * r, y, Math.cos(angle) * r);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)); // keep an angle between -180 and 180 degrees

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch (error) {
  window.useFlatScene(); // no 3D support: show the 2D version
  throw error;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; // handles bright skies the way a camera does
renderer.toneMappingExposure = 0.62;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xffffff, 130, 620);
const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 3000);
camera.position.set(60, 90, 170);
const phone = innerWidth < 700;

// ---------- light: a physically based sky that also lights and reflects in everything ----------
const sky = new Sky();
sky.scale.setScalar(2000);
Object.assign(sky.material.uniforms.turbidity, { value: 5 });
Object.assign(sky.material.uniforms.rayleigh, { value: 1.4 });
Object.assign(sky.material.uniforms.mieCoefficient, { value: 0.004 });
Object.assign(sky.material.uniforms.mieDirectionalG, { value: 0.8 });
scene.add(sky);
const reflections = new THREE.PMREMGenerator(renderer);
const skyOnly = new THREE.Scene();
const sun = new THREE.DirectionalLight(0xffffff, 5);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -78, right: 78, top: 78, bottom: -78, near: 10, far: 330 });
sun.shadow.mapSize.setScalar(phone ? 1536 : 3072);
sun.shadow.normalBias = 0.12; sun.shadow.radius = 3;
const skyLight = new THREE.HemisphereLight(0xdbe9f2, 0x6d7a55, 1.5);
// A soft light that follows the camera, so the side you're looking at is never too dark.
const fill = new THREE.DirectionalLight(0xffffff, 1.1);
scene.add(sun, skyLight, fill, fill.target);
const noon = new THREE.Color("#fff6e8"), evening = new THREE.Color("#ffb873");
const hazeDay = new THREE.Color("#c4d6e0"), hazeEvening = new THREE.Color("#e9bd94");

let lastReflection = -1;
function setSun(t) { // t runs from 0 (morning) to 1 (early evening)
  const height = THREE.MathUtils.degToRad(44 - t * 35), around = THREE.MathUtils.degToRad(-52);
  const direction = new THREE.Vector3(Math.sin(around) * Math.cos(height), Math.sin(height), Math.cos(around) * Math.cos(height));
  sun.position.copy(direction).multiplyScalar(170);
  sun.color.copy(noon).lerp(evening, t);
  sun.intensity = 5 - t;
  skyLight.intensity = 1.5 - t * 0.4;
  scene.fog.color.copy(hazeDay).lerp(hazeEvening, t);
  sky.material.uniforms.sunPosition.value.copy(direction);
  lampGlow.emissiveIntensity = Math.max(0, t - 0.45) * 9;
  if (Math.abs(t - lastReflection) > 0.09) { // reflections are costly, so only refresh them now and then
    lastReflection = t;
    skyOnly.add(sky);
    scene.environment?.dispose?.();
    scene.environment = reflections.fromScene(skyOnly, 0, 1, 3000).texture;
    scene.add(sky);
  }
}
scene.environmentIntensity = 0.42;

// ---------- surfaces, drawn in code so there are no image files to load ----------
let seed = 7;
const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; // same town every visit
function texture(size, draw, colour = true) {
  const c = document.createElement("canvas"); c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const grain = (g, size, light, spread, dotSize = 1) => {
  for (let y = 0; y < size; y += dotSize) for (let x = 0; x < size; x += dotSize) {
    const v = Math.round(light + (random() - 0.5) * spread);
    g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, dotSize, dotSize);
  }
};
const textures = {
  fine: texture(128, (g, s) => grain(g, s, 232, 30)),
  asphalt: texture(256, (g, s) => grain(g, s, 200, 90)),
  grass: texture(256, (g, s) => { grain(g, s, 205, 80, 2); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${random() < 0.5 ? "90,90,70" : "255,255,235"},.07)`; g.beginPath(); g.arc(random() * s, random() * s, 10 + random() * 26, 0, 7); g.fill(); } }),
  leaves: texture(512, (g, s) => { // small leaves with gaps between them, so tree edges look ragged like real ones
    for (let i = 0; i < 5200; i++) { const v = 120 + random() * 135; g.fillStyle = `rgb(${v},${v},${v * 0.92})`; g.beginPath(); g.ellipse(random() * s, random() * s, 6, 2.6, random() * 3.2, 0, 7); g.fill(); }
  }),
  brick: texture(256, (g, s) => {
    g.fillStyle = "#cfc8bf"; g.fillRect(0, 0, s, s);
    for (let r = 0; r < 16; r++) for (let c = -1; c < 8; c++) { const v = 175 + random() * 70; g.fillStyle = `rgb(${v},${v * 0.93},${v * 0.9})`; g.fillRect(c * 32 + (r % 2) * 16 + 1, r * 16 + 1, 30, 14); }
  }),
  cladding: texture(128, (g, s) => { for (let x = 0; x < s; x += 16) { const f = g.createLinearGradient(x, 0, x + 16, 0); f.addColorStop(0, "#b9bcbd"); f.addColorStop(0.25, "#fff"); f.addColorStop(0.7, "#eee"); f.addColorStop(1, "#9da1a3"); g.fillStyle = f; g.fillRect(x, 0, 16, s); } }),
  timber: texture(256, (g, s) => { for (let x = 0; x < s; x += 32) { const v = 185 + random() * 60; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 30, s); g.fillStyle = "#666"; g.fillRect(x + 30, 0, 2, s); for (let i = 0; i < 10; i++) { g.fillStyle = "rgba(60,40,20,.13)"; g.fillRect(x + random() * 28, 0, 1, s); } } }),
  ripples: texture(256, (g, s) => { // a normal map: colours store which way each bit of water tilts
    const image = g.createImageData(s, s), k = (Math.PI * 2) / s;
    const waves = Array.from({ length: 14 }, () => [Math.round((random() - 0.5) * 18), Math.round((random() - 0.5) * 18), random() * 7]);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      let dx = 0, dy = 0;
      for (const [a, b, p] of waves) { const v = Math.cos((x * a + y * b) * k + p); dx += a * v; dy += b * v; }
      image.data.set([128 + dx * 1.6, 128 + dy * 1.6, 255, 255], (y * s + x) * 4);
    }
    g.putImageData(image, 0, 0);
  }, false),
};
const made = new Map();
function surface(colour, { map, repeat = [1, 1], rough = 0.85, metal = 0 } = {}) {
  const key = [colour, map, repeat, rough, metal].join();
  if (!made.has(key)) {
    let t = null;
    if (map) { t = textures[map].clone(); t.repeat.set(...repeat); }
    made.set(key, new THREE.MeshStandardMaterial({ color: colour, map: t, roughness: rough, metalness: metal }));
  }
  return made.get(key);
}
const glass = surface("#5e7683", { rough: 0.06, metal: 0.9 });
const darkGlass = surface("#33454f", { rough: 0.08, metal: 0.9 });
const steel = surface("#3a4247", { rough: 0.45, metal: 0.6 });
const white = surface("#f1f1ec", { map: "fine", repeat: [4, 2], rough: 0.8 });
const concrete = surface("#b9b8b1", { map: "fine", repeat: [6, 6], rough: 0.95 });
const lampGlow = new THREE.MeshStandardMaterial({ color: "#e8e4d8", emissive: "#ffd9a0", emissiveIntensity: 0 });

function add(parent, geometry, material, x = 0, y = 0, z = 0, shadow = true) {
  const mesh = new THREE.Mesh(geometry, typeof material === "string" ? surface(material) : material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
// A box that stands on height y, which is easier to think about than its centre.
const block = (parent, w, h, d, material, x = 0, y = 0, z = 0) => add(parent, new THREE.BoxGeometry(w, h, d), material, x, y + h / 2, z);
// A window: a dark frame with reflective glass set into it.
function pane(parent, w, h, x, y, z, bars = 1, material = glass) {
  block(parent, w + 0.24, h + 0.24, 0.16, steel, x, y - 0.12, z);
  block(parent, w, h, 0.2, material, x, y, z);
  for (let i = 1; i < bars; i++) block(parent, 0.09, h, 0.26, steel, x - w / 2 + (w * i) / bars, y, z);
}
function lettering(text, background, colour, w, h, border) {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = Math.round((1024 * h) / w);
  const g = c.getContext("2d");
  if (background) { g.fillStyle = background; g.fillRect(0, 0, c.width, c.height); }
  if (border) { g.strokeStyle = colour; g.lineWidth = 12; g.beginPath(); g.roundRect(18, 18, c.width - 36, c.height - 36, 26); g.stroke(); }
  let size = c.height * 0.62;
  do { g.font = `700 ${size}px Overpass, Arial, sans-serif`; size -= 3; } while (g.measureText(text).width > c.width * 0.84);
  g.fillStyle = colour; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(text, c.width / 2, c.height * 0.54);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function sign(parent, text, background, colour, w, h, x, y, z, border = false) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: lettering(text, background, colour, w, h, border), transparent: !background, roughness: 0.6 }));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// ---------- land and sea ----------
const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
function landHeight(x, z) { // flat in town, rolling hills around it, then down to the water
  const r = Math.hypot(x, z), a = Math.atan2(x, z);
  const hills = 6.5 + 4 * Math.sin(a * 3 + 0.6) + 2.4 * Math.sin(a * 7 + 2) + 1.4 * Math.sin(x * 0.17) * Math.cos(z * 0.15);
  const shore = smooth((r - 80 - 5 * Math.sin(a * 4)) / 20);
  return smooth((r - 53) / 20) * hills * (1 - shore) - shore * 7;
}
{
  const land = new THREE.PlaneGeometry(240, 240, 170, 170); land.rotateX(-Math.PI / 2);
  const p = land.attributes.position, tint = [], c = new THREE.Color();
  const meadow = new THREE.Color("#7f9a58"), dark = new THREE.Color("#5d7a45"), sand = new THREE.Color("#cdbb93");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = landHeight(x, z);
    p.setY(i, y);
    c.copy(meadow).lerp(dark, Math.max(0, Math.min(1, 0.4 + 0.35 * Math.sin(x * 0.11) * Math.sin(z * 0.13) + y * 0.045)));
    if (Math.hypot(x, z) > 70) c.lerp(sand, smooth((1.4 - y) / 1.6));
    tint.push(c.r, c.g, c.b);
  }
  land.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3));
  land.computeVertexNormals();
  textures.grass.repeat.set(46, 46);
  add(scene, land, new THREE.MeshStandardMaterial({ map: textures.grass, vertexColors: true, roughness: 1 }));
}
const flat = (geometry, material, y) => { const m = add(scene, geometry, material, 0, y, 0, false); m.rotation.x = -Math.PI / 2; return m; };
const water = (repeat, colour) => { const n = textures.ripples.clone(); n.repeat.set(repeat, repeat); return new THREE.MeshStandardMaterial({ color: colour, roughness: 0.12, metalness: 0.35, normalMap: n, normalScale: new THREE.Vector2(0.35, 0.35) }); };
const seaWater = water(46, "#2c5a6b"), pondWater = water(3, "#3a6470");
seaWater.normalScale.setScalar(0.12);
flat(new THREE.CircleGeometry(1900, 64), seaWater, -1.6);
flat(new THREE.CircleGeometry(POND + 0.7, 48), concrete, 0.03);
flat(new THREE.CircleGeometry(POND, 48), pondWater, 0.07);
flat(new THREE.RingGeometry(ROAD - 6.4, ROAD + 6.4, 128), surface("#aaa9a3", { map: "fine", repeat: [40, 40], rough: 0.95 }), 0.04);
for (const r of [ROAD - 4.25, ROAD + 4]) flat(new THREE.RingGeometry(r, r + 0.25, 128), surface("#cfcec8"), 0.09);
flat(new THREE.RingGeometry(ROAD - 4, ROAD + 4, 128), surface("#4c4f51", { map: "asphalt", repeat: [22, 22], rough: 0.92 }), 0.07);
const lines = surface("#ecebe4", { rough: 0.7 });
for (let i = 0; i < 48; i++) flat(new THREE.RingGeometry(ROAD - 0.08, ROAD + 0.08, 3, 1, (i / 48) * Math.PI * 2, 0.055), lines, 0.1);
for (const r of [ROAD - 3.75, ROAD + 3.65]) flat(new THREE.RingGeometry(r, r + 0.1, 128), lines, 0.1);

// ---------- trees and street lamps: many copies of one shape, drawn together ----------
{
  const places = [];
  for (let i = 0; i < 7; i++) for (const [off, r] of [[-0.09, 40.5], [0.1, 41.5], [-0.02, 48], [0.12, 50]]) places.push([angleOf(i + 0.5) + off, r]);
  for (let i = 0; i < (phone ? 80 : 150); i++) places.push([random() * Math.PI * 2, 55 + random() * 25]);
  const crown = new THREE.SphereGeometry(1, 16, 11), p = crown.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.13 * Math.sin(x * 6 + y * 5) * Math.cos(z * 6 - y * 3); p.setXYZ(i, x * n, y * n, z * n); }
  crown.computeVertexNormals();
  textures.leaves.repeat.set(2, 1.4);
  const count = places.length * 5 + 40;
  const leaves = new THREE.InstancedMesh(crown, new THREE.MeshStandardMaterial({ map: textures.leaves, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.95 }), count);
  const shade = new THREE.InstancedMesh(crown, surface("#39492a", { rough: 1 }), count); // darker inside, seen through the gaps
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.24, 1, 7), surface("#5f4c3b", { rough: 1 }), places.length);
  const o = new THREE.Object3D(), c = new THREE.Color();
  places.forEach(([a, r], i) => {
    const at = onCircle(a, r), s = 0.85 + random() * 0.6; at.y = landHeight(at.x, at.z);
    o.rotation.set(0, random() * 6, 0); o.position.set(at.x, at.y + 1.5 * s, at.z); o.scale.set(s, 3.2 * s, s); o.updateMatrix(); trunks.setMatrixAt(i, o.matrix);
    c.setHSL(0.24 + random() * 0.07, 0.3 + random() * 0.12, 0.3 + random() * 0.1);
    for (let k = 0; k < 5; k++) {
      const turn = k * 1.6 + random(), out = k ? 0.95 * s : 0;
      o.position.set(at.x + Math.sin(turn) * out, at.y + (k ? 3.3 + random() * 0.9 : 4.7) * s, at.z + Math.cos(turn) * out);
      o.scale.setScalar((k ? 1.15 + random() * 0.4 : 1.5) * s); o.updateMatrix();
      leaves.setMatrixAt(i * 5 + k, o.matrix); leaves.setColorAt(i * 5 + k, c);
      o.scale.multiplyScalar(0.86); o.updateMatrix(); shade.setMatrixAt(i * 5 + k, o.matrix);
    }
  });
  for (let k = 0; k < 40; k++) { // low shrubs around the pond
    const at = onCircle((k / 40) * Math.PI * 2 + random() * 0.1, POND + 2.2 + random() * 1.6), size = 0.45 + random() * 0.4;
    o.rotation.set(0, random() * 6, 0); o.position.set(at.x, size * 0.5, at.z); o.scale.set(size, size * 0.8, size); o.updateMatrix();
    c.setHSL(0.25 + random() * 0.06, 0.32, 0.32); leaves.setMatrixAt(places.length * 5 + k, o.matrix); leaves.setColorAt(places.length * 5 + k, c);
    o.scale.multiplyScalar(0.86); o.updateMatrix(); shade.setMatrixAt(places.length * 5 + k, o.matrix);
  }
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.11, 6, 8), steel, 14);
  const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.12, 1.3), lampGlow, 14);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.16, at = onCircle(a, ROAD + 5.4), h = onCircle(a, ROAD + 4.8);
    o.scale.setScalar(1); o.rotation.set(0, a, 0);
    o.position.set(at.x, 3, at.z); o.updateMatrix(); posts.setMatrixAt(i, o.matrix);
    o.position.set(h.x, 6, h.z); o.updateMatrix(); heads.setMatrixAt(i, o.matrix);
  }
  for (const m of [leaves, shade, trunks, posts]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; }
  scene.add(leaves, shade, trunks, posts, heads);
}

// ---------- buildings: each one faces the road ----------
const lights = []; // office windows that switch on at the last stop
const roof = surface("#54585a", { map: "fine", repeat: [6, 4], rough: 0.95 });
const models = [
  (b) => { // depot: a modern warehouse
    block(b, 18, 6.4, 10, surface("#aab2b5", { map: "cladding", repeat: [9, 1], rough: 0.5, metal: 0.35 }));
    block(b, 18.3, 1.3, 10.3, surface("#1d4a3a", { rough: 0.5, metal: 0.2 }), 0, 6.2, 0); block(b, 17.6, 0.1, 9.6, roof, 0, 7.45, 0);
    for (const x of [-6, -1.6, 2.8]) {
      block(b, 3.7, 4.3, 0.25, steel, x, 0, 5); block(b, 3.3, 4, 0.3, surface("#d6d9d9", { map: "cladding", repeat: [0.2, 0.2], rough: 0.5, metal: 0.3 }), x, 0, 5.02);
      for (let i = 1; i < 8; i++) block(b, 3.3, 0.04, 0.34, steel, x, i * 0.5, 5.02);
      for (const e of [-2, 2]) block(b, 0.16, 1, 0.16, surface("#d9b23c"), x + e, 0, 6);
    }
    pane(b, 1.7, 2.6, 7, 0.05, 5, 2); pane(b, 1.7, 1.2, 7, 3.9, 5, 2);
    for (const [x, y] of [[7.4, 0], [7.4, 0.9], [8.4, 0]]) block(b, 0.9, 0.85, 0.9, surface("#b08a5b", { map: "fine" }), x, y, 7);
    return [-1.6, 6.85, 5.2, 7, 1];
  },
  (b) => { // campus: brick with a clock tower
    const brick = (w, h) => surface("#a5614a", { map: "brick", repeat: [w / 3.2, h / 3.2], rough: 0.95 });
    block(b, 21, 7, 9, brick(21, 7)); block(b, 21.4, 0.5, 9.4, "#d9d3c5", 0, 7, 0); block(b, 20.6, 0.1, 8.6, roof, 0, 7.45, 0);
    for (const x of [-9, -6.6, -4.2, 4.2, 6.6, 9]) for (const y of [0.9, 4.1]) { pane(b, 1.3, 2, x, y, 4.5, 2); block(b, 1.7, 0.18, 0.4, "#d9d3c5", x, y - 0.3, 4.55); }
    block(b, 4.4, 12, 4.4, brick(4.4, 12), 0, 0, 3); block(b, 4.8, 0.45, 4.8, "#d9d3c5", 0, 12, 3);
    add(b, new THREE.ConeGeometry(3.3, 3.2, 4), surface("#4c545b", { map: "fine", rough: 0.8 }), 0, 14.05, 3).rotation.y = Math.PI / 4;
    add(b, new THREE.CylinderGeometry(1.3, 1.3, 0.16, 40), steel, 0, 10, 5.2).rotation.x = Math.PI / 2;
    add(b, new THREE.CylinderGeometry(1.18, 1.18, 0.2, 40), "#f6f4ec", 0, 10, 5.21).rotation.x = Math.PI / 2;
    const now = new Date(); // the clock shows the visitor's time
    for (const [turn, length] of [[(now.getHours() % 12 + now.getMinutes() / 60) / 12, 0.6], [now.getMinutes() / 60, 0.95]]) {
      const hand = new THREE.Group(); hand.position.set(0, 10, 5.36); hand.rotation.z = -turn * Math.PI * 2;
      block(hand, 0.09, length, 0.05, "#1a1f1d"); b.add(hand);
    }
    pane(b, 2.2, 3.2, 0, 0, 5.2, 2, darkGlass); block(b, 3.2, 0.2, 1.6, steel, 0, 3.6, 5.8);
    return null;
  },
  (b) => { // office: three glass floors
    block(b, 13, 12.4, 9, surface("#d8d8d2", { map: "fine", repeat: [5, 5] }));
    for (let floor = 0; floor < 3; floor++) {
      pane(b, 12, 3, 0, 0.6 + floor * 4, 4.5, 8); block(b, 13.4, 0.35, 9.5, "#efeee8", 0, 3.95 + floor * 4, 0);
      for (const side of [-1, 1]) { const g = new THREE.Group(); g.rotation.y = side * Math.PI / 2; b.add(g); pane(g, 7.6, 3, 0, 0.6 + floor * 4, 6.5, 5); }
    }
    pane(b, 2.6, 2.9, 0, 0, 4.7, 2, darkGlass); block(b, 4, 0.22, 2.2, steel, 0, 3.25, 5.5);
    block(b, 3.4, 1.5, 3, steel, -3, 12.4, -1); block(b, 0.1, 3, 0.1, steel, 4, 12.4, 0); block(b, 0.9, 1.1, 0.25, white, 4, 14, 0.2);
    return null;
  },
  (b) => { // shop
    block(b, 16, 6, 9, surface("#b98d6d", { map: "brick", repeat: [5, 2], rough: 0.95 }));
    block(b, 16.3, 0.5, 9.3, "#e3dfd4", 0, 6, 0); block(b, 15.6, 0.1, 8.6, roof, 0, 6.45, 0);
    block(b, 15.4, 1.2, 0.4, surface("#1c3a57", { rough: 0.4 }), 0, 4.3, 4.6);
    pane(b, 5.3, 3.2, -4.6, 0.5, 4.5, 3); pane(b, 5.3, 3.2, 4.6, 0.5, 4.5, 3); pane(b, 2.6, 3.5, 0, 0.05, 4.5, 2, darkGlass);
    const shade = block(b, 15.4, 0.1, 2, surface("#24506f", { map: "timber", repeat: [4, 1], rough: 0.9 }), 0, 3.95, 5.5); shade.rotation.x = 0.28;
    for (const x of [-4.6, 4.6]) { block(b, 3, 0.75, 1, surface("#8c6a4a", { map: "timber" }), x, 0, 5.9); for (let i = 0; i < 12; i++) add(b, new THREE.SphereGeometry(0.17, 10, 8), ["#a8433a", "#c98f36", "#6f8a45"][Math.floor(i / 4)], x - 1.2 + (i % 12) * 0.22, 0.85, 5.75 + (i % 2) * 0.3); }
    return [0, 4.9, 4.85, 5, 0.95];
  },
  (b) => { // caravan park
    const outline = (w, h, r) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0.2); s.lineTo(-w / 2 + 0.3, h - r); s.quadraticCurveTo(-w / 2 + 0.4, h, -w / 2 + 1.2, h); s.lineTo(w / 2 - 1.2, h); s.quadraticCurveTo(w / 2 - 0.4, h, w / 2 - 0.2, h - r); s.lineTo(w / 2, 0.2); return s; };
    for (const [x, c, turn] of [[-5.8, "#6d8797", 0.22], [5.8, "#8d6f57", -0.2]]) {
      const v = new THREE.Group(); v.position.x = x; v.rotation.y = turn; b.add(v);
      add(v, new THREE.ExtrudeGeometry(outline(8.4, 3.5, 1), { depth: 3, bevelSize: 0.15, bevelThickness: 0.15, bevelSegments: 4 }), surface("#f0efea", { rough: 0.35 }), 0, 0.7, -1.5);
      block(v, 8.1, 0.34, 3.36, surface(c, { rough: 0.4 }), 0, 1.6);
      pane(v, 1.8, 0.95, -2.5, 2.35, 1.66); pane(v, 1.4, 0.95, 2.9, 2.35, 1.66); block(v, 1.1, 2.5, 0.12, surface("#dedcd5", { rough: 0.4 }), 0.9, 1, 1.68); pane(v, 0.6, 0.7, 0.9, 2.5, 1.74);
      for (const z of [-1.45, 1.45]) { add(v, new THREE.CylinderGeometry(0.58, 0.58, 0.32, 24), "#1d1f20", -0.6, 0.58, z).rotation.x = Math.PI / 2; add(v, new THREE.CylinderGeometry(0.32, 0.32, 0.34, 16), surface("#b8bcbd", { rough: 0.3, metal: 0.8 }), -0.6, 0.58, z).rotation.x = Math.PI / 2; }
      block(v, 1.7, 0.1, 0.12, steel, 4.9, 0.75); block(v, 0.08, 0.8, 0.08, steel, 5.4, 0);
      block(v, 5, 0.25, 2.4, surface("#93775a", { map: "timber", repeat: [2, 1] }), 0.6, 0, 3);
    }
    return null;
  },
  (b) => { // health centre
    block(b, 19, 6.2, 9, white); block(b, 19.4, 0.45, 9.6, "#5b6467", 0, 6.2, 0);
    block(b, 6, 7.6, 9.6, surface("#a88460", { map: "timber", repeat: [3, 1.5], rough: 0.9 }), 0, 0, 0.2); block(b, 6.3, 0.3, 10, "#5b6467", 0, 7.6, 0.2);
    for (const x of [-6.3, 6.3]) { pane(b, 5, 1.7, x, 1, 4.5, 4); pane(b, 5, 1.7, x, 3.9, 4.5, 4); }
    pane(b, 3.8, 3.3, 0, 0, 5.02, 4, darkGlass); block(b, 5.6, 0.22, 2.6, "#5b6467", 0, 3.6, 5.8); for (const x of [-2.6, 2.6]) block(b, 0.14, 3.6, 0.14, steel, x, 0, 6.9);
    const cross = surface("#0d7a55", { rough: 0.5 }); block(b, 0.42, 1.3, 0.12, cross, -2.1, 4.95, 5.06); block(b, 1.3, 0.42, 0.12, cross, -2.1, 5.39, 5.06);
    return [0.75, 5.6, 5.08, 3.9, 0.8];
  },
  (b) => { // the visitor's company
    block(b, 12, 22, 9, surface("#2f3b42", { rough: 0.4, metal: 0.4 }));
    for (let r = 0; r < 7; r++) for (let c = 0; c < 6; c++) {
      const g = new THREE.MeshStandardMaterial({ color: "#5e7683", roughness: 0.07, metalness: 0.88, emissive: "#000000" });
      block(b, 1.74, 2.3, 0.2, g, -4.75 + c * 1.9, 4.1 + r * 2.55, 4.5); lights.push(g);
    }
    for (const side of [-1, 1]) { const g = new THREE.Group(); g.rotation.y = side * Math.PI / 2; b.add(g); for (let r = 0; r < 7; r++) pane(g, 8, 2.2, 0, 4.1 + r * 2.55, 6, 5); }
    pane(b, 10.8, 3, 0, 0.1, 4.55, 6, darkGlass); block(b, 6, 0.25, 2.8, "#e6e4dc", 0, 3.4, 5.6);
    block(b, 4, 1.6, 4, steel, 0, 22, -1);
    return [0, 3.02, 6, 0, 0];
  },
];
const tops = [10.5, 18, 17, 10, 8, 11, 25.5];
const buildings = stops.map((stop, i) => {
  const b = new THREE.Group();
  b.position.copy(onCircle(angleOf(i), BUILDINGS));
  b.rotation.y = angleOf(i) + Math.PI;
  b.userData.name = models[i](b);
  const yard = add(b, new THREE.PlaneGeometry(i === 4 ? 22 : 12, 8), i === 4 ? surface("#b7ab93", { map: "asphalt", repeat: [6, 3], rough: 1 }) : concrete, 0, 0.05, i === 4 ? 3 : 8, false); yard.rotation.x = -Math.PI / 2;
  b.traverse((part) => { part.userData.stop = i; });
  scene.add(b);
  // A marked bay in the road where the van stops.
  const bay = new THREE.Group(); bay.position.copy(onCircle(angleOf(i), ROAD, 0.09)); bay.rotation.y = angleOf(i); scene.add(bay);
  for (const [w, d, x, z] of [[8.6, 0.12, 0, 1.75], [8.6, 0.12, 0, -1.75], [0.12, 3.6, 4.3, 0], [0.12, 3.6, -4.3, 0]]) add(bay, new THREE.BoxGeometry(w, 0.02, d), lines, x, 0, z, false);
  return b;
});
// Signs need the site's own font, so wait for it first.
const labels = [];
document.fonts.load("700 40px Overpass").catch(() => {}).then(() => {
  stops.forEach((stop, i) => {
    const at = buildings[i].userData.name;
    if (at?.[3]) { const [x, y, z, w, h] = at; sign(buildings[i], stop.name, null, "#ffffff", w, h, x, y, z).userData.stop = i; }
    // a green road sign beside each stop
    const post = new THREE.Group(); post.position.copy(onCircle(angleOf(i) - 0.2, ROAD + 7.2)); post.rotation.y = angleOf(i) + Math.PI + 0.12; scene.add(post);
    const w = Math.max(3.6, stop.name.length * 0.42 + 1.2);
    for (const x of [-w / 3, w / 3]) block(post, 0.12, 3.1, 0.12, surface("#9ea3a4", { rough: 0.4, metal: 0.6 }), x, 0, -0.06);
    block(post, w, 1.2, 0.06, "#9ea3a4", 0, 1.9, 0);
    sign(post, stop.name, "#0c4a35", "#ffffff", w, 1.2, 0, 2.5, 0.05, true);
    // a small label that floats over the building in the opening view
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: lettering(stop.name, "#ffffff", "#13211b", w, 1.1), depthTest: false, toneMapped: false, sizeAttenuation: false }));
    label.scale.set(w * 0.021, 0.0231, 1); label.position.copy(buildings[i].position).setY(tops[i]); label.userData.stop = i;
    scene.add(label); labels.push(label);
  });
  for (const side of [-1, 1]) { const s = sign(van, "Wasif Meah", null, "#0c4a35", 2.5, 0.66, side * 1.36, 2.2, -1.5); s.rotation.y = (side * Math.PI) / 2; }
  wake();
});

// ---------- van ----------
const van = new THREE.Group();
{
  const bodywork = surface("#f3f4f2", { rough: 0.28, metal: 0.15 }), trim = surface("#22282a", { rough: 0.6 }), green = surface("#0f5a40", { rough: 0.35 });
  const side = new THREE.Shape();
  side.moveTo(-3.1, 0.62); side.lineTo(-3.1, 2.85); side.quadraticCurveTo(-3.1, 3.1, -2.85, 3.1); side.lineTo(0.75, 3.1);
  side.quadraticCurveTo(1.05, 3.08, 1.25, 2.85); side.lineTo(2.05, 1.92); side.quadraticCurveTo(2.75, 1.78, 2.9, 1.45); side.quadraticCurveTo(3, 1.1, 2.95, 0.62);
  const body = add(van, new THREE.ExtrudeGeometry(side, { depth: 2.42, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 4, curveSegments: 12 }), bodywork, 1.21, 0, 0);
  body.rotation.y = -Math.PI / 2;
  const screen = block(van, 2.16, 1.14, 0.06, darkGlass, 0, 1.92, 1.73); screen.rotation.x = -0.71;
  for (const x of [-1.32, 1.32]) {
    block(van, 0.05, 0.72, 1.05, darkGlass, x, 1.95, 0.75); block(van, 0.04, 0.26, 4.9, green, x, 1.12, -0.4);
    block(van, 0.05, 1.9, 0.03, trim, x, 0.95, 0.05);
    block(van, 0.24, 0.36, 0.14, trim, x * 1.12, 1.95, 1.4);
    for (const z of [1.75, -1.85]) add(van, new THREE.CylinderGeometry(0.72, 0.72, 0.1, 28), trim, x * 0.985, 0.66, z).rotation.z = Math.PI / 2;
    block(van, 0.5, 0.26, 0.12, surface("#ffffff", { rough: 0.1, metal: 0.4 }), x * 0.66, 1.18, 2.98); block(van, 0.2, 0.62, 0.08, surface("#a3211c", { rough: 0.25 }), x * 0.87, 1.25, -3.2);
  }
  block(van, 2.62, 0.34, 0.24, trim, 0, 0.5, 2.98); block(van, 2.62, 0.3, 0.2, trim, 0, 0.5, -3.16); block(van, 1.2, 0.22, 0.1, trim, 0, 1.2, 3.02);
  block(van, 0.03, 2, 0.05, trim, 0, 0.95, -3.21); block(van, 0.62, 0.16, 0.04, "#e6c64a", 0.55, 0.95, -3.22); block(van, 0.62, 0.15, 0.04, "#f4f4ee", 0, 0.58, 3.12);
}
const wheels = [[-1.16, 1.75], [1.16, 1.75], [-1.16, -1.85], [1.16, -1.85]].map(([x, z]) => {
  const w = new THREE.Group(); w.position.set(x, 0.56, z);
  add(w, new THREE.CylinderGeometry(0.56, 0.56, 0.36, 28), "#17191a").rotation.z = Math.PI / 2;
  add(w, new THREE.CylinderGeometry(0.33, 0.33, 0.39, 20), surface("#b8bcbd", { rough: 0.3, metal: 0.8 })).rotation.z = Math.PI / 2;
  for (let i = 0; i < 5; i++) { const s = block(w, 0.4, 0.28, 0.07, "#3c4143", 0, 0, 0); s.rotation.x = (i / 5) * Math.PI * 2; s.position.y = Math.cos(s.rotation.x) * 0.17; s.position.z = Math.sin(s.rotation.x) * 0.17; }
  van.add(w); return w;
});
van.position.copy(onCircle(angleOf(0) - 0.55, ROAD));
scene.add(van);
let heading = angleOf(0) - 0.55 + Math.PI / 2, speed = 0;

// ---------- parcels ----------
const delivered = new Set();
const parcels = [];
function deliver(i) {
  if (delivered.has(i)) return;
  delivered.add(i);
  byId("tally").textContent = `${delivered.size} of ${stops.length} delivered`;
  const mesh = block(scene, 1, 0.8, 1, surface("#b08a5b", { map: "fine" }));
  block(mesh, 0.22, 0.82, 1.02, "#d8c39a", 0, -0.41);
  const to = onCircle(angleOf(i) + 0.08, 37.4, 0.45);
  if (delivered.size > 2) byId("hint").hidden = true;
  parcels.push({ mesh, from: van.position.clone().setY(2.5), to, t: 0 });
  if (i === 6) lights.forEach((w, n) => setTimeout(() => { if (n % 5 !== 3) w.emissive.set("#96683a"); wake(); }, (n * 37) % 42 * 50));
}

// ---------- driving ----------
let touring = true;        // before the visitor starts, the van does laps
let current = -1;          // the stop on the sign
let goal = null;           // { stop: number } or { point: Vector3 } or null when the visitor is steering
let parked = null;         // the stop the van is standing at
const keys = new Set();

function showStop(i) {
  if (current === i) return;
  current = i;
  byId("stop-title").textContent = stops[i].name;
  byId("stop-text").textContent = stops[i].text;
  byId("stop-link").textContent = stops[i].label;
  byId("stop-link").href = "#" + stops[i].id;
}
function driveTo(i) {
  i = (i + stops.length) % stops.length;
  showStop(i);
  goal = { stop: i }; parked = null;
  if (calm.matches) { // no animation: move straight there
    van.position.copy(onCircle(angleOf(i), ROAD)); heading = angleOf(i) + Math.PI / 2; speed = 0; goal = null; parked = i; deliver(i); cut = true;
  }
  wake();
}

function steerTowards(target, dt, top) {
  const dx = target.x - van.position.x, dz = target.z - van.position.z;
  const off = wrap(Math.atan2(dx, dz) - heading);
  heading += Math.max(-2.7 * dt, Math.min(2.7 * dt, off));
  const wanted = Math.abs(off) > 1.1 ? 4 : top;
  speed += (wanted - speed) * Math.min(1, dt * 3);
}

function drive(dt) {
  const forward = keys.has("up") - keys.has("down"), turn = keys.has("left") - keys.has("right");
  if (forward || turn) { goal = null; parked = null; }
  if (touring) {
    const here = Math.atan2(van.position.x, van.position.z);
    steerTowards(onCircle(here + 0.28, ROAD), dt, 13);
  } else if (goal?.stop !== undefined) {
    const here = Math.atan2(van.position.x, van.position.z), left = wrap(angleOf(goal.stop) - here);
    const spot = onCircle(angleOf(goal.stop), ROAD), distance = van.position.distanceTo(spot);
    if (distance < 1.6) { parked = goal.stop; goal = null; deliver(parked); }
    // Aim a little way ahead around the circle, so the van follows the road.
    else steerTowards(distance < 7 ? spot : onCircle(here + Math.sign(left) * Math.min(0.28, Math.abs(left)), ROAD), dt, Math.min(19, 3 + distance * 1.1));
  } else if (goal?.point) {
    const distance = van.position.distanceTo(goal.point);
    if (distance < 2.2) goal = null; else steerTowards(goal.point, dt, Math.min(17, 3 + distance));
  } else {
    speed += (forward * (forward > 0 ? 18 : 8) - speed) * Math.min(1, dt * (forward ? 1.8 : 4));
    heading += turn * dt * 2.3 * Math.max(-1, Math.min(1, speed / 7));
  }
  van.position.x += Math.sin(heading) * speed * dt;
  van.position.z += Math.cos(heading) * speed * dt;

  // Keep the van on the island and out of the pond and buildings.
  const r = Math.hypot(van.position.x, van.position.z);
  const push = (cx, cz, min) => {
    const dx = van.position.x - cx, dz = van.position.z - cz, d = Math.hypot(dx, dz) || 0.01;
    if (d < min) { van.position.x = cx + (dx / d) * min; van.position.z = cz + (dz / d) * min; speed *= 0.9; if (goal?.point) goal = null; }
  };
  if (r > EDGE - 2) { van.position.multiplyScalar((EDGE - 2) / r); speed *= 0.9; if (goal?.point) goal = null; }
  push(0, 0, POND + 1.6);
  buildings.forEach((b) => push(b.position.x, b.position.z, 11.5));

  // Passing close to a stop while steering counts as arriving.
  if (!goal && !touring) stops.forEach((_, i) => {
    if (van.position.distanceTo(onCircle(angleOf(i), ROAD)) < 5) { showStop(i); deliver(i); if (Math.abs(speed) < 0.6 && !forward) parked = i; }
  });
  van.rotation.y = heading;
  van.rotation.z = Math.sin(clock * 19) * 0.003 * Math.min(1, Math.abs(speed) / 8);
  wheels.forEach((w) => { w.rotation.x += (speed * dt) / 0.58; });
}

// ---------- camera, sky and the frame loop ----------
const lookAt = new THREE.Vector3(0, 0, 0);
let clock = 0, last = 0, running = false, visible = true, cut = false, dusk = 0;

function moveCamera(dt) {
  const tall = camera.aspect < 0.9;
  let from, to;
  if (touring) { // slowly circle the island from above
    const a = clock * 0.05 + 0.5;
    from = onCircle(a, tall ? 158 : 124, tall ? 104 : 62);
    to = new THREE.Vector3(0, tall ? 4 : 12, 0);
  } else if (parked !== null) { // stand back across the road and look at the building
    from = onCircle(angleOf(parked) + 0.2, tall ? 3 : 7, tall ? 11 : 8);
    const high = parked === 6 ? 3 : 0; // the last building is taller
    to = onCircle(angleOf(parked), 42, (tall ? 6.5 : 6) + high);
  } else {
    const back = tall ? 17 : 13;
    from = new THREE.Vector3(van.position.x - Math.sin(heading) * back, tall ? 10 : 6.6, van.position.z - Math.cos(heading) * back);
    to = new THREE.Vector3(van.position.x + Math.sin(heading) * 9, tall ? 3 : 4, van.position.z + Math.cos(heading) * 9);
  }
  const ease = cut ? 1 : 1 - Math.exp(-dt * 2.2);
  camera.position.lerp(from, ease); lookAt.lerp(to, ease); camera.lookAt(lookAt);
  fill.position.copy(camera.position); fill.target.position.copy(lookAt);
  cut = false;
}

function step(dt) {
  clock += dt;
  drive(dt); moveCamera(dt);
  dusk += (delivered.size / stops.length - dusk) * (calm.matches ? 1 : Math.min(1, dt * 0.8));
  setSun(dusk);
  seaWater.normalMap.offset.set(clock * 0.012, clock * 0.008); pondWater.normalMap.offset.set(clock * 0.01, clock * 0.006);
  for (const l of labels) l.visible = touring;
  for (const p of parcels) {
    p.t = calm.matches ? 1 : Math.min(1, p.t + dt / 0.9);
    p.mesh.position.lerpVectors(p.from, p.to, p.t); p.mesh.position.y += Math.sin(p.t * Math.PI) * 5; p.mesh.rotation.y = p.t * 6;
  }
  renderer.render(scene, camera);
}
function frame(now) {
  if (!visible || dialog.open) { running = false; return; }
  step(Math.min((now - last) / 1000, 0.05)); last = now;
  requestAnimationFrame(frame);
}
function wake() {
  if (calm.matches) { step(0.016); return; }
  if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
}

// ---------- controls ----------
function began() {
  if (!touring) return;
  touring = false;
  hero.classList.add("driving");
  byId("next").textContent = "Next stop";
  frameView();
  if (current < 0) showStop(0);
}
byId("next").addEventListener("click", () => {
  if (touring) { began(); driveTo(0); } else driveTo(current + 1);
});
byId("back").addEventListener("click", () => { began(); driveTo(current - 1); });

const names = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right" };
addEventListener("keydown", (e) => {
  const key = names[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (!key || !visible || dialog.open || e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input, select, textarea")) return;
  // Arrow keys still scroll the page until the visitor clicks into the town.
  if (e.key.startsWith("Arrow")) { if (document.activeElement !== canvas) return; e.preventDefault(); }
  keys.add(key); began(); wake();
});
addEventListener("keyup", (e) => keys.delete(names[e.key.length === 1 ? e.key.toLowerCase() : e.key]));
addEventListener("blur", () => keys.clear());

const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function under(e) { // what is below the pointer: a building, or a point on the ground
  const box = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), camera);
  const hit = ray.intersectObjects(buildings, true)[0];
  if (hit) return { stop: hit.object.userData.stop };
  const point = ray.ray.intersectPlane(ground, new THREE.Vector3());
  return point && Math.hypot(point.x, point.z) < EDGE ? { point } : null;
}
canvas.addEventListener("click", (e) => {
  canvas.focus({ preventScroll: true });
  const target = under(e);
  if (!target) return;
  began();
  if (target.stop !== undefined) { if (parked === target.stop) open(target.stop); else driveTo(target.stop); return; }
  if (!calm.matches) { goal = target; parked = null; wake(); }
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse") canvas.style.cursor = under(e)?.stop !== undefined ? "pointer" : "";
});

// ---------- opening a project: borrow its section from the page, then put it back ----------
const inside = byId("inside-body");
let borrowed = null;
function open(i) {
  const section = byId(stops[i].id);
  if (!section.classList.contains("job")) { section.scrollIntoView(); return; }
  borrowed = { section, content: section.firstElementChild };
  inside.className = section.className;
  inside.replaceChildren(borrowed.content);
  keys.clear();
  dialog.showModal(); dialog.scrollTop = 0;
}
byId("stop-link").addEventListener("click", (e) => { e.preventDefault(); open(current); });
byId("leave").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
dialog.addEventListener("close", () => { borrowed?.section.append(borrowed.content); borrowed = null; wake(); });

// Slide the picture sideways or down so the road sign never covers the building.
function frameView() {
  const w = canvas.clientWidth, h = canvas.clientHeight, tall = w / h < 0.9;
  if (touring) camera.setViewOffset(w, h, tall ? 0 : -w * 0.2, tall ? -h * 0.2 : -h * 0.05, w, h);
  else camera.setViewOffset(w, h, tall ? 0 : w * 0.15, tall ? -h * 0.17 : 0, w, h);
}
new ResizeObserver(() => {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = camera.aspect < 0.9 ? 56 : 42;
  frameView();
  wake();
}).observe(canvas);
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); else keys.clear(); }).observe(canvas);
byId("hint").hidden = false;
hero.classList.add("town");
byId("next").textContent = "Explore the town";
if (calm.matches) { cut = true; }
wake();
