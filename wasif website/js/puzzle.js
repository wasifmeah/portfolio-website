{
// Delivery round puzzle.
// Positions use the same units as the map's viewBox: 100 x 70, where 10 units = 1 km.

const STOP_COUNT = 8;
const mapStops = document.getElementById("stops");
const result = document.getElementById("result");
const undoButton = document.getElementById("undo");
const solveButton = document.getElementById("solve");

let points = [];     // points[0] is the depot, the rest are stops
let route = [];      // stop numbers in the order the visitor picked them
let answer = null;   // shortest round: { order, length }
let solved = false;  // true once the shortest round has been shown

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 10;

// Total length of a round: depot, each stop in order, then back to the depot.
function roundLength(order) {
  const full = [0, ...order, 0];
  let total = 0;
  for (let i = 1; i < full.length; i++) {
    total += distance(points[full[i - 1]], points[full[i]]);
  }
  return total;
}

// Held-Karp algorithm (dynamic programming).
// A "set" of visited stops is a number whose bits say which stops are in it:
// bit 0 is stop 1, bit 1 is stop 2, and so on.
// cost[set][last] = shortest way to leave the depot, visit the set, and end at `last`.
function shortestRound() {
  const n = points.length - 1;
  const all = (1 << n) - 1;
  const cost = Array.from({ length: all + 1 }, () => Array(n).fill(Infinity));
  const previous = Array.from({ length: all + 1 }, () => Array(n).fill(-1));

  for (let i = 0; i < n; i++) cost[1 << i][i] = distance(points[0], points[i + 1]);

  for (let set = 1; set <= all; set++) {
    for (let last = 0; last < n; last++) {
      if (cost[set][last] === Infinity) continue;
      for (let next = 0; next < n; next++) {
        if (set & (1 << next)) continue; // already visited
        const bigger = set | (1 << next);
        const candidate = cost[set][last] + distance(points[last + 1], points[next + 1]);
        if (candidate < cost[bigger][next]) {
          cost[bigger][next] = candidate;
          previous[bigger][next] = last;
        }
      }
    }
  }

  // Add the trip home, then keep the best final stop.
  let end = 0;
  const total = (last) => cost[all][last] + distance(points[last + 1], points[0]);
  for (let i = 1; i < n; i++) if (total(i) < total(end)) end = i;
  const length = total(end);

  // Walk backwards through `previous` to recover the order.
  const order = [];
  let set = all;
  while (end !== -1) {
    order.unshift(end + 1);
    const before = previous[set][end];
    set ^= 1 << end;
    end = before;
  }
  return { order, length };
}

// Random stops, kept apart so none overlap on a phone.
function newRound() {
  points = [{ x: 50, y: 35 }];
  let attempts = 0;
  while (points.length <= STOP_COUNT) {
    const p = { x: 8 + Math.random() * 84, y: 9 + Math.random() * 52 };
    if (points.every((q) => distance(p, q) > 1.7)) points.push(p);
    if (++attempts > 2000) { points = [points[0]]; attempts = 0; } // boxed in: start again
  }
  route = [];
  solved = false;
  answer = shortestRound();
  buildStops();
  draw();
  result.textContent = "Each square is 1 km. Distances are straight lines.";
}

function buildStops() {
  mapStops.replaceChildren(...points.map((p, i) => {
    const el = document.createElement(i ? "button" : "div");
    el.style.left = p.x + "%";
    el.style.top = (p.y / 70) * 100 + "%";
    el.append(document.createElement("span"));
    if (i) {
      el.type = "button";
      el.addEventListener("click", () => pick(i));
    } else {
      el.className = "depot";
      el.firstChild.textContent = "Depot";
    }
    return el;
  }));
}

function draw() {
  const line = (order) => order.map((i) => `${points[i].x},${points[i].y}`).join(" ");
  const finished = route.length === STOP_COUNT;
  document.getElementById("yours").setAttribute("points", route.length ? line([0, ...route, ...(finished ? [0] : [])]) : "");
  document.getElementById("best").setAttribute("points", solved ? line([0, ...answer.order, 0]) : "");

  [...mapStops.children].forEach((el, i) => {
    if (!i) return;
    const place = route.indexOf(i) + 1;
    el.classList.toggle("done", place > 0);
    el.firstChild.textContent = place || "";
    el.setAttribute("aria-label", place ? `Stop ${i}, visited number ${place}` : `Stop ${i}, not visited`);
  });
  undoButton.disabled = !route.length || solved;
  solveButton.disabled = solved;
}

function pick(i) {
  if (solved || route.includes(i)) return;
  route.push(i);
  if (route.length === STOP_COUNT) return finish();
  draw();
  const left = STOP_COUNT - route.length;
  result.textContent = `${left} ${left === 1 ? "stop" : "stops"} to go.`;
}

function finish() {
  solved = true;
  draw();
  // Round to 0.1 km first, so the three numbers on screen always add up.
  const round = (km) => Math.round(km * 10) / 10;
  const yours = round(roundLength(route));
  const shortest = round(answer.length);
  const extra = yours - shortest;
  result.textContent = extra < 0.05
    ? `${yours.toFixed(1)} km. That’s the shortest round possible.`
    : `Your round is ${yours.toFixed(1)} km. The shortest, in yellow, is ${shortest.toFixed(1)} km, saving ${extra.toFixed(1)} km.`;
}

undoButton.addEventListener("click", () => {
  route.pop();
  draw();
  result.textContent = "Last stop removed.";
});
solveButton.addEventListener("click", () => {
  solved = true;
  draw();
  result.textContent = `The shortest round, in yellow, is ${answer.length.toFixed(1)} km.`;
});
document.getElementById("again").addEventListener("click", newRound);

newRound();
}
