"use strict";
/*
  Vault: my projects (saved on this device, see projects-store.js), plus
  searchable, filterable views of ideas.json, toolkit.json and upgrades.json.
  To change what's in a list, edit those JSON files. To add a filter,
  add the field name to "filters" below.
*/
const P = window.HHProjects;
const PINS = window.HHPins;
const GH_USER = "bystander1995";
// Repos never shown in the Apps tab: the hub itself, and the padel app (CLAUDE.md asks for it to be left out).
const HIDDEN_REPOS = (name) => name === "harrys-house" || /padel/i.test(name);
let editing = null;   // id of the project being edited

const LISTS = {
  projects: {
    source: () => (P ? P.list() : []),
    filters: [["status", "Status"]],
    searchKeys: ["name", "notes", "status"],
    sort: null,
    intro: projectsIntro,
    introAlways: true,
    empty: "No projects yet. Create one above, or tap “→ Project” on a project idea or an Inbox idea.",
    pinKey: (p) => "project:" + p.id,
    render: (p) => projectCard(p)
  },
  apps: {
    source: loadGithubApps,
    filters: [["where", "Where"]],
    searchKeys: ["name", "description", "where"],
    sort: null,
    intro: appsIntro,
    introAlways: true,
    empty: "No apps found yet.",
    pinKey: (a) => (a.hubId ? "app:" + a.hubId : "gh:" + a.name),
    render: (a) => appCard(a)
  },
  ideas: {
    file: "ideas.json",
    filters: [["tier", "Size"], ["status", "Status"], ["area", "Area"], ["cost", "Cost"], ["time", "Time"]],
    searchKeys: ["idea", "what", "area", "tier", "status"],
    sort: (a, b) => (a.n || 0) - (b.n || 0),
    pinKey: (it) => "idea:" + it.n,
    render: (it) => card(
      [h("span", { class: "num", text: "#" + it.n + " " }), it.idea],
      null,
      [it.tier, it.status, it.area, it.cost, it.time],
      h("p", { text: it.what || "" }),
      h("div", { class: "actions" },
        projectBtn(it.idea, it.what, { type: "idea", key: "idea-" + it.n, label: "Idea #" + it.n }),
        todoBtn("Start: " + it.idea, { type: "idea", key: "idea-" + it.n, label: "Idea #" + it.n }),
        pinBtn({ key: "idea:" + it.n, label: it.idea, kind: "Project idea", vault: { tab: "ideas", q: it.idea } }))
    )
  },
  toolkit: {
    file: "toolkit.json",
    filters: [["category", "Category"], ["priority", "Priority"], ["cost", "Cost"], ["setup", "Setup"]],
    searchKeys: ["tool", "category", "usedFor", "what", "why", "watch"],
    sort: null,
    pinKey: (it) => "tool:" + it.tool,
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
      h("div", { class: "actions" },
        todoBtn("Try " + it.tool, { type: "tool", key: "tool-" + it.tool, label: "Toolkit: " + it.tool, link: it.link }),
        pinBtn({ key: "tool:" + it.tool, label: it.tool, kind: "Tool", vault: { tab: "toolkit", q: it.tool } }))
    )
  },
  upgrades: {
    file: "upgrades.json",
    filters: [["sprint", "Sprint"], ["status", "Status"], ["section", "Group"], ["size", "Size"], ["needs", "Needs"]],
    searchKeys: ["title", "what", "section", "note", "status"],
    sort: null,
    intro: upgradesIntro,
    render: (it) => card(
      it.n ? [h("span", { class: "num", text: "#" + it.n + " " }), it.title] : [it.title],
      null,
      [it.sprint, it.status, it.size, it.needs, it.section],
      it.what ? h("p", { text: it.what }) : null,
      it.note ? h("p", { class: "note", text: it.note }) : null,
      it.n && it.status !== "Done"
        ? todoBtn("Hub upgrade #" + it.n + ": " + it.title, { type: "upgrade", key: "upgrade-" + it.n, label: "Hub upgrade #" + it.n })
        : null
    )
  }
};

