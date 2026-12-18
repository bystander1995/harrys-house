"use strict";
/*
  Lets the hub open and work with no signal.

  It keeps a copy of the hub's own files on the phone. When there's signal it
  always fetches the latest version first (so updates show straight away) and
  refreshes the copy. With no signal, or if the network takes too long, it
  uses the copy instead.

  Apps on other addresses (like the News tracker) aren't covered: they need
  signal. Bump VERSION only if the list of files below changes a lot.
*/
const VERSION = "hh-v5";
const WAIT_MS = 4000;   // how long to wait for the network before using the copy

const FILES = [
  "./", "index.html", "hub.css", "hub.js", "backup.js", "sync.js", "pins.js", "house.css", "apps.json", "embed-status.json",
  "manifest.json", "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png",
  "apps/inbox/", "apps/inbox/index.html", "apps/inbox/inbox.css", "apps/inbox/inbox.js", "apps/inbox/store.js", "apps/inbox/sorter.js", "apps/inbox/capture.js",
  "apps/todo/", "apps/todo/index.html", "apps/todo/todo.css", "apps/todo/todo.js", "apps/todo/store.js", "apps/todo/starter.json",
  "apps/vault/", "apps/vault/index.html", "apps/vault/vault.css", "apps/vault/vault.js", "apps/vault/projects-store.js",
  "apps/vault/ideas.json", "apps/vault/toolkit.json", "apps/vault/upgrades.json"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) =>
    // One missing file shouldn't stop the rest being saved.
    Promise.all(FILES.map((f) => c.add(new Request(f, { cache: "no-cache" })).catch(() => {})))
  ).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((n) => n.startsWith("hh-") && n !== VERSION).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // Only the hub's own files; everything else goes straight to the network.
  if (req.method !== "GET" || url.origin !== location.origin || !url.pathname.startsWith(new URL("./", location).pathname)) return;
  e.respondWith(networkFirst(req));
});

async function networkFirst(req) {
  const cache = await caches.open(VERSION);
  const fromNetwork = fetch(req, { cache: "no-cache" }).then((res) => {
    if (res.ok) cache.put(req, res.clone());
    return res;
  });
  fromNetwork.catch(() => {});   // handled below; avoids a console warning
  const timeout = new Promise((resolve) => setTimeout(resolve, WAIT_MS, null));
  try {
    const res = await Promise.race([fromNetwork, timeout]);
    if (res) return res;
  } catch (err) { /* no signal */ }
  const copy = await cache.match(req, { ignoreSearch: true });
  if (copy) return copy;
  return fromNetwork;   // nothing saved yet: keep waiting for the network
}
