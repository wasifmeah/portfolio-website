{
// The driving scene. Everything is drawn on one canvas.
// "x" is the van's position along the road, in pixels. The camera follows it.

const stops = [
  { title: "The depot", text: "I’ve driven rounds for Amazon and Tesco. See if you can plan one better than my route planner.", link: "#round", label: "Plan a round" },
  { title: "Campus", text: "Close a path and watch the route change. It’s the next step for my campus app.", link: "#campus", label: "Find a building" },
  { title: "Three-floor office", text: "Try to reach the admin computer from the guest Wi-Fi.", link: "#network", label: "Test the network" },
  { title: "The shop floor", text: "Add a task on the manager’s phone and it lands on the employee’s.", link: "#tasks", label: "Use the app" },
  { title: "Caravan park", text: "See the password mistake I made, and how it’s fixed.", link: "#caravans", label: "Spot the mistake" },
  { title: "Health centre", text: "Eight people are waiting. You decide who goes first.", link: "#queue", label: "Run the queue" },
  { title: "Your company?", text: "The van’s empty and I’m looking for a software developer role.", link: "#contact", label: "Get in touch" },
];
const GAP = 900; // distance between stops

const canvas = document.getElementById("road");
const ctx = canvas.getContext("2d");
const nextButton = document.getElementById("next");
const backButton = document.getElementById("back");
const calm = matchMedia("(prefers-reduced-motion: reduce)");

let width = 0, height = 0, small = false;
let x = -420, speed = 0, wheel = 0;
let current = 0;               // the stop we are at, or driving to
let time = 0, last = 0, running = false, visible = true;
const delivered = new Map();   // stop number -> the time its parcel left the van

// ---------- small drawing helpers ----------
const box = (px, py, w, h, colour, r = 0) => {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(px, py, w, h, r);
  ctx.fill();
};
const dot = (px, py, r, colour) => {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(px, py, r, 0, Math.PI * 2);
  ctx.fill();
};
const shape = (points, colour) => {
  ctx.fillStyle = colour;
  ctx.beginPath();
  points.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.fill();
};
const words = (text, px, py, size, colour) => {
  ctx.fillStyle = colour;
  ctx.font = `800 ${size}px Overpass, Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(text, px, py);
};
const windows = (px, py, cols, rows, stepX, stepY, w, h, colour) => {
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) box(px + c * stepX, py + r * stepY, w, h, colour, 2);
};
const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join()})`;
const tree = (px, s = 1) => {
  box(px - 4 * s, -34 * s, 8 * s, 34 * s, "#6b4a2f");
  dot(px, -52 * s, 25 * s, "#2f7d4f");
  dot(px - 15 * s, -40 * s, 17 * s, "#27693f");
  dot(px + 16 * s, -41 * s, 18 * s, "#3a8f5c");
};

// ---------- one building per stop, drawn with its base at y = 0 ----------
const buildings = [
  () => { // depot
    box(-150, -120, 300, 120, "#d9dfe2", 4);
    shape([[-162, -118], [0, -162], [162, -118]], "#5d6a70");
    words("Depot", 0, -124, 19, "#fff");
    for (const px of [-128, -40, 48]) { box(px, -84, 78, 84, "#48555b", 3); for (let i = 0; i < 6; i++) box(px + 5, -76 + i * 13, 68, 3, "#6d7b82"); }
  },
  () => { // campus, with a clock that tells the visitor's time
    box(-170, -104, 340, 104, "#c96f4a", 3);
    windows(-154, -86, 4, 2, 32, 42, 20, 28, "#ffe9b0");
    windows(42, -86, 4, 2, 32, 42, 20, 28, "#ffe9b0");
    box(-34, -190, 68, 190, "#a9553a", 3);
    shape([[-42, -188], [0, -234], [42, -188]], "#3d4a57");
    dot(0, -156, 21, "#fff");
    const now = new Date();
    ctx.lineWidth = 3; ctx.strokeStyle = "#13211b"; ctx.lineCap = "round";
    for (const [turn, length] of [[(now.getHours() % 12 + now.getMinutes() / 60) / 12, 9], [now.getMinutes() / 60, 15]]) {
      ctx.beginPath(); ctx.moveTo(0, -156);
      ctx.lineTo(Math.sin(turn * Math.PI * 2) * length, -156 - Math.cos(turn * Math.PI * 2) * length); ctx.stroke();
    }
    box(-17, -52, 34, 52, "#3d4a57", 3);
    tree(-205); tree(208, 1.15);
  },
  () => { // three-floor office
    box(-105, -204, 210, 204, "#33536b", 4);
    ["#ffd400", "#7fe0b0", "#8fd0ff"].forEach((c, r) => windows(-90, -190 + r * 60, 5, 1, 37, 0, 28, 38, c));
    box(-20, -44, 40, 44, "#13211b", 3);
    ctx.strokeStyle = "#13211b"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(60, -204); ctx.lineTo(60, -232); ctx.stroke();
    for (let i = 1; i < 4; i++) { ctx.globalAlpha = (time * 1.6 + 4 - i) % 3 < 1.6 ? 1 : 0.25; ctx.beginPath(); ctx.arc(60, -232, i * 9, -2.4, -0.75); ctx.stroke(); }
    ctx.globalAlpha = 1;
    tree(-142, 0.9);
  },
  () => { // shop
    box(-140, -132, 280, 132, "#f6ead2", 4);
    box(-140, -132, 280, 34, "#0a4f94", 4);
    words("Shop", 0, -108, 21, "#fff");
    for (let i = 0; i < 8; i++) shape([[-140 + i * 35, -92], [-105 + i * 35, -92], [-109 + i * 35, -66], [-136 + i * 35, -66]], i % 2 ? "#fff" : "#d8443c");
    box(-122, -58, 88, 46, "#a8d9ee", 3); box(34, -58, 88, 46, "#a8d9ee", 3);
    box(-24, -60, 48, 60, "#13211b", 3);
    ["#d8443c", "#ffb400", "#3a8f5c"].forEach((c, i) => { dot(-104 + i * 25, -20, 9, c); dot(52 + i * 25, -20, 9, c); });
  },
  () => { // caravans by the sea
    for (const [px, c] of [[-105, "#ff8f6b"], [90, "#5bb8c9"]]) {
      box(px - 80, -92, 160, 74, "#fffdf6", 24);
      box(px - 80, -56, 160, 15, c);
      box(px - 58, -80, 44, 24, "#7cc3df", 5); box(px + 16, -78, 32, 60, c, 5);
      dot(px - 18, -12, 13, "#2b2f2e"); dot(px - 18, -12, 5, "#c9d0cd");
      box(px + 78, -22, 22, 5, "#48555b");
    }
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-190, -140); ctx.quadraticCurveTo(0, -104, 190, -140); ctx.stroke();
    for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9, px = -190 + 380 * t, py = -140 + 72 * t * (1 - t); shape([[px - 9, py], [px + 9, py], [px + Math.sin(time * 3 + i) * 3, py + 17]], ["#ffd400", "#d8443c", "#0a4f94"][i % 3]); }
  },
  () => { // health centre
    box(-155, -124, 310, 124, "#fff", 4);
    box(-155, -124, 310, 12, "#00805a", 4);
    windows(-138, -92, 3, 2, 36, 42, 26, 26, "#a8d9ee"); windows(40, -92, 3, 2, 36, 42, 26, 26, "#a8d9ee");
    box(-30, -164, 60, 60, "#00805a", 6); box(-6, -154, 12, 40, "#fff"); box(-20, -140, 40, 12, "#fff");
    box(-26, -62, 52, 62, "#4f97b3", 3); box(-1, -62, 2, 62, "#fff");
    tree(190);
  },
  () => { // the visitor's company: lights come on as you arrive
    box(-110, -236, 220, 236, "#1e3a4c", 4);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      const lit = delivered.has(6) && time - delivered.get(6) > (r * 5 + c) * 0.07;
      box(-94 + c * 40, -190 + r * 34, 28, 22, lit ? "#ffd400" : "#3f6076", 2);
    }
    box(-92, -262, 184, 40, "#ffd400", 5);
    words("Your company", 0, -235, 21, "#13211b");
    box(-24, -20, 48, 20, "#13211b");
    tree(-150, 1.1); tree(152, 0.95);
  },
];