// The notes shown above the Hub upgrades list: the goal, things worth knowing, and the suggested order.
function upgradesIntro(j) {
  const done = (j.items || []).filter((i) => i.n && i.status === "Done").length;
  const total = (j.items || []).filter((i) => i.n).length;
  return h("section", { class: "intro hh-card" },
    h("h2", { text: "The goal" }),
    h("p", { text: j.goal || "" }),
    h("p", { class: "progress", text: done + " of " + total + " upgrades done" }),
    (j.howTo || []).map((t) => h("p", { class: "muted", text: t })),
    h("details", {},
      h("summary", { text: "Worth knowing before building" }),
      h("ul", {}, (j.worthKnowing || []).map((w) => h("li", {}, h("strong", { text: w.title + " " }), w.text)))),
    h("details", { open: "" },
      h("summary", { text: "Sprint plan" }),
      h("ol", { class: "sprints" }, (j.sprintPlan || []).map((sp) => h("li", {},
        h("strong", { text: sp.name }), h("br"), sp.items, h("br"), h("span", { class: "why", text: sp.why }))))));
}

const $ = (s) => document.querySelector(s);
const TAB_KEY = "hh.vault.tab";
const savedTab = localStorage.getItem(TAB_KEY) || localStorage.getItem("hh.lists.tab");
const state = { list: LISTS[savedTab] ? savedTab : "projects", q: "", f: {} };
const data = {};
const extras = {};   // the rest of each JSON file, e.g. the Hub upgrades notes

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
// ☆ / ★ button: pins something to the top of its list and to the hub's home screen.
function pinBtn(pin) {
  if (!PINS) return null;
  const b = h("button", { class: "todo-btn pin", type: "button" });
  const set = (on) => {
    b.textContent = on ? "★ Pinned" : "☆ Pin";
    b.setAttribute("aria-pressed", String(on));
    b.setAttribute("aria-label", (on ? "Unpin " : "Pin ") + pin.label);
  };
  set(PINS.has(pin.key));
  b.addEventListener("click", () => {
    const on = PINS.toggle(pin);
    toast(on ? "Pinned to the top and to your home screen." : "Unpinned.");
    draw();
  });
  return b;
}

// ---- Apps tab: finds my GitHub Pages apps by itself ----
const APPS_CACHE = "hhcache.apps";        // not "hh." so it isn't put in backups
const APPS_FRESH_MS = 60 * 60 * 1000;     // ask GitHub at most once an hour

async function loadGithubApps() {
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(APPS_CACHE) || "null"); } catch (e) { /* ignore */ }
  let repos = cached && Array.isArray(cached.repos) ? cached.repos : null;
  extras.apps = { checkedAt: cached && cached.at };
  if (!repos || Date.now() - (cached.at || 0) > APPS_FRESH_MS) {
    try {
      const r = await fetch("https://api.github.com/users/" + GH_USER + "/repos?per_page=100&sort=pushed");
      if (!r.ok) throw new Error("GitHub said " + r.status);
      const list = await r.json();
      repos = list.map((x) => ({ name: x.name, description: x.description, homepage: x.homepage, html_url: x.html_url,
        has_pages: x.has_pages, fork: x.fork, archived: x.archived, private: x.private, pushed_at: x.pushed_at }));
      localStorage.setItem(APPS_CACHE, JSON.stringify({ at: Date.now(), repos }));
      extras.apps = { checkedAt: Date.now() };
    } catch (e) {
      extras.apps.error = repos ? "Couldn't reach GitHub, so this is the list from last time." : "Couldn't reach GitHub. Check your signal and try again.";
    }
  }
  let hub = [];
  try { hub = ((await (await fetch("../../apps.json", { cache: "no-cache" })).json()).apps || []); } catch (e) { /* ignore */ }
  return (repos || [])
    .filter((x) => x && typeof x.name === "string" && x.has_pages && !x.fork && !x.private && !x.archived && !HIDDEN_REPOS(x.name))
    .map((x) => {
      const url = /^https:\/\//i.test(x.homepage || "") ? x.homepage : "https://" + GH_USER + ".github.io/" + x.name + "/";
      const inHub = hub.find((a) => typeof a.url === "string" && a.url.replace(/\/$/, "") === url.replace(/\/$/, ""));
      return { name: x.name, description: x.description || "", url, repo: safeUrl(x.html_url), updated: x.pushed_at,
        where: inHub ? "In the hub" : "Not in the hub yet", hubId: inHub ? inHub.id : "" };
    });
}

