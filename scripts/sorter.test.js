// Tests for the hub's sorting rules. Run: node --test scripts/*.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const S = require("../apps/inbox/sorter.js");

test("title: first sentence, no filler, capitalised", () => {
  assert.strictEqual(S.title("um so I was thinking a synth that plays chords. It would be fun"), "A synth that plays chords");
  assert.strictEqual(S.title("buy new strings"), "Buy new strings");
  assert.ok(S.title("x ".repeat(80)).length <= 61);
});

test("command: spoken to-do, project and idea", () => {
  assert.deepStrictEqual(S.command("to-do, buy strings"), { kind: "todo", text: "Buy strings" });
  assert.deepStrictEqual(S.command("Todo: call mum"), { kind: "todo", text: "Call mum" });
  assert.deepStrictEqual(S.command("remind me to book the dentist"), { kind: "todo", text: "Book the dentist" });
  assert.deepStrictEqual(S.command("okay new project recipe app"), { kind: "project", text: "Recipe app" });
  assert.deepStrictEqual(S.command("idea: weather bot"), { kind: "idea", text: "Weather bot" });
  assert.strictEqual(S.command("a project about birds"), null);
  assert.strictEqual(S.command("to-do"), null);
});

test("looksLikeTodo", () => {
  assert.ok(S.looksLikeTodo("Buy milk"));
  assert.ok(S.looksLikeTodo("so call the garage"));
  assert.ok(!S.looksLikeTodo("A synth that plays chords"));
});

test("split: only at clear breaks", () => {
  assert.deepStrictEqual(S.split("buy strings and also that synth idea oh and call mum"), ["buy strings", "that synth idea", "call mum"]);
  assert.deepStrictEqual(S.split("line one\nline two"), ["line one", "line two"]);
  assert.deepStrictEqual(S.split("to-do buy milk; project recipe app"), ["to-do buy milk", "project recipe app"]);
  assert.deepStrictEqual(S.split("salt and pepper crisps"), ["salt and pepper crisps"]);
  assert.deepStrictEqual(S.split("I also want a synth"), ["I also want a synth"]);
  assert.deepStrictEqual(S.split("Fix the bike. Also, book a court"), ["Fix the bike", "book a court"]);
});

test("questions and keywords", () => {
  assert.ok(S.isQuestion("what was that synth idea?"));
  assert.ok(S.isQuestion("where's the recipe app"));
  assert.ok(!S.isQuestion("synth"));
  assert.deepStrictEqual(S.keywords("What was that synth idea?"), ["synth"]);
  assert.deepStrictEqual(S.keywords("did I write down the bookings for Brighton?"), ["write", "down", "booking", "brighton"]);
  assert.strictEqual(S.score("A little web synth", ["synth", "web"]), 2);
});
