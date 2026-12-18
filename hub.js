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
  for (const c of kids) if (c != null) e.append(c);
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
  for (const app of APPS) {
    const card = h("a", { class: "app-card hh-card", href: "#/" + app.id },
      h("span", { class: "ico", "aria-hidden": "true", text: app.icon || "•" }),
      h("h2", { text: app.name }),
      h("p", { text: app.description || "" }));
    const st = STATUS[app.id];
    if (st && st.embeddable === false) card.append(h("span", { class: "warn", text: "Opens in a new tab (blocks embedding)" }));
    cards.append(card);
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
    if (id === "home") localStorage.setItem(LAST_KEY, "home");
    $("#topTitle").textContent = "";
    openTop.hidden = true;
    document.title = "Harry's House";
  }
}

// ---- Big "Add idea" button: saves straight to the Inbox from any screen ----
let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3000);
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
    const item = window.HHInbox.add(text.value, app ? app.name : "Home");
    if (!item) { text.focus(); return; }
    text.value = "";
    sheet.close();
    toast("Saved to Inbox");
  });
}

async function start() {
  const reg = await loadJson("apps.json", { apps: [] });
  APPS = (reg.apps || []).filter((a) => a && /^[a-z0-9-]+$/.test(a.id) && safeUrl(a.url));
  const status = await loadJson("embed-status.json", { apps: {} });
  STATUS = status.apps || {};

  buildNav();
  buildCards();
  setupAddIdea();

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
