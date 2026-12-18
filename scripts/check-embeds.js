// Checks every app in apps.json to see whether it allows being shown inside the hub.
// Writes the results to embed-status.json, which the hub reads.
//
// Run it yourself with:  node scripts/check-embeds.js
// A GitHub Action also runs it every week and whenever apps.json changes.
//
// How it works: websites can tell browsers "don't show me inside another page"
// using an X-Frame-Options header or a Content-Security-Policy "frame-ancestors" rule.
// This script reads those headers and says whether the hub is allowed.

"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const HUB_ORIGIN = process.env.HUB_ORIGIN || "https://bystander1995.github.io";

// Pure function so it can be tested: decides from the response headers.
function judge(headers, appUrl, hubOrigin = HUB_ORIGIN) {
  const appOrigin = new URL(appUrl).origin;
  const sameOrigin = appOrigin === hubOrigin;
  const xfo = (headers["x-frame-options"] || "").trim().toUpperCase();
  const csp = headers["content-security-policy"] || "";
  const fa = /frame-ancestors([^;]*)/i.exec(csp);

  // frame-ancestors wins over X-Frame-Options in modern browsers.
  if (fa) {
    const sources = fa[1].trim().split(/\s+/).filter(Boolean);
    const ok = sources.some((s) => {
      const v = s.toLowerCase();
      if (v === "*" || v === "https:") return true;
      if (v === "'self'") return sameOrigin;
      if (v === "'none'") return false;
      return v.replace(/\/$/, "") === hubOrigin.toLowerCase();
    });
    if (ok) return { embeddable: true };
    return {
      embeddable: false,
      reason: "Its Content-Security-Policy says frame-ancestors " + fa[1].trim() + ".",
      fix: "In that app, add " + hubOrigin + " to the frame-ancestors list of its Content-Security-Policy, e.g. frame-ancestors 'self' " + hubOrigin + "."
    };
  }
  if (xfo === "DENY" || (xfo === "SAMEORIGIN" && !sameOrigin)) {
    return {
      embeddable: false,
      reason: "It sends the header X-Frame-Options: " + xfo + ".",
      fix: "In that app, remove the X-Frame-Options header and instead send Content-Security-Policy: frame-ancestors 'self' " + hubOrigin + "."
    };
  }
  return { embeddable: true };
}

async function check(app) {
  if (!/^https:\/\//i.test(app.url)) return { embeddable: true, note: "Part of the hub itself." };
  try {
    const res = await fetch(app.url, { redirect: "follow", headers: { "User-Agent": "harrys-house-embed-check" } });
    const headers = Object.fromEntries(res.headers.entries());
    const verdict = judge(headers, res.url || app.url);
    if (!res.ok) verdict.note = "The app answered with HTTP " + res.status + ".";
    return verdict;
  } catch (e) {
    // Could not reach it: don't block it, just note it.
    return { embeddable: null, note: "Could not reach the app: " + e.message };
  }
}

async function main() {
  const reg = JSON.parse(fs.readFileSync(path.join(ROOT, "apps.json"), "utf8"));
  const out = { checkedAt: new Date().toISOString(), hubOrigin: HUB_ORIGIN, apps: {} };
  for (const app of reg.apps || []) {
    out.apps[app.id] = await check(app);
    const r = out.apps[app.id];
    console.log((r.embeddable === false ? "BLOCKED " : r.embeddable ? "ok      " : "unknown ") + app.id + (r.reason ? "  " + r.reason : "") + (r.note ? "  " + r.note : ""));
    if (r.embeddable === false) console.log("::warning::" + app.name + " blocks embedding. Fix: " + r.fix);
  }
  fs.writeFileSync(path.join(ROOT, "embed-status.json"), JSON.stringify(out, null, 2) + "\n");
}

if (require.main === module) main();
module.exports = { judge };
