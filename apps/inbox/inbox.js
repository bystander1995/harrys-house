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
    ul.append(h("li", { class: "item hh-card" },
      h("div", { class: "body" }, h("span", { class: "text", text: it.text }), h("span", { class: "meta", text: meta })),
      h("button", { class: "icon-btn", type: "button", title: "Delete", "aria-label": "Delete idea: " + it.text.slice(0, 60),
        onclick: () => { if (confirm("Delete this idea?")) { I.remove(it.id); render(); } }, text: "✕" })));
  }
}

$("#addForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = $("#newText");
  if (I.add(input.value, "Inbox")) { input.value = ""; render(); }
  input.focus();
});

I.onChange(render);
render();
// Keep the "5 min ago" labels fresh.
setInterval(render, 60000);
