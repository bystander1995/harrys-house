"use strict";
/*
  The Inbox's storage: one place where every new idea lands, unsorted.
  Used by the Inbox app and by the hub's big "Add idea" button, so an idea
  added from any screen ends up in the same list.

  Like the to-do list, it is saved in this browser (localStorage) for now,
  so each device has its own inbox. Syncing comes with the Cloudflare set-up.
*/
(function () {
  const KEY = "hh.inbox";

  function read() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(v) ? v.filter((i) => i && typeof i.text === "string" && typeof i.id === "string") : [];
    } catch (e) { return []; }
  }
  function write(items) { localStorage.setItem(KEY, JSON.stringify(items)); }
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function clean(s, max) { return String(s == null ? "" : s).trim().slice(0, max); }

  const HHInbox = {
    // Newest first.
    list: read,

    // Add an idea. `where` is the screen it was added from, e.g. "News tracker";
    // `title` is an optional short title. Returns the new item, or null if the text was empty.
    add(text, where, title) {
      const t = clean(text, 2000);
      if (!t) return null;
      const item = { id: newId(), text: t, createdAt: new Date().toISOString(), where: clean(where, 60) };
      const ti = clean(title, 80);
      if (ti && ti !== t) item.title = ti;
      const items = read();
      items.unshift(item);
      write(items);
      return item;
    },

    remove(id) { write(read().filter((i) => i.id !== id)); },

    // Call fn whenever the inbox changes in another tab or app frame.
    onChange(fn) { window.addEventListener("storage", (e) => { if (e.key === KEY) fn(); }); }
  };

  window.HHInbox = HHInbox;
})();
