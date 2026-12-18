// Run with: node --test scripts/check-embeds.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { judge } = require("./check-embeds.js");

const HUB = "https://bystander1995.github.io";
const OTHER = "https://example.com/app/";

test("no headers: embeddable", () => {
  assert.equal(judge({}, OTHER, HUB).embeddable, true);
});
test("X-Frame-Options DENY: blocked", () => {
  const r = judge({ "x-frame-options": "DENY" }, OTHER, HUB);
  assert.equal(r.embeddable, false);
  assert.match(r.fix, /frame-ancestors/);
});
test("SAMEORIGIN is fine for another app on the same github.io site", () => {
  assert.equal(judge({ "x-frame-options": "SAMEORIGIN" }, HUB + "/ai-news-bot/", HUB).embeddable, true);
  assert.equal(judge({ "x-frame-options": "SAMEORIGIN" }, OTHER, HUB).embeddable, false);
});
test("frame-ancestors listing the hub: embeddable, even with XFO", () => {
  const h = { "x-frame-options": "DENY", "content-security-policy": "default-src 'self'; frame-ancestors 'self' " + HUB };
  assert.equal(judge(h, OTHER, HUB).embeddable, true);
});
test("frame-ancestors 'none': blocked", () => {
  assert.equal(judge({ "content-security-policy": "frame-ancestors 'none'" }, OTHER, HUB).embeddable, false);
});
