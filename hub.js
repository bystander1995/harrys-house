"use strict";
/*
  Harry's House hub.
  - Reads the app list from apps.json.
  - Each app opens inside the page (an iframe) at its own address, e.g. #/news.
  - Remembers the last app you had open.
  - Reads embed-status.json (written by a weekly GitHub Action) to warn about
    apps that refuse to be shown inside another page.
*/

const LAST_KEY = "hh.lastApp";
// Old addresses that now go somewhere else, so bookmarks keep working.
const RENAMED = { lists: "vault" };
const $ = (s) => document.querySelector(s);

let APPS = [];
let STATUS = {};          // embed check results, keyed by app id
const frames = {};        // app id -> { iframe, blocked panel }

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

// Only allow https links or links inside this site.
function safeUrl(u) {
  if (typeof u !== "string") return "";
  if (/^https:\/\//i.test(u)) return u;
  if (/^[a-z0-9._\-\/]+$/i.test(u) && !u.startsWith("//")) return u; // relative, e.g. apps/vault/
  return "";
}

async function loadJson(path, fallback) {
  try {
    const r = await fetch(path, { cache: "no-cache" });
    if (!r.ok) return fallback;
    return await r.json();
  } catch (e) { return fallback; }
}

function buildNav() {
  const list = $("#navList");
  for (const app of APPS) {
    list.append(h("li", {}, h("a", { href: "#/" + app.id, "data-id": app.id },
      h("span", { class: "ico", "aria-hidden": "true", text: app.icon || "•" }), app.name)));
  }
}

function buildCards() {
  const cards = $("#cards");
  cards.replaceChildren();
  const P = window.HHPins;
  const pinned = new Set(P ? P.list().map((p) => p.key) : []);
  const ordered = APPS.filter((a) => pinned.has("app:" + a.id)).concat(APPS.filter((a) => !pinned.has("app:" + a.id)));
  for (const app of ordered) {
    const card = h("a", { class: "app-card hh-card", href: "#/" + app.id },
      h("span", { class: "ico", "aria-hidden": "true", text: app.icon || "•" }),
      h("h2", { text: app.name }),
      h("p", { text: app.description || "" }));
    const st = STATUS[app.id];
    if (st && st.embeddable === false) card.append(h("span", { class: "warn", text: "Opens in a new tab (blocks embedding)" }));
    const wrap = h("div", { class: "card-wrap" }, card);
    if (P) {
      const on = pinned.has("app:" + app.id);
      const pin = h("button", { class: "card-pin", type: "button", "aria-pressed": String(on),
        "aria-label": (on ? "Unpin " : "Pin ") + app.name, title: on ? "Unpin" : "Pin to the top", text: on ? "★" : "☆" });
      pin.addEventListener("click", () => { P.toggle({ key: "app:" + app.id, label: app.name, kind: "App", hub: app.id }); renderHome(); });
      wrap.append(pin);
    }
    cards.append(wrap);
  }
}

function blockedPanel(app, st) {
  const url = safeUrl(app.url);
  return h("div", { class: "blocked hh-card" },
    h("h2", { text: app.name + " can't be shown inside the hub" }),
    h("p", { text: "The app tells browsers not to show it inside other pages. " + (st.reason || "") }),
    h("p", {}, h("strong", { text: "What to change in that app: " }), st.fix || "Remove the X-Frame-Options header, or set Content-Security-Policy frame-ancestors to allow https://bystander1995.github.io."),
    url ? h("a", { class: "hh-btn", href: url, target: "_blank", rel: "noopener", text: "Open " + app.name + " in a new tab ↗" }) : null);
}

function ensureFrame(app) {
  if (frames[app.id]) return frames[app.id];
  const stack = $("#frameStack");
  const st = STATUS[app.id];
  let el;
  if (st && st.embeddable === false) {
    el = blockedPanel(app, st);
  } else {
    el = h("iframe", {
      src: safeUrl(app.url),
      title: app.name,
      loading: "eager",
      allow: "clipboard-write; fullscreen; web-share",
      referrerpolicy: "strict-origin-when-cross-origin"
    });
  }
  el.hidden = true;
  stack.append(el);
  frames[app.id] = el;
  return el;
}

function setNavOpen(open) {
  document.body.classList.toggle("nav-open", open);
  $("#scrim").hidden = !open;
  $("#menuBtn").setAttribute("aria-expanded", String(open));
  $("#menuBtn").setAttribute("aria-label", open ? "Close menu" : "Open menu");
}

function currentId() {
  const id = (location.hash.replace(/^#\/?/, "").split(/[/?]/)[0] || "home").toLowerCase();
  return RENAMED[id] || id;
}

function currentRaw() {
  return (location.hash.replace(/^#\/?/, "").split(/[/?]/)[0] || "").toLowerCase();
}

function route() {
  const id = currentId();
  setNavOpen(false);
  // Leaving home clears the search, so coming back shows the home screen again.
  if (id !== "home" && $("#search").value) { $("#search").value = ""; runSearch(); }
  document.querySelectorAll("#navList a").forEach((a) => {
    if (a.dataset.id === id) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });

  $("#home").hidden = id !== "home";
  const app = APPS.find((a) => a.id === id);
  $("#frames").hidden = !app;
  $("#notfound").hidden = id === "home" || !!app;

  const openTop = $("#openNewTop");
  if (app) {
    localStorage.setItem(LAST_KEY, app.id);
    const el = ensureFrame(app);
    Object.values(frames).forEach((f) => { f.hidden = f !== el; });
    const url = safeUrl(app.url);
    $("#frameTitle").textContent = app.name;
    $("#topTitle").textContent = app.name;
    $("#openNew").href = url || "#";
    openTop.href = url || "#";
    openTop.hidden = !url;
    document.title = app.name + " · Harry's House";
  } else {
    if (id === "home") { localStorage.setItem(LAST_KEY, "home"); renderHome(); }
    $("#topTitle").textContent = "";
    openTop.hidden = true;
    document.title = "Harry's House";
  }
}

// ---- Big "Add idea" button: saves straight to the Inbox from any screen ----
let toastTimer;
// A short message at the bottom. Pass `undo` to show an Undo button (kept up a bit longer).
function toast(msg, undo) {
  const t = $("#toast");
  const btn = $("#toastUndo");
  $("#toastText").textContent = msg;
  btn.hidden = !undo;
  btn.onclick = undo ? () => { undo(); t.classList.remove("show"); toast("Undone"); } : null;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), undo ? 6000 : 3000);
}

function setupAddIdea() {
  const sheet = $("#ideaSheet");
  const text = $("#ideaText");
  if (!window.HHInbox || typeof sheet.showModal !== "function") { $("#addIdeaBtn").hidden = true; return; }

  $("#addIdeaBtn").addEventListener("click", () => {
    setNavOpen(false);
    sheet.showModal();
    text.focus();
  });
  $("#ideaCancel").addEventListener("click", () => sheet.close());
  // Tap outside the sheet to close it (the text you typed is kept for next time).
  sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });

  $("#ideaForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const app = APPS.find((a) => a.id === currentId());
    const where = app ? app.name : "Home";
    // Split a ramble and file "to-do…" / "project…" by the rules in apps/inbox/sorter.js.
    const r = window.HHCapture ? window.HHCapture.save(text.value, where) : null;
    if (!r) { if (!window.HHInbox.add(text.value, where)) { text.focus(); return; } }
    else if (!r.saved.length) { text.focus(); return; }
    text.value = "";
    sheet.close();
    if (currentId() === "home") renderHome();
    toast(r ? r.summary : "Saved to Inbox", r ? () => { r.undo(); if (currentId() === "home") renderHome(); syncSoon(); } : null);
    syncSoon();
  });
}