function appsIntro(j) {
  const when = j.checkedAt ? new Date(j.checkedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
  return h("section", { class: "intro hh-card" },
    h("h2", { text: "My apps on GitHub" }),
    h("p", { class: "muted", text: "Every app I publish with GitHub Pages shows up here by itself. To put one in the hub's menu too, add it to apps.json." }),
    j.error ? h("p", { class: "error", text: j.error }) : null,
    when ? h("p", { class: "muted", text: "Last checked " + when + "." }) : null);
}

function appCard(a) {
  const updated = a.updated && !isNaN(new Date(a.updated)) ? "Updated " + new Date(a.updated).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
  const open = a.hubId
    ? h("a", { class: "todo-btn", href: "../../#/" + a.hubId, target: "_top", text: "Open in hub" })
    : h("a", { class: "todo-btn", href: a.url, target: "_blank", rel: "noopener noreferrer", text: "Open ↗" });
  return card([a.name], a.url, [a.where],
    a.description ? h("p", { text: a.description }) : null,
    updated ? h("p", { class: "from", text: updated }) : null,
    h("div", { class: "actions" },
      open,
      a.repo ? h("a", { class: "todo-btn", href: a.repo, target: "_blank", rel: "noopener noreferrer", text: "Code ↗" }) : null,
      pinBtn(a.hubId ? { key: "app:" + a.hubId, label: a.name, kind: "App", hub: a.hubId }
                     : { key: "gh:" + a.name, label: a.name, kind: "GitHub app", url: a.url })));
}

// "→ Project" button: turns a project idea into one of my projects.
function projectBtn(name, notes, from) {
  const b = h("button", { class: "todo-btn", type: "button" });
  const mark = () => { b.textContent = "✓ Project"; b.setAttribute("aria-label", "Open projects: " + name); };
  if (P && P.findFrom(from.key)) mark();
  else { b.textContent = "→ Project"; b.setAttribute("aria-label", "Turn into a project: " + name); }
  b.addEventListener("click", () => {
    if (!P) return toast("Projects couldn't load.");
    if (P.findFrom(from.key)) return show("projects");
    const r = P.add(name, notes, from);
    if (r.added) { toast("Created project: " + name); mark(); }
  });
  return b;
}

// The "Create a project" form at the top of the Projects tab.
function projectsIntro() {
  const name = h("input", { class: "hh-input", id: "projName", type: "text", maxlength: "120", placeholder: "Project name", autocomplete: "off" });
  const notes = h("textarea", { class: "hh-input", id: "projNotes", rows: "2", maxlength: "2000", placeholder: "Notes (optional)" });
  const form = h("form", { class: "intro hh-card create" },
    h("h2", { text: "Create a project" }),
    h("label", { class: "sr", for: "projName", text: "Project name" }), name,
    h("label", { class: "sr", for: "projNotes", text: "Notes" }), notes,
    h("button", { class: "hh-btn", type: "submit", text: "Create project" }));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!P) return toast("Projects couldn't load.");
    const r = P.add(name.value, notes.value, null);
    if (!r.added) { name.focus(); return; }
    toast("Created project: " + r.item.name);
    refresh();
  });
  return form;
}

