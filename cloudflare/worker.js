/*
  Harry's House sync server (a Cloudflare Worker).

  It keeps one shared copy of the hub's lists (to-dos, Inbox, projects, pins)
  so the phone and the computer see the same things. It never runs on GitHub:
  you paste this file into Cloudflare yourself (see docs/CLOUDFLARE-SETUP.md).

  It needs two things set up in Cloudflare (never in this file):
    - HUB_KV    a KV namespace "binding", where the shared copy is stored
    - SYNC_KEY  a secret: your sync code. Only requests with this code get in.
  Optional:
    - ALLOWED_ORIGIN  the web address allowed to talk to it
                      (default https://bystander1995.github.io)

  How the merge works: every item carries the time it last changed. When two
  devices change the same item, the newest change wins. Deleted items are
  remembered for 60 days so they don't come back from an old device.
*/

const COLLECTIONS = { "hh.todos": "id", "hh.inbox": "id", "hh.projects": "id", "hh.pins": "key" };
const STATE_KEY = "state-v1";
const MAX_BODY = 1024 * 1024;        // 1 MB
const MAX_ITEM = 20 * 1024;          // 20 KB per item
const MAX_ITEMS = 2000;              // per list
const KEEP_DELETED_MS = 60 * 24 * 60 * 60 * 1000;

function validTime(t) {
  return typeof t === "string" && t.length <= 40 && !isNaN(Date.parse(t));
}
function validId(id) {
  return typeof id === "string" && id.length > 0 && id.length <= 120;
}

// Merges one device's changes into the stored state. Returns { state, changed, out }.
// Exported so the tests can check it without Cloudflare.
export function merge(state, collections, now) {
  state = state && typeof state === "object" && state.collections ? state : { collections: {} };
  const nowMs = typeof now === "number" ? now : Date.now();
  let changed = false;
  const out = {};

  for (const name of Object.keys(COLLECTIONS)) {
    const store = state.collections[name] || (state.collections[name] = { items: {}, order: { ids: [], updatedAt: "" } });
    const incoming = collections && collections[name];

    if (incoming && Array.isArray(incoming.changes)) {
      for (const c of incoming.changes.slice(0, MAX_ITEMS)) {
        if (!c || !validId(c.id) || !validTime(c.updatedAt)) continue;
        const have = store.items[c.id];
        if (have && Date.parse(have.updatedAt) >= Date.parse(c.updatedAt)) continue;   // ours is newer
        if (c.deleted) {
          store.items[c.id] = { deleted: true, updatedAt: c.updatedAt };
        } else {
          if (!c.data || typeof c.data !== "object" || Array.isArray(c.data)) continue;
          if (JSON.stringify(c.data).length > MAX_ITEM) continue;
          store.items[c.id] = { data: c.data, updatedAt: c.updatedAt };
        }
        changed = true;
      }
    }

    const order = incoming && incoming.order;
    if (order && Array.isArray(order.ids) && validTime(order.updatedAt) &&
        (!store.order.updatedAt || Date.parse(order.updatedAt) > Date.parse(store.order.updatedAt))) {
      store.order = { ids: order.ids.filter(validId).slice(0, MAX_ITEMS), updatedAt: order.updatedAt };
      changed = true;
    }

    // Forget deletions older than 60 days.
    for (const [id, it] of Object.entries(store.items)) {
      if (it.deleted && nowMs - Date.parse(it.updatedAt) > KEEP_DELETED_MS) { delete store.items[id]; changed = true; }
    }

    // Build the list in order: items in the saved order first, any others (newest first) at the top.
    const live = Object.entries(store.items).filter(([, it]) => !it.deleted);
    const inOrder = new Set(store.order.ids);
    const extra = live.filter(([id]) => !inOrder.has(id))
      .sort((a, b) => Date.parse(b[1].updatedAt) - Date.parse(a[1].updatedAt));
    const byId = new Map(live);
    const items = extra.map(([, it]) => it.data);
    for (const id of store.order.ids) { const it = byId.get(id); if (it) items.push(it.data); }
    out[name] = { items };
  }
  return { state, changed, out };
}

function sameCode(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || !b) return false;
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

function headers(origin, env) {
  const allowed = (env.ALLOWED_ORIGIN || "https://bystander1995.github.io").trim();
  const h = { "Content-Type": "application/json", "Cache-Control": "no-store", "Vary": "Origin" };
  if (origin === allowed) {
    h["Access-Control-Allow-Origin"] = allowed;
    h["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    h["Access-Control-Allow-Headers"] = "Authorization, Content-Type";
    h["Access-Control-Max-Age"] = "86400";
  }
  return h;
}

function reply(body, status, origin, env) {
  return new Response(JSON.stringify(body), { status, headers: headers(origin, env) });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const url = new URL(request.url);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: headers(origin, env) });
    if (url.pathname === "/" && request.method === "GET") return reply({ ok: true, app: "harrys-house-sync" }, 200, origin, env);
    if (url.pathname !== "/sync" || request.method !== "POST") return reply({ error: "not found" }, 404, origin, env);

    if (!env.HUB_KV || !env.SYNC_KEY) return reply({ error: "not set up: add HUB_KV and SYNC_KEY" }, 500, origin, env);
    const auth = request.headers.get("Authorization") || "";
    if (!sameCode(auth.replace(/^Bearer\s+/i, ""), env.SYNC_KEY)) return reply({ error: "wrong sync code" }, 401, origin, env);

    const text = await request.text();
    if (text.length > MAX_BODY) return reply({ error: "too big" }, 413, origin, env);
    let body;
    try { body = JSON.parse(text); } catch (e) { return reply({ error: "bad request" }, 400, origin, env); }

    const state = await env.HUB_KV.get(STATE_KEY, "json");
    const result = merge(state, body && body.collections, Date.now());
    // Only write when something changed: the free plan allows about 1,000 writes a day.
    if (result.changed) await env.HUB_KV.put(STATE_KEY, JSON.stringify(result.state));
    return reply({ ok: true, serverTime: new Date().toISOString(), collections: result.out }, 200, origin, env);
  }
};
