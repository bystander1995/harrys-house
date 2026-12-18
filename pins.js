"use strict";
/*
  Pinned favourites, shared by the hub's home screen and the Vault.
  A pin remembers what it points at, so the home screen can link straight to it:
    { key: "idea:5", label: "Scrapers & alerts", kind: "Project idea",
      vault: { tab: "ideas", q: "Scrapers & alerts" } }   (opens the Vault, searched)
    { key: "app:news", label: "News tracker", kind: "App", hub: "news" }  (opens a hub app)
    { key: "gh:recipes", label: "recipes", kind: "GitHub app", url: "https://…" }
  Saved on this device (localStorage), so Backup & restore covers it.
*/
(function () {
  const KEY = "hh.pins";
  const clean = (s, max) => String(s == null ? "" : s).trim().slice(0, max);

  function read() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(v) ? v.filter((p) => p && typeof p.key === "string" && typeof p.label === "string") : [];
    } catch (e) { return []; }
  }
  function write(items) { localStorage.setItem(KEY, JSON.stringify(items)); }

  const HHPins = {
    list: read,
    has(key) { return read().some((p) => p.key === key); },

    // Pin it if it isn't pinned, unpin it if it is. Returns true if it's now pinned.
    toggle(pin) {
      const items = read();
      const i = items.findIndex((p) => p.key === pin.key);
      if (i >= 0) { items.splice(i, 1); write(items); return false; }
      const p = { key: clean(pin.key, 120), label: clean(pin.label, 120), kind: clean(pin.kind, 40) };
      if (pin.vault) p.vault = { tab: clean(pin.vault.tab, 20), q: clean(pin.vault.q, 120) };
      if (pin.hub) p.hub = clean(pin.hub, 40);
      if (pin.url && /^https:\/\//i.test(pin.url)) p.url = pin.url;
      items.push(p);
      write(items);
      return true;
    },

    remove(key) { write(read().filter((p) => p.key !== key)); },

    onChange(fn) { window.addEventListener("storage", (e) => { if (e.key === KEY) fn(); }); }
  };

  window.HHPins = HHPins;
})();
