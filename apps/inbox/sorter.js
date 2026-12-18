"use strict";
/*
  The hub's "sorting rules": simple, free, private and offline (no AI).
  Used by the hub's Add idea box, the Inbox and the search box.

  - title(text):    a short title from the first line or sentence
  - command(text):  spoken commands, e.g. "to-do, buy strings" or "project synth app"
  - looksLikeTodo:  "buy…", "call…", "book…" and so on look like to-dos
  - split(text):    one ramble into separate items, at new lines, ";", bullets,
                    "and also", "oh and", "another thing"…
  - isQuestion / keywords: turn "what was that synth idea?" into search words

  These are rules, not AI, so they're rough. Upgrades #42 to #44 in the Vault
  are the AI options to review later.
*/
(function (root) {
  const FILLER = /^(?:um+|uh+|erm+|so|okay|ok|right|like|well|hey|i think|i was thinking(?: that)?|i reckon|maybe|what if|it would be (?:cool|good|nice) to|we could|i could|i should|i want to|i'd like to)\b[\s,.:-]*/i;

  function stripFiller(s) {
    let t = String(s || "").trim();
    for (let i = 0; i < 6; i++) {
      const next = t.replace(FILLER, "");
      if (next === t) break;
      t = next.trim();
    }
    return t;
  }

  const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

  // A short title: the first line or sentence, without filler, at most 60 characters.
  function title(text) {
    let t = String(text || "").trim().split(/\n/)[0];
    const end = t.search(/[.!?](\s|$)/);
    if (end > 0) t = t.slice(0, end);
    t = stripFiller(t).replace(/[\s,;:.!?-]+$/, "");
    if (t.length > 60) {
      const cut = t.slice(0, 60);
      t = cut.slice(0, cut.lastIndexOf(" ") > 30 ? cut.lastIndexOf(" ") : 60) + "…";
    }
    return cap(t) || cap(String(text || "").trim().slice(0, 60));
  }

  // Spoken commands at the start: returns { kind: "todo" | "project" | "idea", text } or null.
  const COMMANDS = [
    ["todo", /^(?:add (?:a )?)?(?:to[\s-]?do|task|reminder|remind me to)\b[\s,:.-]*/i],
    ["project", /^(?:new project|start (?:a )?project|project)\b[\s,:.-]*/i],
    ["idea", /^(?:new idea|idea|note)\b[\s,:.-]*/i]
  ];
  function command(text) {
    const t = stripFiller(text);
    for (const [kind, re] of COMMANDS) {
      const m = t.match(re);
      if (m && t.length > m[0].length) return { kind, text: cap(t.slice(m[0].length).trim()) };
    }
    return null;
  }

  const TODO_VERBS = /^(?:buy|get|call|ring|phone|text|email|message|book|pay|fix|pick up|collect|send|order|renew|cancel|clean|tidy|sort out|post|return|check|reply|chase|print|charge|wash|cook|make an appointment|sign up)\b/i;
  function looksLikeTodo(text) { return TODO_VERBS.test(stripFiller(text)); }

  // One ramble into separate items. Only splits where it's clearly a new item.
  const SPLITTERS = /\n+|;\s*|(?:^|\s)[-•*]\s+|[,.]?\s+(?:and also|oh and|another thing(?: is)?|next thing(?: is)?|one more thing)\b[,:]?\s*|[,.;]\s*(?:also|plus|and then)\b[,:]?\s*/i;
  function split(text) {
    const parts = String(text || "").split(new RegExp(SPLITTERS.source, "gi"))
      .map((p) => (p || "").trim().replace(/^[,.;:-]+\s*/, "").replace(/[,;:-]+$/, "").trim())
      .filter((p) => p.replace(/[^a-z0-9]/gi, "").length >= 2);
    return parts.length ? parts : [String(text || "").trim()];
  }

  // Questions, for the search box.
  const QUESTION = /^(?:what|whats|what's|where|wheres|where's|when|which|who|how|why|did|do|does|have|has|is|was|were|can|could|find|show me|remind me what)\b|\?\s*$/i;
  function isQuestion(q) { return QUESTION.test(String(q || "").trim()); }

  const STOP = new Set(("a an the and or but of to in on at for with from by about into over that this these those it its " +
    "i me my mine we our you your he she they them his her their what whats where wheres when which who how why " +
    "did do does done have has had is was were be been am are can could would should will shall " +
    "find show tell remind again thing things stuff one ones something anything idea ideas note notes " +
    "there here then than so just really very some any all").split(" "));
  // Simple word endings, so "synths" finds "synth" and "booking" finds "book".
  function stem(w) {
    return w.replace(/(?:ing|ed|es|s)$/, (m) => (w.length - m.length >= 3 ? "" : m));
  }
  function keywords(q) {
    return [...new Set(String(q || "").toLowerCase().replace(/[^a-z0-9\s'-]/g, " ").split(/\s+/)
      .map((w) => w.replace(/^'+|'+$/g, "").replace(/'s$/, ""))
      .filter((w) => w.length >= 2 && !STOP.has(w))
      .map(stem))];
  }
  // How well a piece of text matches the keywords (0 = not at all).
  function score(text, words) {
    const hay = String(text || "").toLowerCase();
    return words.reduce((n, w) => n + (hay.includes(w) ? 1 : 0), 0);
  }

  const HHSorter = { title, command, looksLikeTodo, split, isQuestion, keywords, score, stripFiller };
  if (typeof module !== "undefined" && module.exports) module.exports = HHSorter;
  else root.HHSorter = HHSorter;
})(this);
