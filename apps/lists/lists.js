"use strict";
/*
  Lists: searchable, filterable views of ideas.json and toolkit.json.
  To change what's in a list, edit those JSON files. To add a filter,
  add the field name to "filters" below.
*/
const LISTS = {
  ideas: {
    file: "ideas.json",
    filters: [["tier", "Size"], ["status", "Status"], ["area", "Area"], ["cost", "Cost"], ["time", "Time"]],
    searchKeys: ["idea", "what", "area", "tier", "status"],
    sort: (a, b) => (a.n || 0) - (b.n || 0),
    render: (it) => card(
      [h("span", { class: "num", text: "#" + it.n + " " }), it.idea],
      null,
      [it.tier, it.status, it.area, it.cost, it.time],
      h("p", { text: it.what || "" }),
      todoBtn("Start: " + it.idea, { type: "idea", key: "idea-" + it.n, label: "Idea #" + it.n })
    )
  },
  toolkit: {
    file: "toolkit.json",
    filters: [["category", "Category"], ["priority", "Priority"], ["cost", "Cost"], ["setup", "Setup"]],
    searchKeys: ["tool", "category", "usedFor", "what", "why", "watch"],
    sort: null,
    render: (it) => card(
      [it.tool],
      it.link,
      [it.priority, it.category, it.cost],
      h("p", { text: it.what || "" }),
      h("details", {},
        h("summary", { text: "More" }),
        h("dl", {},
          h("dt", { text: "Used for" }), h("dd", { text: it.usedFor || "" }),
          h("dt", { text: "Price" }), h("dd", { text: it.price || "" }),
          h("dt", { text: "Setup" }), h("dd", { text: it.setup || "" }),
          h("dt", { text: "Why I'd use it" }), h("dd", { text: it.why || "" }),
          h("dt", { text: "Watch out for" }), h("dd", { text: it.watch || "" }))),
      todoBtn("Try " + it.tool, { type: "tool", key: "tool-" + it.tool, label: "Toolkit: " + it.tool, link: it.link })
    )
  }
};

const $ = (s) => document.querySelector(s);
const state = { list: localStorage.getItem("hh.lists.tab") === "toolkit" ? "toolkit" : "ideas", q: "", f: {} };
const data = {};

function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === "class") e.className = v;
    else if (k === "text") e.textContent = v;
    else e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null) e.append(c);
  return e;
}
const safeUrl = (u) => (typeof u === "string" && /^https:\/\//i.test(u) ? u : "");

function card(titleParts, link, pills, ...body) {
  const url = safeUrl(link);
  const title = url ? h("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, ...titleParts, " ↗") : titleParts;
  return h("article", { class: "item hh-card" },
    h("h2", {}, title),
    h("div", { class: "pills" }, pills.filter(Boolean).map((p) => h("span", { class: "hh-pill", "data-v": p, text: p }))),
    ...body);
}

// "+ To-do" button: sends this idea or tool to the To-do app.
function todoBtn(text, from) {
  const b = h("button", { class: "todo-btn", type: "button", "aria-label": "Add to to-do: " + text, text: "+ To-do" });
  b.addEventListener("click", () => {
    if (!window.HHTodo) return toast("The to-do list couldn't load.");
    const r = window.HHTodo.add(text, from);
    if (r.added) { toast("Added to your to-do list: " + text); b.textContent = "✓ On to-do"; }
    else if (r.reason === "duplicate") { toast("Already on your to-do list."); b.textContent = "✓ On to-do"; }
  });
  return b;
}
let toastTimer = null;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
}

async function load(name) {
  if (data[name]) return data[name];
  try {
    const r = await fetch(LISTS[name].file, { cache: "no-cache" });
    const j = await r.json();
    data[name] = Array.isArray(j.items) ? j.items : [];
  } catch (e) { data[name] = []; }
  return data[name];
}

function buildFilters(items) {
  const cfg = LISTS[state.list];
  const box = $("#filters");
  box.replaceChildren();
  for (const [key, label] of cfg.filters) {
    const values = [...new Set(items.map((i) => i[key]).filter(Boolean))].sort();
    const sel = h("select", { "data-key": key },
      h("option", { value: "", text: "All" }),
      values.map((v) => h("option", { value: v, text: v })));
    sel.value = state.f[key] || "";
    sel.addEventListener("change", () => { state.f[key] = sel.value; draw(); });
    box.append(h("label", {}, label, sel));
  }
  const clear = h("button", { class: "hh-btn ghost clear", type: "button", text: "Clear" });
  clear.addEventListener("click", () => { state.f = {}; state.q = ""; $("#q").value = ""; buildFilters(items); draw(); });
  box.append(clear);
}

function draw() {
  const cfg = LISTS[state.list];
  const items = data[state.list] || [];
  const q = state.q.trim().toLowerCase();
  let shown = items.filter((it) => {
    for (const [k, v] of Object.entries(state.f)) if (v && it[k] !== v) return false;
    if (!q) return true;
    return cfg.searchKeys.some((k) => String(it[k] || "").toLowerCase().includes(q));
  });
  if (cfg.sort) shown = shown.slice().sort(cfg.sort);
  const main = $("#list");
  main.replaceChildren();
  if (!shown.length) main.append(h("div", { class: "empty", text: "Nothing matches. Try clearing the filters." }));
  else main.append(...shown.map(cfg.render));
  $("#count").textContent = shown.length + " of " + items.length;
}

async function show(name) {
  state.list = name; state.f = {};
  localStorage.setItem("hh.lists.tab", name);
  document.querySelectorAll(".tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.list === name)));
  const items = await load(name);
  buildFilters(items);
  draw();
}

document.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => show(b.dataset.list)));
$("#q").addEventListener("input", (e) => { state.q = e.target.value; draw(); });
show(state.list);