// ---- Backup & restore for the whole hub ----
function when(d) {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) + " at " +
    d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

function updateBackupInfo() {
  const B = window.HHBackup;
  const last = B.lastBackup();
  $("#lastBackup").textContent = "On this device: " + B.summary() + ". " +
    (last ? "Last backup: " + when(last) + "." : "Never backed up on this device.");
  const nag = $("#backupNag");
  nag.hidden = !B.needsReminder();
  if (!nag.hidden) {
    const days = B.daysSince();
    $("#backupNagText").textContent = (days === null ? "You haven't backed up the hub on this device yet." :
      "Your last backup was " + days + " days ago.") + " It only takes a tap.";
  }
}

function setupBackup() {
  const sheet = $("#backupSheet");
  if (!window.HHBackup || typeof sheet.showModal !== "function") { $("#backupOpen").hidden = true; return; }
  const status = (msg) => { $("#backupStatus").textContent = msg; };
  const open = () => { setNavOpen(false); status(""); updateBackupInfo(); sheet.showModal(); };

  $("#backupOpen").addEventListener("click", open);
  $("#backupNagBtn").addEventListener("click", open);
  $("#backupClose").addEventListener("click", () => sheet.close());
  sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });

  $("#backupDo").addEventListener("click", () => {
    window.HHBackup.download();
    updateBackupInfo();
    status("Backup downloaded. Check your Downloads folder.");
  });

  $("#restoreFile").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    let backup;
    try { backup = window.HHBackup.read(await file.text()); }
    catch (err) { status("That file isn't a Harry's House backup."); return; }
    const from = backup.savedAt && !isNaN(new Date(backup.savedAt)) ? " from " + when(new Date(backup.savedAt)) : "";
    const what = backup.todoOnly ? "your to-do list" : "everything saved in the hub on this device (" + window.HHBackup.summary() + ")";
    if (!confirm("Restore the backup" + from + "?\n\nThis replaces " + what + ". Anything added since that backup will be lost.")) {
      status("Nothing changed.");
      return;
    }
    backup.apply();
    status("Restored. Reloading…");
    setTimeout(() => location.reload(), 600);
  });

  // Keep the reminder up to date if things change in an app.
  window.addEventListener("storage", updateBackupInfo);
  updateBackupInfo();
}

