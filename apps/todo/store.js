"use strict";
/*
  The to-do list's storage, shared by the To-do app and the Vault app
  (so "Add to to-do" on an idea or tool lands in the same list).

  For now the list is saved in this browser (localStorage), so each device has
  its own list. Use Backup / Restore in the To-do app to move it between devices.
  Syncing across devices comes with the Cloudflare set-up task.
*/
(function () {
  const KEY = "hh.todos";
  const SEEDED_KEY = "hh.todos.seeded";

  function read() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(v) ? v.filter((t) => t && typeof t.text === "string") : [];
    } catch (e) { return []; }
  }
  function write(items) {
    localStorage.setItem(KEY, JSON.stringify(items));
  }
  function newId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function clean(s, max) { return String(s == null ? "" : s).trim().slice(0, max); }

  const HHTodo = {
    list: read,

    // Add a task. `from` says where it came from, e.g. { type: "idea", key: "idea-5", label: "Idea #5" }.
    // Returns { added: true, item } or { added: false, reason: "duplicate", item }.
    add(text, from) {
      const items = read();
      const t = clean(text, 300);
      if (!t) return { added: false, reason: "empty" };
      if (from && from.key) {
        const dup = items.find((i) => i.from && i.from.key === from.key && !i.done);
        if (dup) return { added: false, reason: "duplicate", item: dup };
      }
      const item = {
        id: newId(), text: t, done: false, createdAt: new Date().toISOString(), doneAt: null,
        from: from ? { type: clean(from.type, 20), key: clean(from.key, 80), label: clean(from.label, 80), link: /^https:\/\//i.test(from.link || "") ? from.link : "" } : null
      };
      items.unshift(item);
      write(items);
      return { added: true, item };
    },

    update(id, patch) {
      const items = read();
      const it = items.find((i) => i.id === id);
      if (!it) return;
      if ("text" in patch) { const t = clean(patch.text, 300); if (t) it.text = t; }
      if ("done" in patch) { it.done = !!patch.done; it.doneAt = it.done ? new Date().toISOString() : null; }
      write(items);
    },

    remove(id) { write(read().filter((i) => i.id !== id)); },

    // Swap two tasks' places (used by the up/down arrows).
    swap(idA, idB) {
      const items = read();
      const i = items.findIndex((x) => x.id === idA);
      const j = items.findIndex((x) => x.id === idB);
      if (i < 0 || j < 0) return;
      [items[i], items[j]] = [items[j], items[i]];
      write(items);
    },

    clearDone() { write(read().filter((i) => !i.done)); },

    replaceAll(items) {
      if (!Array.isArray(items)) throw new Error("Not a to-do backup");
      write(items.filter((t) => t && typeof t.text === "string" && typeof t.id === "string"));
    },

    // Adds the starter tasks from starter.json once per device.
    async seed(url) {
      if (localStorage.getItem(SEEDED_KEY)) return;
      try {
        const r = await fetch(url, { cache: "no-cache" });
        const j = await r.json();
        const items = read();
        for (const s of (j.items || []).slice().reverse()) {
          const key = "starter-" + clean(s.key, 60);
          if (!items.some((i) => i.from && i.from.key === key)) {
            items.unshift({ id: newId(), text: clean(s.text, 300), done: false, createdAt: new Date().toISOString(), doneAt: null,
              from: { type: "starter", key, label: clean(s.label || "Starter", 80), link: "" } });
          }
        }
        write(items);
        localStorage.setItem(SEEDED_KEY, "1");
      } catch (e) { /* try again next time */ }
    },

    // Call fn whenever the list changes in another tab or app frame.
    onChange(fn) { window.addEventListener("storage", (e) => { if (e.key === KEY) fn(); }); }
  };

  window.HHTodo = HHTodo;
})();
