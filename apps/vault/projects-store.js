"use strict";
/*
  The Projects list's storage, shared by the Vault (Projects tab and
  "Turn into a project") and the Inbox ("→ Project").

  Like the to-do list, it's saved in this browser (localStorage) for now, so
  each device has its own projects. Backup & restore in the hub menu covers it,
  and syncing comes with the Cloudflare set-up.
*/
(function () {
  const KEY = "hh.projects";
  const STATUSES = ["Not started", "In progress", "Paused", "Done"];

  function read() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(v) ? v.filter((p) => p && typeof p.name === "string" && typeof p.id === "string") : [];
    } catch (e) { return []; }
  }
  function write(items) { localStorage.setItem(KEY, JSON.stringify(items)); }
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function clean(s, max) { return String(s == null ? "" : s).trim().slice(0, max); }

  const HHProjects = {
    STATUSES,

    // Newest first.
    list: read,

    // Is there already a project made from this source (e.g. "idea-5")?
    findFrom(key) { return key ? read().find((p) => p.from && p.from.key === key) || null : null; },

    // Create a project. `from` says where it came from, e.g. { type: "idea", key: "idea-5", label: "Idea #5" }.
    // Returns { added: true, item } or { added: false, reason: "empty" | "duplicate", item }.
    add(name, notes, from) {
      const n = clean(name, 120);
      if (!n) return { added: false, reason: "empty" };
      const dup = from && HHProjects.findFrom(from.key);
      if (dup) return { added: false, reason: "duplicate", item: dup };
      const item = {
        id: newId(), name: n, notes: clean(notes, 2000), status: "Not started", createdAt: new Date().toISOString(),
        from: from ? { type: clean(from.type, 20), key: clean(from.key, 80), label: clean(from.label, 80) } : null
      };
      const items = read();
      items.unshift(item);
      write(items);
      return { added: true, item };
    },

    update(id, patch) {
      const items = read();
      const p = items.find((i) => i.id === id);
      if (!p) return;
      if ("name" in patch) { const n = clean(patch.name, 120); if (n) p.name = n; }
      if ("notes" in patch) p.notes = clean(patch.notes, 2000);
      if ("status" in patch && STATUSES.includes(patch.status)) p.status = patch.status;
      write(items);
    },

    remove(id) { write(read().filter((i) => i.id !== id)); },

    // Call fn whenever projects change in another tab or app frame.
    onChange(fn) { window.addEventListener("storage", (e) => { if (e.key === KEY) fn(); }); }
  };

  window.HHProjects = HHProjects;
})();
