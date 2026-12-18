"use strict";
/*
  Saving a new idea, used by the hub's Add idea box and the Inbox's own box.
  Uses the sorting rules in sorter.js:
    1. Splits a ramble into separate items ("…and also…", new lines, ";").
    2. Files spoken commands: "to-do, buy strings" goes to To-do,
       "project recipe app" goes to Projects. Everything else goes to the Inbox,
       with a short title.
  Returns what was saved, with undo() to take it all back.
  Needs store.js (Inbox), and works with ../todo/store.js and
  ../vault/projects-store.js when they're loaded too.
*/
(function () {
  const S = () => window.HHSorter;

  function save(text, where) {
    const saved = [];
    const raw = String(text || "").trim();
    if (!raw) return { saved, undo() {}, summary: "" };
    const parts = S() ? S().split(raw) : [raw];
    for (const part of parts) {
      const cmd = S() ? S().command(part) : null;
      if (cmd && cmd.kind === "todo" && window.HHTodo) {
        const r = window.HHTodo.add(cmd.text, { type: "inbox", key: "capture-" + Date.now() + "-" + saved.length, label: "Add idea" });
        if (r.added) saved.push({ kind: "todo", id: r.item.id, label: cmd.text });
        continue;
      }
      if (cmd && cmd.kind === "project" && window.HHProjects) {
        const name = S().title(cmd.text);
        const r = window.HHProjects.add(name, cmd.text === name ? "" : cmd.text, null);
        if (r.added) saved.push({ kind: "project", id: r.item.id, label: name });
        continue;
      }
      const body = cmd ? cmd.text : part;
      const item = window.HHInbox.add(body, where, S() ? S().title(body) : "");
      if (item) saved.push({ kind: "inbox", id: item.id, label: item.title || item.text });
    }
    return {
      saved,
      summary: summarise(saved),
      undo() {
        for (const s of saved) {
          if (s.kind === "todo" && window.HHTodo) window.HHTodo.remove(s.id);
          else if (s.kind === "project" && window.HHProjects) window.HHProjects.remove(s.id);
          else window.HHInbox.remove(s.id);
        }
      }
    };
  }

  // e.g. "Saved to Inbox", "Saved to To-do", "Saved 3: 2 to Inbox, 1 to To-do"
  function summarise(saved) {
    if (!saved.length) return "";
    const names = { inbox: "Inbox", todo: "To-do", project: "Projects" };
    const counts = {};
    for (const s of saved) counts[s.kind] = (counts[s.kind] || 0) + 1;
    const kinds = Object.keys(counts);
    if (saved.length === 1) return "Saved to " + names[kinds[0]];
    if (kinds.length === 1) return "Saved " + saved.length + " to " + names[kinds[0]];
    return "Saved " + saved.length + ": " + kinds.map((k) => counts[k] + " to " + names[k]).join(", ");
  }

  window.HHCapture = { save };
})();
