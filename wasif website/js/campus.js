{
// Finds the shortest walk across a made-up campus with breadth-first search.
// Map key: "." path, "#" grass, S you, L library, C cafe, G gym
const plan = [
  "...........",
  ".##.L##.##.",
  ".##.###.##.",
  "...........",
  ".##.##.###.",
  ".##.##.##G.",
  "...........",
  ".C#.###.##.",
  ".....S.....",
];
const names = { L: "Library", C: "Café", G: "Gym" };
const cols = plan[0].length;
const cells = plan.join("").split("");
const start = cells.indexOf("S");
const closed = new Set();
let goal = "L";

const grid = document.getElementById("campusgrid");
const note = document.getElementById("campusnote");

function neighbours(i) {
  const list = [];
  if (i % cols > 0) list.push(i - 1);
  if (i % cols < cols - 1) list.push(i + 1);
  if (i >= cols) list.push(i - cols);
  if (i < cells.length - cols) list.push(i + cols);
  return list;
}

// Search outwards one step at a time, so the first time we reach the goal is the shortest way.
function findRoute() {
  const end = cells.indexOf(goal);
  const cameFrom = new Map([[start, null]]);
  const waiting = [start];
  while (waiting.length) {
    const here = waiting.shift();
    if (here === end) break;
    for (const next of neighbours(here)) {
      const open = cells[next] === "." && !closed.has(next);
      if (cameFrom.has(next) || !(open || next === end)) continue;
      cameFrom.set(next, here);
      waiting.push(next);
    }
  }
  if (!cameFrom.has(end)) return null;
  const route = [];
  for (let i = end; i !== null; i = cameFrom.get(i)) route.unshift(i);
  return route;
}

const squares = cells.map((cell, i) => {
  const el = document.createElement(cell === "." ? "button" : "div");
  if (cell === ".") {
    el.type = "button";
    el.addEventListener("click", () => { closed.has(i) ? closed.delete(i) : closed.add(i); show(); });
  } else if (cell === "S") { el.className = "you"; el.textContent = "You"; }
  else if (names[cell]) { el.className = "place"; el.textContent = cell; }
  return el;
});
grid.append(...squares);

const buttons = Object.entries(names).map(([key, name]) => {
  const b = document.createElement("button");
  b.type = "button"; b.textContent = `${name} (${key})`;
  b.addEventListener("click", () => { goal = key; show(); });
  b.dataset.key = key;
  return b;
});
const reopen = document.createElement("button");
reopen.type = "button"; reopen.textContent = "Reopen all";
reopen.addEventListener("click", () => { closed.clear(); show(); });
document.getElementById("places").append(...buttons, reopen);

function show() {
  const route = findRoute();
  squares.forEach((el, i) => {
    el.classList.toggle("goal", cells[i] === goal);
    if (cells[i] !== ".") return;
    const on = Boolean(route?.includes(i)), shut = closed.has(i);
    el.classList.toggle("on", on);
    el.classList.toggle("shut", shut);
    el.textContent = shut ? "×" : "";
    el.setAttribute("aria-label", `Path, row ${Math.floor(i / cols) + 1}, column ${(i % cols) + 1}: ${shut ? "closed" : on ? "on your route" : "open"}`);
  });
  buttons.forEach((b) => b.setAttribute("aria-pressed", b.dataset.key === goal));
  reopen.disabled = !closed.size;
  note.textContent = route
    ? `${names[goal]}: ${route.length - 1} squares away${closed.size ? ", avoiding the closed paths." : "."}`
    : `There’s no way to the ${names[goal]} now. Reopen a path.`;
}
show();
}
