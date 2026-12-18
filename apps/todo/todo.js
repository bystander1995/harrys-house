"use strict";
const $ = (s) => document.querySelector(s);
const T = window.HHTodo;
let show = "open";
let editing = null;

function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === "class") e.className = v;
    else if (k === "text") e.textContent = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat()) if (c != null) e.append(c);
  return e;
}

function fromLine(t) {
  if (!t.from || !t.from.label) return null;
  const label = "From " + t.from.label;
  return h("span", { class: "from" },
    t.from.link ? h("a", { href: t.from.link, target: "_blank", rel: "noopener noreferrer", text: label + " ↗" }) : label);
}

function row(t, prev, next) {
  const li = h("li", { class: "task hh-card" + (t.done ? " done" : "") });
  const box = h("input", { type: "checkbox", "aria-label": "Done: " + t.text, checked: t.done,
    onchange: () => { T.update(t.id, { done: box.checked }); render(); } });

  let body;
  if (editing === t.id) {
    const input = h("input", { class: "hh-input edit-input", type: "text", maxlength: "300", value: t.text, "aria-label": "Edit task" });
    const save = () => { T.update(t.id, { text: input.value }); editing = null; render(); };
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") save();
      if (e.key === "Escape") { editing = null; render(); }
    });
    input.addEventListener("blur", save);
    body = h("div", { class: "body" }, input);
    setTimeout(() => input.focus(), 0);
  } else {
    body = h("div", { class: "body" }, h("span", { class: "text", text: t.text }), fromLine(t));
  }

  const tools = h("div", { class: "tools" },
    h("button", { class: "icon-btn move", type: "button", title: "Move up", "aria-label": "Move up", disabled: !prev,
      onclick: () => { T.swap(t.id, prev.id); render(); }, text: "↑" }),
    h("button", { class: "icon-btn move", type: "button", title: "Move down", "aria-label": "Move down", disabled: !next,
      onclick: () => { T.swap(t.id, next.id); render(); }, text: "↓" }),
    h("button", { class: "icon-btn", type: "button", title: "Edit", "aria-label": "Edit task",
      onclick: () => { editing = t.id; render(); }, text: "✎" }),
    h("button", { class: "icon-btn", type: "button", title: "Delete", "aria-label": "Delete task",
      onclick: () => { T.remove(t.id); render(); }, text: "✕" }));

  li.append(box, body, tools);
  return li;
}

function render() {
  const all = T.list();
  const open = all.filter((t) => !t.done);
  const done = all.filter((t) => t.done);
  $("#nOpen").textContent = open.length ? "(" + open.length + ")" : "";
  $("#nDone").textContent = done.length ? "(" + done.length + ")" : "";
  document.querySelectorAll(".seg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.show === show)));

  const items = show === "open" ? open : show === "done" ? done : all;
  const ul = $("#tasks");
  ul.replaceChildren();
  if (!items.length) {
    ul.append(h("li", { class: "empty", text: show === "done" ? "Nothing done yet." : "All clear. Add a task above, or send ideas, tools and upgrades here from the Vault." }));
    return;
  }
  items.forEach((t, i) => ul.append(row(t, items[i - 1], items[i + 1])));
}

$("#addForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = $("#newText");
  const r = T.add(input.value, null);
  if (r.added) { input.value = ""; show = show === "done" ? "open" : show; render(); }
  input.focus();
});
document.querySelectorAll(".seg button").forEach((b) => b.addEventListener("click", () => { show = b.dataset.show; render(); }));

function setStatus(msg) { $("#status").textContent = msg; }
$("#backupBtn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ app: "harrys-house-todo", savedAt: new Date().toISOString(), items: T.list() }, null, 2)], { type: "application/json" });
  const a = h("a", { href: URL.createObjectURL(blob), download: "harrys-house-todo-" + new Date().toISOString().slice(0, 10) + ".json" });
  document.body.append(a); a.click(); a.remove();
  setStatus("Backup downloaded.");
});
$("#restoreFile").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const j = JSON.parse(await file.text());
    T.replaceAll(Array.isArray(j) ? j : j.items);
    setStatus("Restored " + T.list().length + " tasks.");
    render();
  } catch (err) { setStatus("That file isn't a to-do backup."); }
  e.target.value = "";
});
$("#clearDoneBtn").addEventListener("click", () => { T.clearDone(); render(); setStatus("Done tasks cleared."); });

T.onChange(render);
render();
T.seed("starter.json").then(render);