function van() {
  const bounce = Math.min(Math.abs(speed) / 500, 1) * Math.sin(time * 26) * 1.6;
  ctx.fillStyle = "rgba(0,0,0,.22)";
  ctx.beginPath(); ctx.ellipse(0, 16, 84, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(0, bounce);
  ctx.fillStyle = "#ffd400";
  ctx.beginPath();
  ctx.moveTo(-78, 4); ctx.lineTo(-78, -70); ctx.quadraticCurveTo(-78, -80, -68, -80);
  ctx.lineTo(26, -80); ctx.quadraticCurveTo(38, -80, 45, -70); ctx.lineTo(59, -42);
  ctx.lineTo(77, -34); ctx.quadraticCurveTo(83, -31, 83, -22); ctx.lineTo(83, 4); ctx.fill();
  shape([[20, -68], [33, -68], [48, -40], [20, -40]], "#13384a");
  shape([[24, -64], [29, -64], [34, -44], [24, -44]], "#6fb4cf");
  box(-78, -12, 161, 7, "#13211b");
  words("WM", -32, -32, 27, "#005a3c");
  box(76, -28, 7, 11, "#fff", 2);
  box(-79, -30, 5, 14, "#d8443c", 2);
  if (speed < -20 && time % 0.7 < 0.35) { dot(-76, -36, 6, "#ff9d00"); dot(80, -34, 6, "#ff9d00"); } // hazards in reverse
  ctx.restore();
  for (const px of [-44, 48]) {
    dot(px, 3, 16, "#1f2422"); dot(px, 3, 8, "#d5dbd8");
    ctx.save(); ctx.translate(px, 3); ctx.rotate(wheel); box(-8, -1.5, 16, 3, "#69736f"); ctx.restore();
  }
}

function sheep(px, py, i) {
  const nod = Math.sin(time * 1.4 + i) > 0.3 ? 5 : 0;
  box(px - 7, py, 3, 9, "#2b2f2e"); box(px + 5, py, 3, 9, "#2b2f2e");
  dot(px - 6, py - 3, 8, "#fff"); dot(px + 5, py - 3, 8, "#fff"); dot(px, py - 7, 8, "#fff");
  dot(px + 14, py - 6 + nod, 5, "#2b2f2e");
}

function draw() {
  const day = Math.max(0, Math.min(1, x / (GAP * (stops.length - 1)))); // 0 morning, 1 sunset
  const ground = height - (small ? 150 : 172);  // where buildings stand
  const scale = small ? 0.78 : 1;
  const vanAt = width * (small ? 0.27 : 0.3);
  const camera = x - vanAt / scale;

  // sky and sun
  const sky = ctx.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0, mix([143, 211, 240], [255, 190, 130], day));
  sky.addColorStop(1, mix([236, 248, 240], [255, 232, 176], day));
  ctx.fillStyle = sky; ctx.fillRect(0, 0, width, height);
  dot(width * (0.62 + day * 0.2), ground - 270 + day * 150, small ? 34 : 48, mix([255, 236, 150], [255, 120, 80], day));

  // clouds drift by themselves
  for (let i = 0; i < 6; i++) {
    const span = width + 400;
    const px = ((((i * 340 + time * 9 - x * 0.05) % span) + span) % span) - 200;
    const py = ground - 330 + (i * 53) % 110;
    ctx.globalAlpha = 0.75;
    dot(px, py, 20, "#fff"); dot(px + 24, py - 9, 26, "#fff"); dot(px + 52, py, 19, "#fff"); box(px - 6, py, 64, 19, "#fff", 9);
    ctx.globalAlpha = 1;
  }

  // two rows of hills: the far one moves slower, which gives depth
  const hills = (shift, base, size, colour) => {
    ctx.fillStyle = colour; ctx.beginPath(); ctx.moveTo(0, height);
    for (let px = 0; px <= width + 12; px += 12) {
      const w = px + shift;
      ctx.lineTo(px, base - size * (0.55 + 0.3 * Math.sin(w * 0.0042) + 0.18 * Math.sin(w * 0.0097 + 2)));
    }
    ctx.lineTo(width + 12, height); ctx.fill();
  };
  hills(x * 0.15 + 300, ground, small ? 130 : 190, mix([130, 176, 172], [176, 128, 128], day));
  const seaAt = (4 * GAP + 200 - camera) * scale;
  if (seaAt > -900 && seaAt < width + 900) box(seaAt - 620, ground - 74, 1240, 80, "#5aa9c4", 30);
  hills(x * 0.4, ground + 28, small ? 70 : 92, mix([92, 156, 98], [122, 140, 82], day));

  // grass, pavement and road
  ctx.fillStyle = mix([86, 158, 84], [112, 142, 70], day); ctx.fillRect(0, ground - 14, width, height);
  for (let i = 0; i < 26; i++) {
    const px = (i * 290 + 480 - camera) * scale;
    if (px > -30 && px < width + 30 && i % 3) sheep(px, ground - 20 - (i * 7) % 9, i);
  }
  box(0, ground + 10, width, 12, "#cfd3cc");
  ctx.fillStyle = "#3a4340"; ctx.fillRect(0, ground + 20, width, height);
  for (let px = -((((camera * scale) % 90) + 90) % 90); px < width; px += 90) box(px, ground + 66, 48, 5, "#fff");

  // buildings and the parcels left outside them
  const beside = small ? 185 : 250;
  buildings.forEach((building, i) => {
    const px = (i * GAP + beside - camera) * scale;
    if (px < -320 || px > width + 320) return;
    ctx.save(); ctx.translate(px, ground + 11); ctx.scale(scale, scale);
    building();
    ctx.restore();
    if (delivered.has(i)) {
      const t = Math.min((time - delivered.get(i)) / 0.8, 1);
      const from = (i * GAP - camera) * scale, to = px - 62 * scale;
      const bx = from + (to - from) * t, by = ground + 8 - Math.sin(t * Math.PI) * 85 + (1 - t) * 10;
      box(bx - 13, by - 22, 26, 24, "#c58b4e", 2); box(bx - 3, by - 22, 6, 24, "#f0d9a8");
    }
  });

  ctx.save(); ctx.translate(vanAt, ground + 34); ctx.scale(scale, scale); van(); ctx.restore();
}

