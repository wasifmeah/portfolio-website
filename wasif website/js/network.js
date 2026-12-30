{
// Sends a message through a simplified version of the network.
const devices = {
  guest: { name: "Guest laptop", y: 60 },
  staff: { name: "Staff PC", y: 170 },
  admin: { name: "Admin PC", y: 280 },
  internet: { name: "Internet" },
};
const core = [400, 170];
const net = document.getElementById("net");
const from = document.getElementById("from"), to = document.getElementById("to");
const send = document.getElementById("send"), note = document.getElementById("netnote");

// The rule: guests and the staff side of the building can never talk to each other.
function allowed(a, b) {
  const inside = ["staff", "admin"];
  return !((a === "guest" && inside.includes(b)) || (b === "guest" && inside.includes(a)));
}

const make = (tag, attributes, text) => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attributes)) el.setAttribute(k, v);
  if (text) el.textContent = text;
  net.append(el);
  return el;
};

// Points a message passes through between a device and the core switch.
const path = (id) => (id === "internet" ? [[545, 170]] : [[75, devices[id].y], [235, devices[id].y]]);

for (const id of ["guest", "staff", "admin"]) {
  const y = devices[id].y;
  make("line", { x1: 75, y1: y, x2: 235, y2: y });
  make("line", { x1: 235, y1: y, x2: core[0], y2: core[1] });
}
make("line", { x1: core[0], y1: 170, x2: 545, y2: 170 });
for (const id of ["guest", "staff", "admin"]) {
  const y = devices[id].y;
  make("rect", { class: "box", x: 10, y: y - 27, width: 130, height: 54, rx: 6 });
  make("text", { x: 75, y: y + 7 }, devices[id].name);
  make("rect", { class: "box sw", x: 190, y: y - 22, width: 90, height: 44, rx: 6 });
  make("text", { class: "white", x: 235, y: y + 7 }, "Switch");
}
make("circle", { class: "box sw", cx: core[0], cy: core[1], r: 45 });
make("text", { class: "white", x: core[0], y: 177 }, "Core");
make("rect", { class: "box", x: 494, y: 142, width: 100, height: 56, rx: 28 });
make("text", { x: 544, y: 177 }, "Internet");
const packet = make("circle", { id: "packet", r: 13, cx: -50, cy: -50 });

for (const [id, d] of Object.entries(devices)) {
  if (id !== "internet") from.add(new Option(d.name, id));
  to.add(new Option(d.name, id));
}
from.value = "guest"; to.value = "admin";

function explain(a, b) {
  if (allowed(a, b)) {
    return b === "internet"
      ? `Delivered. The ${devices[a].name} can get online.`
      : `Delivered. Staff and admin are on separate VLANs, but the core switch may pass messages between them.`;
  }
  return "Blocked at the core switch. Guests are on their own VLAN, so they can’t reach the staff side, or be reached from it.";
}

send.addEventListener("click", async () => {
  const a = from.value, b = to.value;
  if (a === b) { note.textContent = "Pick two different devices."; return; }
  const ok = allowed(a, b);
  const route = [...path(a), core, ...(ok ? path(b).reverse() : [])];
  packet.classList.remove("stop");
  send.disabled = true;
  note.textContent = "Sending…";
  const step = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 450;
  for (let i = 1; i < route.length; i++) await move(route[i - 1], route[i], step);
  packet.classList.toggle("stop", !ok);
  note.textContent = explain(a, b);
  send.disabled = false;
});

function move([x1, y1], [x2, y2], ms) {
  return new Promise((done) => {
    const began = performance.now();
    const tick = () => {
      const t = ms ? Math.min((performance.now() - began) / ms, 1) : 1;
      packet.setAttribute("cx", x1 + (x2 - x1) * t);
      packet.setAttribute("cy", y1 + (y2 - y1) * t);
      t < 1 ? requestAnimationFrame(tick) : done();
    };
    tick();
  });
}
}
