{
// Three ways to order the same queue, and what each one costs.
const MINUTES = 10; // time spent with each person
const people = [
  { name: "A", waited: 95, urgency: 1 }, { name: "B", waited: 80, urgency: 2 },
  { name: "C", waited: 70, urgency: 1 }, { name: "D", waited: 50, urgency: 4 },
  { name: "E", waited: 35, urgency: 2 }, { name: "F", waited: 20, urgency: 3 },
  { name: "G", waited: 10, urgency: 5 }, { name: "H", waited: 5, urgency: 3 },
];
const rules = {
  "First come, first served": (p) => p.waited,
  "Most urgent first": (p) => p.urgency * 1000 + p.waited,
  "Balance both": (p) => p.urgency * 30 + p.waited, // each urgency level is worth 30 minutes of waiting
};
const list = document.getElementById("people");
const calm = matchMedia("(prefers-reduced-motion: reduce)");

const items = new Map(people.map((p) => {
  const li = document.createElement("li");
  const name = document.createElement("b"); name.textContent = `Person ${p.name}`;
  const bars = document.createElement("span");
  bars.className = "bars"; bars.setAttribute("role", "img"); bars.setAttribute("aria-label", `Urgency ${p.urgency} of 5`);
  for (let i = 0; i < 5; i++) { const bar = document.createElement("i"); if (i < p.urgency) bar.className = "f"; bars.append(bar); }
  const wait = document.createElement("span");
  li.append(name, bars, wait);
  li.classList.toggle("most", p.urgency === 5);
  return [p, { li, wait }];
}));

const buttons = Object.keys(rules).map((rule) => {
  const b = document.createElement("button");
  b.type = "button"; b.textContent = rule;
  b.addEventListener("click", () => show(rule));
  return b;
});
document.getElementById("rules").append(...buttons);

function show(rule) {
  const order = [...people].sort((a, b) => rules[rule](b) - rules[rule](a));
  const before = new Map(people.map((p) => [p, items.get(p).li.offsetTop]));
  let longest = 0, urgent = 0;
  order.forEach((p, i) => {
    const seenIn = i * MINUTES, total = p.waited + seenIn;
    longest = Math.max(longest, total);
    if (p.urgency === 5) urgent = seenIn;
    items.get(p).wait.textContent = `${total} min in total`;
    list.append(items.get(p).li);
  });
  // Slide each person from where they were to where they are now.
  if (!calm.matches) for (const p of people) {
    const li = items.get(p).li, moved = before.get(p) - li.offsetTop;
    if (moved) li.animate([{ transform: `translateY(${moved}px)` }, { transform: "none" }], { duration: 500, easing: "ease-in-out" });
  }
  buttons.forEach((b) => b.setAttribute("aria-pressed", b.textContent === rule));
  document.getElementById("queuenote").textContent =
    `The most urgent person ${urgent ? `waits another ${urgent} minutes` : "is seen now"}. The longest total wait is ${longest} minutes.`;
}
show("First come, first served");
}