// ---------- movement ----------
function arrive() {
  if (!delivered.has(current)) delivered.set(current, calm.matches ? time - 9 : time);
  document.getElementById("tally").textContent = `${delivered.size} of ${stops.length} delivered`;
}

function frame(now) {
  if (!visible) { running = false; return; }
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now; time += dt;
  const left = current * GAP - x;
  const wanted = Math.max(-700, Math.min(700, left * 2));
  speed += (wanted - speed) * Math.min(1, dt * 3.5);
  x += speed * dt;
  wheel += (speed * dt) / 16;
  if (Math.abs(left) < 5 && Math.abs(speed) < 25) { x = current * GAP; speed = 0; arrive(); }
  draw();
  requestAnimationFrame(frame);
}

function start() {
  if (calm.matches) { x = current * GAP; arrive(); draw(); return; }
  if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
}

function goTo(i) {
  current = Math.max(0, Math.min(stops.length - 1, i));
  const stop = stops[current];
  document.getElementById("stop-title").textContent = stop.title;
  document.getElementById("stop-text").textContent = stop.text;
  const link = document.getElementById("stop-link");
  link.textContent = stop.label; link.href = stop.link;
  backButton.disabled = current === 0;
  nextButton.disabled = current === stops.length - 1;
  start();
}

function resize() {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  width = canvas.clientWidth; height = canvas.clientHeight; small = width < 700;
  canvas.width = width * ratio; canvas.height = height * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  draw();
}

nextButton.addEventListener("click", () => goTo(current + 1));
backButton.addEventListener("click", () => goTo(current - 1));
addEventListener("keydown", (e) => {
  if (!visible || e.target.closest("input, select, textarea")) return;
  if (e.key === "ArrowRight") goTo(current + 1);
  if (e.key === "ArrowLeft") goTo(current - 1);
});
new ResizeObserver(resize).observe(canvas);
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) start(); }).observe(canvas);
goTo(0);
}
