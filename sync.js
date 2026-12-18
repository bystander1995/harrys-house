"use strict";
/*
  Sync between devices (HHSync). Off until you connect it.

  When connected, the hub sends what changed on this device (to-dos, Inbox,
  projects, pins) to your own Cloudflare Worker (cloudflare/worker.js), and
  gets back the merged list from every device. Newest change wins.

  The Worker address and sync code are saved on this device only, under
  "hhsync." keys, so they're never in a backup file or in the repo.
*/
(function () {
  const COLLS = { "hh.todos": "id", "hh.inbox": "id", "hh.projects": "id", "hh.pins": "key" };
  const CFG = { url: "hhsync.url", key: "hhsync.key", last: "hhsync.last", snap: "hhsync.snap." };
  const EVERY_MS = 2 * 60 * 1000;   // full check every 2 minutes while the hub is open
  const LOOK_MS = 10 * 1000;        // look for local changes every 10 seconds
  const SOON_MS = 4000;             // sync this soon after something changes

  let busy = false, again = false, soonTimer = 0, lastFull = 0;
  let status = { state: "off", msg: "Not connected" };
  const listeners = [];

  function readList(key) {
    try { const v = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(v) ? v : []; }
    catch (e) { return []; }
  }
  function idOf(item, field) { return item && typeof item[field] === "string" ? item[field] : null; }
  function setStatus(state, msg) {
    status = { state, msg };
    listeners.forEach((fn) => { try { fn(status); } catch (e) { /* ignore */ } });
  }

  // What changed since the last sync, for one list.
  function changesFor(key) {
    const field = COLLS[key];
    // First sync on this device: send things as "old", so newer copies already
    // on the server (from your other device) win, and only new items get added.
    const first = localStorage.getItem(CFG.snap + key) === null;
    const now = first ? "1970-01-01T00:00:00.000Z" : new Date().toISOString();
    const cur = readList(key).filter((i) => idOf(i, field));
    const snap = readList(CFG.snap + key).filter((i) => idOf(i, field));
    const before = new Map(snap.map((i) => [i[field], JSON.stringify(i)]));
    const changes = [];
    const seen = new Set();
    for (const it of cur) {
      const id = it[field];
      if (seen.has(id)) continue;
      seen.add(id);
      if (before.get(id) !== JSON.stringify(it)) changes.push({ id, data: it, updatedAt: now });
    }
    for (const id of before.keys()) if (!seen.has(id)) changes.push({ id, deleted: true, updatedAt: now });
    const ids = [...seen];
    const oldIds = snap.map((i) => i[field]);
    const orderChanged = ids.join("\n") !== oldIds.join("\n");
    const out = { changes };
    if (orderChanged) out.order = { ids, updatedAt: now };
    return out;
  }

  function hasLocalChanges() {
    return Object.keys(COLLS).some((k) => { const c = changesFor(k); return c.changes.length || c.order; });
  }

  // The same starter task added on two devices: keep one.
  function dedupeStarters(items) {
    const seen = new Set();
    return items.filter((t) => {
      const k = t && t.from && t.from.type === "starter" ? t.from.key : null;
      if (!k) return true;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  function connected() { return !!(localStorage.getItem(CFG.url) && localStorage.getItem(CFG.key)); }

  // If a sync is already running, wait for it, then sync again (so nothing is missed).
  let running = null;
  async function syncNow() {
    while (running) { try { await running; } catch (e) { /* ignore */ } }
    running = syncOnce();
    try { return await running; } finally { running = null; if (again) { again = false; soon(); } }
  }

  async function syncOnce() {
    if (!connected()) { setStatus("off", "Not connected"); return status; }
    busy = true;
    lastFull = Date.now();
    setStatus("busy", "Syncing…");
    try {
      const sentRaw = {};
      const collections = {};
      for (const k of Object.keys(COLLS)) { sentRaw[k] = localStorage.getItem(k); collections[k] = changesFor(k); }

      const ctrl = typeof AbortController === "function" ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 15000) : 0;
      let r;
      try {
        r = await fetch(localStorage.getItem(CFG.url).replace(/\/+$/, "") + "/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": "Bearer " + localStorage.getItem(CFG.key) },
          body: JSON.stringify({ collections }),
          cache: "no-store",
          signal: ctrl ? ctrl.signal : undefined
        });
      } finally { clearTimeout(timer); }

      if (r.status === 401) { setStatus("error", "The sync code doesn't match the one in Cloudflare."); return status; }
      if (!r.ok) { setStatus("error", "The sync server said no (error " + r.status + ")."); return status; }
      const j = await r.json();
      if (!j || !j.collections) { setStatus("error", "That address doesn't look like the Harry's House sync server."); return status; }

      for (const k of Object.keys(COLLS)) {
        const got = j.collections[k];
        if (!got || !Array.isArray(got.items)) continue;
        // Something changed here while we were syncing: leave it and sync again.
        if (localStorage.getItem(k) !== sentRaw[k]) { again = true; continue; }
        let items = got.items;
        localStorage.setItem(CFG.snap + k, JSON.stringify(items));
        if (k === "hh.todos") items = dedupeStarters(items);
        const raw = JSON.stringify(items);
        if (raw !== (localStorage.getItem(k) || "[]")) {
          localStorage.setItem(k, raw);
          // Tell this page too (the apps in frames get a "storage" event by themselves).
          window.dispatchEvent(new CustomEvent("hh-synced", { detail: { key: k } }));
        }
      }
      localStorage.setItem(CFG.last, new Date().toISOString());
      setStatus("ok", "Synced");
    } catch (e) {
      setStatus("offline", "Couldn't reach the sync server. It'll try again when there's signal.");
    } finally {
      busy = false;
    }
    return status;
  }

  function soon() {
    if (!connected()) return;
    clearTimeout(soonTimer);
    soonTimer = setTimeout(syncNow, SOON_MS);
  }

  function makeCode() {
    const b = new Uint8Array(24);
    crypto.getRandomValues(b);
    return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  }

  function connect(url, key) {
    url = String(url || "").trim().replace(/\/+$/, "");
    key = String(key || "").trim();
    if (!/^https:\/\/[^\s/]+/i.test(url)) throw new Error("The Worker address must start with https://");
    if (key.length < 16) throw new Error("The sync code is too short (it needs at least 16 characters).");
    localStorage.setItem(CFG.url, url);
    localStorage.setItem(CFG.key, key);
    return syncNow();
  }

  // Stops syncing on this device. Everything already here stays here.
  function disconnect() {
    [CFG.url, CFG.key, CFG.last].forEach((k) => localStorage.removeItem(k));
    Object.keys(COLLS).forEach((k) => localStorage.removeItem(CFG.snap + k));
    setStatus("off", "Not connected");
  }

  let started = false;
  function start() {
    if (started) return;
    started = true;
    if (connected()) syncNow(); else setStatus("off", "Not connected");
    window.addEventListener("storage", (e) => { if (e.key && COLLS[e.key]) soon(); });
    window.addEventListener("online", soon);
    window.addEventListener("focus", soon);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) soon(); });
    setInterval(() => {
      if (document.hidden || busy || !connected()) return;
      if (Date.now() - lastFull > EVERY_MS || hasLocalChanges()) syncNow();
    }, LOOK_MS);
  }

  window.HHSync = {
    start, syncNow, soon, connect, disconnect, makeCode, connected,
    status: () => status,
    url: () => localStorage.getItem(CFG.url) || "",
    lastSynced: () => localStorage.getItem(CFG.last),
    onStatus(fn) { listeners.push(fn); }
  };
})();