// ---- Sync between devices (sync.js). Off until connected. ----
function syncSoon() { if (window.HHSync) window.HHSync.soon(); }
function setupSync() {
  const S = window.HHSync, sheet = $("#syncSheet");
  if (!S || typeof sheet.showModal !== "function") { $("#syncOpen").hidden = true; return; }

  const show = () => {
    const st = S.status(), on = S.connected();
    const last = S.lastSynced();
    let msg = on ? st.msg : "Not connected. Everything stays on this device, like now.";
    if (on && st.state === "ok" && last) msg = "Synced " + when(new Date(last)) + ".";
    $("#syncState").textContent = msg;
    $("#syncState").dataset.state = on ? st.state : "off";
    $("#syncDot").dataset.state = on ? st.state : "off";
    $("#syncNow").hidden = !on;
    $("#syncOff").hidden = !on;
    $("#syncConnect").textContent = on ? "Save and sync" : "Connect";
    $("#syncKey").placeholder = on ? "Saved (paste a new one to change it)" : "Paste your sync code";
  };
  S.onStatus(show);

  $("#syncOpen").addEventListener("click", () => {
    setNavOpen(false);
    $("#syncUrl").value = S.url();
    $("#syncKey").value = "";
    $("#syncKey").type = "password";
    $("#syncShow").textContent = "Show";
    show();
    sheet.showModal();
  });
  $("#syncClose").addEventListener("click", () => sheet.close());
  sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });
  $("#syncShow").addEventListener("click", () => {
    const k = $("#syncKey");
    k.type = k.type === "password" ? "text" : "password";
    $("#syncShow").textContent = k.type === "password" ? "Show" : "Hide";
  });
  $("#syncMake").addEventListener("click", async () => {
    if (S.connected() && !confirm("Make a new code? You'd also need to change SYNC_KEY in Cloudflare and on your other devices.")) return;
    const code = S.makeCode();
    $("#syncKey").value = code;
    $("#syncKey").type = "text";
    $("#syncShow").textContent = "Hide";
    let copied = false;
    try { await navigator.clipboard.writeText(code); copied = true; } catch (e) { /* not allowed */ }
    $("#syncState").textContent = copied ? "New code made and copied. Paste it into Cloudflare as SYNC_KEY." :
      "New code made. Copy it and paste it into Cloudflare as SYNC_KEY.";
  });
  $("#syncForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const key = $("#syncKey").value.trim() || (S.connected() ? localStorage.getItem("hhsync.key") : "");
    try { await S.connect($("#syncUrl").value, key); }
    catch (err) { $("#syncState").textContent = err.message; $("#syncState").dataset.state = "error"; return; }
    if (S.status().state === "ok") { $("#syncKey").value = ""; toast("Sync is on for this device"); }
  });
  $("#syncNow").addEventListener("click", () => S.syncNow());
  $("#syncOff").addEventListener("click", () => {
    if (!confirm("Stop syncing on this device? Everything already here stays here.")) return;
    S.disconnect();
    $("#syncKey").value = "";
    toast("Sync is off for this device");
  });

  // Refresh the home screen when synced changes arrive.
  window.addEventListener("hh-synced", () => { if (currentId() === "home") { renderPinned(); renderPanels(); buildCards(); } });
  show();
  S.start();
}

