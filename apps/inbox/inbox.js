"use strict";
const $ = (s) => document.querySelector(s);
const I = window.HHInbox;

function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === "class") e.className = v;
    else if (k === "text") e.textContent = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const c of kids) if (c != null) e.append(c);
  return e;
}

// "Just now", "5 min ago", "Yesterday 14:05", "3 Dec 09:12"
function when(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return "";
  const mins = Math.round((Date.now() - d) / 60000);
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (mins < 1) return "Just now";
  if (mins < 60) return mins + " min ago";
  const today = new Date(); today.setHours(0, 0, 0, 0);
  if (d >= today) return "Today " + time;
  if (d >= today - 86400000) return "Yesterday " + time;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) + " " + time;
}

let toastTimer = null;
// A short message at the bottom. Pass `undo` to show an Undo button.
function toast(msg, undo) {
  const t = $("#toast");
  const btn = $("#toastUndo");
  $("#toastText").textContent = msg;
  btn.hidden = !undo;
  btn.onclick = undo ? () => { undo(); render(); toast("Undone"); } : null;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, undo ? 6000 : 2600);
}
const S = window.HHSorter;
const titleOf = (it) => it.title || (S ? S.title(it.text) : it.text);

// One-tap sorting: move an idea out of the Inbox and into To-do or Projects.
function toTodo(it) {
  if (!window.HHTodo) return toast("The to-do list couldn't load.");
  const r = window.HHTodo.add(it.text, { type: "inbox", key: "inbox-" + it.id, label: "Inbox" });
  if (!r.added && r.reason !== "duplicate") return;
  I.remove(it.id); render();
  toast("Moved to To-do", r.added ? () => { window.HHTodo.remove(r.item.id); I.add(it.text, it.where, it.title); } : null);
}
function toProject(it) {
  if (!window.HHProjects) return toast("Projects couldn't load.");
  // The short title becomes the name; the full text is kept as notes if there's more.
  const name = titleOf(it);
  const notes = it.text.trim() === name ? "" : it.text;
  const r = window.HHProjects.add(name, notes, { type: "inbox", key: "inbox-" + it.id, label: "Inbox" });
  if (!r.added && r.reason !== "duplicate") return;
  I.remove(it.id); render();
  toast("Moved to Projects (in the Vault)", r.added ? () => { window.HHProjects.remove(r.item.id); I.add(it.text, it.where, it.title); } : null);
}

function render() {
  const items = I.list();
  const ul = $("#items");
  ul.replaceChildren();
  if (!items.length) {
    ul.append(h("li", { class: "empty", text: "Inbox is empty. Tap Add idea on any screen and it lands here." }));
    return;
  }
  for (const it of items) {
    const meta = when(it.createdAt) + (it.where ? " · from " + it.where : "");
    const short = it.text.slice(0, 60);
    const title = titleOf(it);
    const todoish = S && S.looksLikeTodo(it.text);
    ul.append(h("li", { class: "item hh-card" },
      h("div", { class: "body" },
        title !== it.text ? h("strong", { class: "title", text: title }) : null,
        h("span", { class: "text", text: it.text }),
        h("span", { class: "meta", text: meta + (todoish ? " · Looks like a to-do" : "") }),
        h("div", { class: "sort" },
          h("button", { class: "sort-btn" + (todoish ? " suggested" : ""), type: "button", "aria-label": "Move to To-do: " + short, onclick: () => toTodo(it), text: "→ To-do" }),
          h("button", { class: "sort-btn", type: "button", "aria-label": "Move to Projects: " + short, onclick: () => toProject(it), text: "→ Project" }))),
      h("button", { class: "icon-btn", type: "button", title: "Delete", "aria-label": "Delete idea: " + short,
        onclick: () => { if (confirm("Delete this idea?")) { I.remove(it.id); render(); } }, text: "✕" })));
  }
}

$("#addForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = $("#newText");
  // Splits a ramble and files "to-do…" / "project…" (rules in sorter.js).
  const r = window.HHCapture ? window.HHCapture.save(input.value, "Inbox") : null;
  if (r && r.saved.length) { input.value = ""; render(); toast(r.summary, () => r.undo()); }
  else if (!r && I.add(input.value, "Inbox")) { input.value = ""; render(); }
  input.focus();
});

I.onChange(render);
render();
// Keep the "5 min ago" labels fresh.
setInterval(render, 60000);
