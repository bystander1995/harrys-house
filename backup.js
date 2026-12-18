"use strict";
/*
  One backup for the whole hub.
  Everything the hub saves on this device lives in localStorage under names
  starting "hh." (to-dos, Inbox, settings). A backup downloads all of them as
  one file; Restore puts them back. Older to-do-only backups still restore.
*/
(function () {
  const PREFIX = "hh.";
  const LAST_KEY = "hh.lastBackup";        // when you last backed up (not itself backed up)
  const REMIND_DAYS = 7;

  function keys() {
    const out = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX) && k !== LAST_KEY) out.push(k);
    }
    return out.sort();
  }

  function count(key) {
    try { const v = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(v) ? v.length : 0; }
    catch (e) { return 0; }
  }

  const HHBackup = {
    // A short summary, e.g. "12 to-dos, 3 Inbox ideas and 2 projects".
    summary() { return count("hh.todos") + " to-dos, " + count("hh.inbox") + " Inbox ideas and " + count("hh.projects") + " projects"; },

    hasData() { return count("hh.todos") + count("hh.inbox") + count("hh.projects") > 0; },

    lastBackup() { const v = localStorage.getItem(LAST_KEY); return v ? new Date(v) : null; },

    // Days since the last backup, or null if never.
    daysSince() {
      const d = HHBackup.lastBackup();
      return d && !isNaN(d) ? Math.floor((Date.now() - d) / 86400000) : null;
    },

    needsReminder() {
      if (!HHBackup.hasData()) return false;
      const days = HHBackup.daysSince();
      return days === null || days >= REMIND_DAYS;
    },

    download() {
      const data = {};
      for (const k of keys()) data[k] = localStorage.getItem(k);
      const now = new Date();
      const file = { app: "harrys-house-backup", version: 1, savedAt: now.toISOString(), data };
      const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "harrys-house-backup-" + now.toISOString().slice(0, 10) + ".json";
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      localStorage.setItem(LAST_KEY, now.toISOString());
    },

    // Reads a backup file's text. Returns { savedAt, apply() } or throws if it isn't a backup.
    read(text) {
      const j = JSON.parse(text);
      if (j && j.app === "harrys-house-backup" && j.data && typeof j.data === "object") {
        const entries = Object.entries(j.data).filter(([k, v]) => k.startsWith(PREFIX) && k !== LAST_KEY && typeof v === "string");
        return {
          savedAt: j.savedAt,
          apply() {
            for (const k of keys()) localStorage.removeItem(k);
            for (const [k, v] of entries) localStorage.setItem(k, v);
          }
        };
      }
      // An older backup from the To-do app on its own.
      if (j && (j.app === "harrys-house-todo" || Array.isArray(j)) ) {
        const items = (Array.isArray(j) ? j : j.items || []).filter((t) => t && typeof t.text === "string" && typeof t.id === "string");
        return { savedAt: j.savedAt, todoOnly: true, apply() { localStorage.setItem("hh.todos", JSON.stringify(items)); } };
      }
      throw new Error("Not a Harry's House backup");
    }
  };

  window.HHBackup = HHBackup;
})();