// ---- Works with no signal: a small helper (sw.js) keeps a copy of the hub ----
function setupOffline() {
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch(() => { /* still works online */ });
  }
}

// ---- Home screen: pinned favourites, Inbox, top to-dos and the latest AI news ----
function shortText(s, max) { s = String(s || ""); return s.length > max ? s.slice(0, max - 1) + "…" : s; }

// Opens the Vault on a tab with a search filled in (used by search results and pins).
function openVault(tab, q) {
  const app = APPS.find((a) => a.id === "vault");
  if (!app) return;
  location.hash = "#/vault";
  const frame = ensureFrame(app);
  let tries = 0;
  (function go() {
    const w = frame.contentWindow;
    if (w && w.HHVault) { w.HHVault.open(tab, q); return; }
    if (++tries < 50) setTimeout(go, 100);
  })();
}

function pinLink(p) {
  if (p.vault) {
    const a = h("a", { href: "#/vault", text: p.label });
    a.addEventListener("click", (e) => { e.preventDefault(); openVault(p.vault.tab, p.vault.q); });
    return a;
  }
  if (p.hub) return h("a", { href: "#/" + p.hub, text: p.label });
  if (p.url) return h("a", { href: p.url, target: "_blank", rel: "noopener noreferrer", text: p.label + " ↗" });
  return h("span", { text: p.label });
}

function renderPinned() {
  const pins = window.HHPins ? window.HHPins.list() : [];
  $("#pinned").hidden = !pins.length;
  const ul = $("#pinList");
  ul.replaceChildren();
  for (const p of pins) {
    const un = h("button", { class: "unpin", type: "button", "aria-label": "Unpin " + p.label, title: "Unpin", text: "✕" });
    un.addEventListener("click", () => { window.HHPins.remove(p.key); renderHome(); });
    ul.append(h("li", { class: "hh-card" }, h("span", { class: "kind", text: p.kind || "" }), pinLink(p), un));
  }
}

function fillList(ul, items, empty) {
  ul.replaceChildren();
  if (!items.length) { ul.append(h("li", { class: "muted", text: empty })); return; }
  for (const it of items) ul.append(it);
}

