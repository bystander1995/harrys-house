// Tests for the Cloudflare sync Worker (cloudflare/worker.js), with a pretend KV store.
// Run: node --test scripts/*.test.*
import test from "node:test";
import assert from "node:assert/strict";
import worker, { merge } from "../cloudflare/worker.js";

const T = (m) => new Date(Date.UTC(2026, 11, 18, 12, m)).toISOString();
const ORIGIN = "https://bystander1995.github.io";

function fakeEnv() {
  const store = new Map();
  let writes = 0;
  return {
    SYNC_KEY: "a-long-test-sync-code-123",
    HUB_KV: {
      async get(k, type) { const v = store.get(k); return v == null ? null : type === "json" ? JSON.parse(v) : v; },
      async put(k, v) { writes++; store.set(k, v); }
    },
    get writes() { return writes; }
  };
}
function call(env, body, code = env.SYNC_KEY) {
  return worker.fetch(new Request("https://x.workers.dev/sync", {
    method: "POST", headers: { Origin: ORIGIN, Authorization: "Bearer " + code, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  }), env);
}

test("newest change wins, and deletions stick", () => {
  let { state } = merge(null, { "hh.todos": { changes: [{ id: "a", data: { id: "a", text: "old" }, updatedAt: T(1) }] } });
  ({ state } = merge(state, { "hh.todos": { changes: [{ id: "a", data: { id: "a", text: "stale" }, updatedAt: T(0) }] } }));
  let r = merge(state, {});
  assert.equal(r.out["hh.todos"].items[0].text, "old");
  r = merge(r.state, { "hh.todos": { changes: [{ id: "a", deleted: true, updatedAt: T(2) }] } });
  assert.equal(r.out["hh.todos"].items.length, 0);
  // An old device sending the item again (with an older time) doesn't bring it back.
  r = merge(r.state, { "hh.todos": { changes: [{ id: "a", data: { id: "a", text: "zombie" }, updatedAt: T(1) }] } });
  assert.equal(r.out["hh.todos"].items.length, 0);
});

test("two devices adding different things keeps both, in order", () => {
  let r = merge(null, { "hh.inbox": { changes: [{ id: "p", data: { id: "p" }, updatedAt: T(1) }], order: { ids: ["p"], updatedAt: T(1) } } });
  r = merge(r.state, { "hh.inbox": { changes: [{ id: "c", data: { id: "c" }, updatedAt: T(2) }], order: { ids: ["c"], updatedAt: T(2) } } });
  assert.deepEqual(r.out["hh.inbox"].items.map((i) => i.id), ["p", "c"]);
});

test("a first sync (sent as 'old') doesn't overwrite newer server copies", () => {
  let r = merge(null, { "hh.todos": { changes: [{ id: "a", data: { id: "a", text: "edited on computer" }, updatedAt: T(5) }], order: { ids: ["a"], updatedAt: T(5) } } });
  const epoch = "1970-01-01T00:00:00.000Z";
  r = merge(r.state, { "hh.todos": { changes: [{ id: "a", data: { id: "a", text: "phone copy" }, updatedAt: epoch }, { id: "b", data: { id: "b", text: "phone only" }, updatedAt: epoch }], order: { ids: ["a", "b"], updatedAt: epoch } } });
  assert.deepEqual(r.out["hh.todos"].items.map((i) => i.text), ["phone only", "edited on computer"]);
});

test("bad input is ignored", () => {
  const r = merge(null, { "hh.todos": { changes: [{ id: "", data: {}, updatedAt: T(1) }, { id: "x", data: [1], updatedAt: T(1) }, { id: "y", data: {}, updatedAt: "nope" }] }, "evil": { changes: [{ id: "z", data: {}, updatedAt: T(1) }] } });
  assert.equal(r.out["hh.todos"].items.length, 0);
  assert.equal(r.out.evil, undefined);
});

test("old deletions are forgotten after 60 days", () => {
  let r = merge(null, { "hh.pins": { changes: [{ id: "k", deleted: true, updatedAt: T(0) }] } });
  r = merge(r.state, {}, Date.parse(T(0)) + 61 * 864e5);
  assert.equal(r.state.collections["hh.pins"].items.k, undefined);
});

test("the Worker needs the right sync code, and only writes when something changed", async () => {
  const env = fakeEnv();
  assert.equal((await call(env, {}, "wrong")).status, 401);
  let res = await call(env, { collections: { "hh.todos": { changes: [{ id: "a", data: { id: "a", text: "hi" }, updatedAt: T(1) }] } } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), ORIGIN);
  assert.equal((await res.json()).collections["hh.todos"].items[0].text, "hi");
  assert.equal(env.writes, 1);
  res = await call(env, { collections: {} });
  assert.equal((await res.json()).collections["hh.todos"].items.length, 1);
  assert.equal(env.writes, 1);
});

test("other websites don't get permission to read it", async () => {
  const env = fakeEnv();
  const res = await worker.fetch(new Request("https://x.workers.dev/sync", { method: "OPTIONS", headers: { Origin: "https://evil.example" } }), env);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), null);
});
