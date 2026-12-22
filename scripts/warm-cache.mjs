#!/usr/bin/env node
/**
 * Pre-populates the API cache by requesting every SportsCentral page once.
 *
 * The app's own rate limiter paces upstream calls (Jolpica allows ~500 req/h),
 * so a cold run takes a while; afterwards pages render instantly from cache.
 * Pages that still contain "still being downloaded" sections are re-queued.
 *
 * Usage:  npm run dev   (in another terminal)
 *         node scripts/warm-cache.mjs [baseUrl]
 */

const base = process.argv[2] ?? "http://localhost:3000";
const seeds = [
  "/",
  "/f1",
  "/f1/standings",
  "/f1/standings?view=constructors",
  "/f1/calendar",
  "/f1/results",
  "/f1/results?session=qualifying",
  "/f1/drivers",
  "/f1/teams",
  "/f1/circuits",
  "/f1/records",
  "/search?q=senna",
];

const MAX_VISITS = 6;
const visits = new Map();
const discovered = new Set(seeds);
const queue = [...seeds];
const detail = /href="(\/f1\/(?:drivers|teams|circuits)\/[a-z0-9_-]+)"/g;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

while (queue.length) {
  const path = queue.shift();
  const visit = (visits.get(path) ?? 0) + 1;
  visits.set(path, visit);
  const started = Date.now();
  try {
    const res = await fetch(base + path, { signal: AbortSignal.timeout(10 * 60_000) });
    const html = await res.text();
    const pending = html.includes("still being downloaded");
    console.log(`${res.status}  ${((Date.now() - started) / 1000).toFixed(1).padStart(6)}s  ${path}${pending ? "  (pending, re-queued)" : ""}`);
    if (seeds.includes(path)) {
      for (const m of html.matchAll(detail)) {
        if (!discovered.has(m[1])) {
          discovered.add(m[1]);
          queue.push(m[1]);
        }
      }
    }
    if (pending && visit < MAX_VISITS) {
      queue.push(path);
      if (queue.length === 1) await sleep(30_000);
    }
  } catch (err) {
    console.log(`ERR  ${path}: ${err.message}`);
  }
}
console.log(`Warmed ${discovered.size} pages.`);