function renderPanels() {
  const inbox = window.HHInbox ? window.HHInbox.list() : [];
  $("#inboxCount").textContent = inbox.length ? "(" + inbox.length + ")" : "";
  fillList($("#inboxList"), inbox.slice(0, 3).map((i) => h("li", { text: shortText(i.title || i.text, 90) })),
    "Empty. Tap Add idea to catch one.");

  const open = window.HHTodo ? window.HHTodo.list().filter((t) => !t.done) : [];
  $("#todoCount").textContent = open.length ? "(" + open.length + ")" : "";
  fillList($("#todoList"), open.slice(0, 3).map((t) => h("li", { text: shortText(t.text, 90) })),
    "All clear.");
}

// The News tracker's feed lives on the same site, so the hub can read it.
const NEWS_CACHE = "hhcache.news";   // not "hh." so it isn't put in backups
let newsLoaded = false;
async function renderNews() {
  const ul = $("#newsList");
  const news = APPS.find((a) => a.id === "news");
  const base = news && safeUrl(news.url);
  if (!base) { fillList(ul, [], "No news app in the hub."); return; }
  let feed = null;
  if (!newsLoaded) {
    try {
      const r = await fetch(base.replace(/\/?$/, "/") + "data/feed.json", { cache: "no-cache" });
      if (r.ok) { feed = await r.json(); newsLoaded = true; localStorage.setItem(NEWS_CACHE, JSON.stringify((feed.items || []).slice(0, 60))); }
    } catch (e) { /* offline: use the copy from last time */ }
  }
  let items = feed ? feed.items || [] : [];
  if (!feed) { try { items = JSON.parse(localStorage.getItem(NEWS_CACHE) || "[]"); } catch (e) { items = []; } }
  items = items.filter((n) => n && typeof n.title === "string");
  // Latest day's stories, hottest first.
  const newest = items.reduce((m, n) => (n.date > m ? n.date : m), "");
  const top = items.filter((n) => n.date === newest).sort((a, b) => (b.heat || 0) - (a.heat || 0)).slice(0, 3);
  fillList(ul, top.map((n) => {
    const url = safeUrl(n.url);
    return h("li", {},
      url ? h("a", { href: url, target: "_blank", rel: "noopener noreferrer", text: shortText(n.title, 100) }) : shortText(n.title, 100),
      n.source ? h("span", { class: "muted", text: " · " + n.source }) : null);
  }), "Couldn't load the news. Check your signal.");
}

function renderHome() {
  renderPinned();
  renderPanels();
  buildCards();
  renderNews();
}

// ---- One search box across everything ----
let searchIndex = null;
async function buildSearchIndex() {
  const load = async (file) => { try { return ((await (await fetch(file, { cache: "no-cache" })).json()).items || []); } catch (e) { return []; } };
  const [ideas, tools, upgrades] = await Promise.all([load("apps/vault/ideas.json"), load("apps/vault/toolkit.json"), load("apps/vault/upgrades.json")]);
  return { ideas, tools, upgrades };
}

function searchAll(q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (...parts) => { const hay = parts.join(" ").toLowerCase(); return words.every((w) => hay.includes(w)); };
  const groups = [];
  const add = (name, items, more) => { if (items.length) groups.push({ name, items, more }); };

  add("Apps", APPS.filter((a) => hit(a.name, a.description)).map((a) => ({ label: a.name, sub: a.description, hub: a.id })));
  const inbox = window.HHInbox ? window.HHInbox.list() : [];
  add("Inbox", inbox.filter((i) => hit(i.text)).map((i) => ({ label: shortText(i.text, 100), hub: "inbox" })));
  const todos = window.HHTodo ? window.HHTodo.list() : [];
  add("To-do", todos.filter((t) => hit(t.text)).map((t) => ({ label: (t.done ? "✓ " : "") + shortText(t.text, 100), hub: "todo" })));
  const projects = window.HHProjects ? window.HHProjects.list() : [];
  add("Projects", projects.filter((p) => hit(p.name, p.notes, p.status)).map((p) => ({ label: p.name, sub: p.status, vault: { tab: "projects", q: p.name } })),
    { tab: "projects", q });
  if (searchIndex) {
    add("Project ideas", searchIndex.ideas.filter((i) => hit(i.idea, i.what, i.area)).map((i) => ({ label: "#" + i.n + " " + i.idea, sub: i.what, vault: { tab: "ideas", q: i.idea } })),
      { tab: "ideas", q });
    add("Toolkit", searchIndex.tools.filter((t) => hit(t.tool, t.category, t.what, t.usedFor)).map((t) => ({ label: t.tool, sub: t.what, vault: { tab: "toolkit", q: t.tool } })),
      { tab: "toolkit", q });
    add("Hub upgrades", searchIndex.upgrades.filter((u) => hit(u.title, u.what, u.note, u.section, u.sprint, u.status)).map((u) => ({ label: (u.n ? "#" + u.n + " " : "") + u.title, sub: u.status, vault: { tab: "upgrades", q: u.title } })),
      { tab: "upgrades", q });
  }
  return groups;
}

