{
// A small web version of TaskEase. Both phones read the same list,
// so a change on one always shows on the other.
const states = ["To do", "Doing", "Done"];
let tasks = [{ id: 1, title: "Check the deliveries", state: "Doing" }];
const input = document.getElementById("tasktitle");
const managerList = document.getElementById("managerlist");
const staffList = document.getElementById("stafflist");
const node = (tag, text) => { const el = document.createElement(tag); if (text) el.textContent = text; return el; };

// Build one list item per task the first time we see it, then only update it.
const rows = new Map();
function show() {
  for (const task of tasks) {
    if (!rows.has(task.id)) {
      const manager = node("li"), status = node("span");
      manager.append(node("b", task.title), status);
      const staff = node("li"), group = node("div");
      group.className = "status";
      staff.append(node("b", task.title), group);
      const buttons = states.map((state) => {
        const b = node("button", state);
        b.type = "button";
        b.setAttribute("aria-label", `Mark ${task.title} as ${state}`);
        b.addEventListener("click", () => { task.state = state; show(); });
        group.append(b);
        return b;
      });
      managerList.prepend(manager); staffList.prepend(staff);
      rows.set(task.id, { manager, staff, status, buttons });
    }
    const row = rows.get(task.id);
    row.status.textContent = `Employee says: ${task.state}`;
    row.buttons.forEach((b, i) => b.setAttribute("aria-pressed", states[i] === task.state));
  }
  for (const [id, row] of rows) {
    if (!tasks.some((t) => t.id === id)) { row.manager.remove(); row.staff.remove(); rows.delete(id); }
  }
}

document.getElementById("addtask").addEventListener("submit", (e) => {
  e.preventDefault();
  const title = input.value.trim();
  if (!title) { input.focus(); return; }
  tasks = [...tasks, { id: Date.now(), title, state: "To do" }].slice(-3); // keep the newest three
  input.value = "";
  show();
});
document.getElementById("bigtext").addEventListener("change", (e) => {
  e.target.closest(".phone").classList.toggle("big", e.target.checked);
});
show();
}