function projectCard(p) {
  const el = h("article", { class: "item hh-card project" });
  if (editing === p.id) {
    const name = h("input", { class: "hh-input", type: "text", maxlength: "120", "aria-label": "Project name" });
    name.value = p.name;
    const notes = h("textarea", { class: "hh-input", rows: "4", maxlength: "2000", "aria-label": "Notes" });
    notes.value = p.notes || "";
    const save = h("button", { class: "hh-btn", type: "button", text: "Save" });
    const cancel = h("button", { class: "hh-btn ghost", type: "button", text: "Cancel" });
    save.addEventListener("click", () => { P.update(p.id, { name: name.value, notes: notes.value }); editing = null; refresh(); });
    cancel.addEventListener("click", () => { editing = null; refresh(); });
    el.append(name, notes, h("div", { class: "actions" }, save, cancel));
    setTimeout(() => name.focus(), 0);
    return el;
  }
  const status = h("select", { "aria-label": "Status of " + p.name },
    P.STATUSES.map((s) => h("option", { value: s, text: s })));
  status.value = p.status;
  status.addEventListener("change", () => { P.update(p.id, { status: status.value }); refresh(); });
  const edit = h("button", { class: "todo-btn", type: "button", text: "Edit", "aria-label": "Edit " + p.name });
  edit.addEventListener("click", () => { editing = p.id; refresh(); });
  const del = h("button", { class: "todo-btn danger", type: "button", text: "Delete", "aria-label": "Delete " + p.name });
  del.addEventListener("click", () => { if (confirm("Delete the project “" + p.name + "”?")) { P.remove(p.id); refresh(); } });
  el.append(...[
    h("h2", { text: p.name }),
    h("div", { class: "pills" }, h("span", { class: "hh-pill", "data-v": p.status, text: p.status })),
    p.notes ? h("p", { class: "notes", text: p.notes }) : null,
    p.from && p.from.label ? h("p", { class: "from", text: "From " + p.from.label }) : null,
    h("div", { class: "actions" },
      h("label", { class: "status" }, "Status ", status),
      todoBtn("Project: " + p.name, { type: "project", key: "project-" + p.id, label: "Project: " + p.name }),
      pinBtn({ key: "project:" + p.id, label: p.name, kind: "Project", vault: { tab: "projects", q: p.name } }),
      edit, del)
  ].filter(Boolean));
  return el;
}

let toastTimer = null;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
}

async function load(name) {
  if (LISTS[name].source) { if (name !== "apps") extras[name] = {}; data[name] = await LISTS[name].source(); return data[name]; }
  if (data[name]) return data[name];
  try {
    const r = await fetch(LISTS[name].file, { cache: "no-cache" });
    const j = await r.json();
    data[name] = Array.isArray(j.items) ? j.items : [];
    extras[name] = j;
  } catch (e) { data[name] = []; extras[name] = {}; }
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
  // Pinned things go to the top.
  if (cfg.pinKey && PINS) {
    const pinned = new Set(PINS.list().map((p) => p.key));
    shown = shown.filter((it) => pinned.has(cfg.pinKey(it))).concat(shown.filter((it) => !pinned.has(cfg.pinKey(it))));
  }
  const main = $("#list");
  main.replaceChildren();
  const filtering = q || Object.values(state.f).some(Boolean);
  if (cfg.intro && (cfg.introAlways || !filtering)) main.append(cfg.intro(extras[state.list] || {}));
  if (!shown.length) main.append(h("div", { class: "empty", text: !items.length && cfg.empty ? cfg.empty : "Nothing matches. Try clearing the filters." }));
  else main.append(...shown.map(cfg.render));
  $("#count").textContent = shown.length + " of " + items.length;
}

async function show(name) {
  state.list = name; state.f = {};
  localStorage.setItem(TAB_KEY, name);
  document.querySelectorAll(".tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.list === name)));
  const items = await load(name);
  buildFilters(items);
  draw();
}

// Re-read projects and redraw (after a change here or in another app).
function refresh() {
  if (state.list !== "projects") return;
  data.projects = LISTS.projects.source();
  buildFilters(data.projects);
  draw();
}
if (P) P.onChange(refresh);
if (PINS) PINS.onChange(() => draw());

// Lets the hub's search box open a tab with a search filled in.
window.HHVault = {
  async open(tab, q) {
    if (!LISTS[tab]) return;
    await show(tab);
    state.q = q || "";
    $("#q").value = state.q;
    draw();
  }
};

document.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => show(b.dataset.list)));
$("#q").addEventListener("input", (e) => { state.q = e.target.value; draw(); });
show(state.list);