function resultLink(r) {
  const kids = [h("span", { class: "r-label", text: r.label }), r.sub ? h("span", { class: "r-sub", text: shortText(r.sub, 90) }) : null];
  if (r.vault) {
    const a = h("a", { href: "#/vault" }, ...kids);
    a.addEventListener("click", (e) => { e.preventDefault(); openVault(r.vault.tab, r.vault.q); });
    return a;
  }
  return h("a", { href: "#/" + r.hub }, ...kids);
}

// Questions ("what was that synth idea?") are answered from everything, best match first.
function answerQuestion(q) {
  const S = window.HHSorter;
  const words = S.keywords(q);
  if (!words.length) return [];
  const all = [];
  const push = (kind, label, hay, target) => all.push(Object.assign({ kind, label }, target, { score: S.score(hay, words) }));
  for (const a of APPS) push("App", a.name, a.name + " " + a.description, { hub: a.id });
  for (const i of (window.HHInbox ? window.HHInbox.list() : [])) push("Inbox", i.title || shortText(i.text, 100), i.text, { hub: "inbox", sub: i.title ? i.text : "" });
  for (const t of (window.HHTodo ? window.HHTodo.list() : [])) push("To-do", shortText(t.text, 100), t.text, { hub: "todo" });
  for (const p of (window.HHProjects ? window.HHProjects.list() : [])) push("Project", p.name, p.name + " " + p.notes, { sub: p.notes, vault: { tab: "projects", q: p.name } });
  if (searchIndex) {
    for (const i of searchIndex.ideas) push("Project idea", "#" + i.n + " " + i.idea, i.idea + " " + i.what + " " + i.area, { sub: i.what, vault: { tab: "ideas", q: i.idea } });
    for (const t of searchIndex.tools) push("Tool", t.tool, [t.tool, t.category, t.what, t.usedFor].join(" "), { sub: t.what, vault: { tab: "toolkit", q: t.tool } });
    for (const u of searchIndex.upgrades) push("Hub upgrade", (u.n ? "#" + u.n + " " : "") + u.title, [u.title, u.what, u.note].join(" "), { sub: u.status, vault: { tab: "upgrades", q: u.title } });
  }
  return all.filter((r) => r.score > 0).sort((a, b) => b.score - a.score).slice(0, 8);
}

async function runSearch() {
  const q = $("#search").value.trim();
  const box = $("#results");
  $("#homeBody").hidden = !!q;
  box.hidden = !q;
  if (!q) return;
  if (!searchIndex) searchIndex = await buildSearchIndex();
  if ($("#search").value.trim() !== q) return;   // they kept typing
  box.replaceChildren();
  if (window.HHSorter && window.HHSorter.isQuestion(q)) {
    const best = answerQuestion(q);
    if (best.length) {
      const words = window.HHSorter.keywords(q).join(", ");
      box.append(h("section", { class: "r-group hh-card answer" },
        h("h2", { text: "Best matches for: " + words }),
        h("ul", {}, best.map((r) => h("li", {}, resultLink(Object.assign({}, r, { sub: r.kind + (r.sub ? " · " + shortText(r.sub, 80) : "") })))))));
      return;
    }
  }
  const groups = searchAll(q);
  if (!groups.length) { box.append(h("p", { class: "muted", text: "Nothing found for “" + q + "”." })); return; }
  const MAX = 5;
  for (const g of groups) {
    const ul = h("ul", {}, g.items.slice(0, MAX).map((r) => h("li", {}, resultLink(r))));
    const sec = h("section", { class: "r-group hh-card" }, h("h2", { text: g.name + " (" + g.items.length + ")" }), ul);
    if (g.items.length > MAX && g.more) {
      const more = h("a", { class: "r-more", href: "#/vault", text: "See all " + g.items.length + " in the Vault →" });
      more.addEventListener("click", (e) => { e.preventDefault(); openVault(g.more.tab, g.more.q); });
      sec.append(more);
    }
    box.append(sec);
  }
}

// 🎤 Ask out loud: Chrome turns speech into text (it may send the audio to Google, and needs signal).
function setupMic() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const btn = $("#micBtn");
  if (!SR) return;
  btn.hidden = false;
  let rec = null;
  btn.addEventListener("click", () => {
    if (rec) { rec.stop(); return; }
    rec = new SR();
    rec.lang = "en-GB";
    rec.interimResults = true;
    btn.classList.add("on"); btn.setAttribute("aria-label", "Stop listening");
    rec.onresult = (e) => {
      $("#search").value = Array.from(e.results).map((r) => r[0].transcript).join(" ");
      runSearch();
    };
    rec.onerror = () => toast("Couldn't hear that. Check the microphone permission and your signal.");
    rec.onend = () => { rec = null; btn.classList.remove("on"); btn.setAttribute("aria-label", "Ask out loud"); };
    rec.start();
  });
}

function setupHome() {
  $("#searchForm").addEventListener("submit", (e) => e.preventDefault());
  $("#search").addEventListener("input", runSearch);
  $("#search").addEventListener("keydown", (e) => { if (e.key === "Escape") { $("#search").value = ""; runSearch(); } });
  $("#searchTop").addEventListener("click", () => setTimeout(() => $("#search").focus(), 50));
  setupMic();
  // Keep the home screen up to date when an app changes something.
  window.addEventListener("storage", (e) => {
    if (e.key && e.key.startsWith("hh.") && currentId() === "home") { renderPinned(); renderPanels(); buildCards(); }
  });
}

async function start() {
  const reg = await loadJson("apps.json", { apps: [] });
  APPS = (reg.apps || []).filter((a) => a && /^[a-z0-9-]+$/.test(a.id) && safeUrl(a.url));
  const status = await loadJson("embed-status.json", { apps: {} });
  STATUS = status.apps || {};

  buildNav();
  setupHome();
  setupAddIdea();
  setupBackup();
  setupSync();
  setupOffline();
  // Add any new starter to-dos (like the Cloudflare set-up task) so they show on the home screen.
  if (window.HHTodo) window.HHTodo.seed("apps/todo/starter.json").then(() => { if (currentId() === "home") renderPanels(); });

  $("#menuBtn").addEventListener("click", () => setNavOpen(!document.body.classList.contains("nav-open")));
  $("#scrim").addEventListener("click", () => setNavOpen(false));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setNavOpen(false); });
  window.addEventListener("hashchange", route);

  // No address given? Go back to the last app you had open.
  if (location.hash && RENAMED[currentRaw()]) history.replaceState(null, "", "#/" + currentId());
  if (!location.hash || location.hash === "#") {
    let last = localStorage.getItem(LAST_KEY);
    last = RENAMED[last] || last;
    if (last && last !== "home" && APPS.some((a) => a.id === last)) {
      history.replaceState(null, "", "#/" + last);
    }
  }
  route();
}

start();
