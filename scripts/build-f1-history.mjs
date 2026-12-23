#!/usr/bin/env node
/**
 * Builds src/sports/f1/history/f1-history.json: a snapshot of every completed
 * Formula 1 season from Jolpica-F1 (champions, constructors' standings, podiums,
 * poles, fastest laps, and the driver/constructor/circuit directories).
 *
 * Finished seasons never change, so the app reads them from this file instead of
 * calling the rate-limited API (~500 requests/hour). Only seasons newer than the
 * snapshot are fetched live. Re-run after each season ends.
 *
 * Usage:  node scripts/build-f1-history.mjs [throughSeason] [--fresh]
 *   throughSeason  last season to include (default: last completed season)
 *   --fresh        ignore responses already in the app's .cache/api directory
 *
 * A cold run makes ~210 requests and takes about 25 minutes.
 */

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "src", "sports", "f1", "history", "f1-history.json");
const CACHE_DIR = path.join(ROOT, ".cache", "api");
const BASE = "https://api.jolpi.ca/ergast/f1";
const PAGE = 100;
const FIRST_SEASON = 1950;
const FIRST_CONSTRUCTORS_SEASON = 1958;
const USER_AGENT = `SportsCentral-history/0.1 (${process.env.SPORTSCENTRAL_CONTACT ?? "sportscentral-dev"})`;

const args = process.argv.slice(2);
const fresh = args.includes("--fresh");
const throughArg = args.find((a) => /^\d{4}$/.test(a));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Token bucket matching the app: burst of 4, then one request every 7.5 s.
const bucket = { tokens: 4, last: Date.now(), burst: 4, refillMs: 7_500 };
async function takeToken() {
  const now = Date.now();
  bucket.tokens = Math.min(bucket.burst, bucket.tokens + (now - bucket.last) / bucket.refillMs);
  bucket.last = now;
  if (bucket.tokens < 1) {
    await sleep((1 - bucket.tokens) * bucket.refillMs);
    bucket.tokens = 1;
    bucket.last = Date.now();
  }
  bucket.tokens -= 1;
}

let network = 0;
let fromCache = 0;
/** Cache entries fetched after this time are complete for the snapshot's seasons. */
let cacheValidAfter = Infinity;

async function readAppCache(key) {
  if (fresh) return null;
  try {
    const file = path.join(CACHE_DIR, createHash("sha1").update(key).digest("hex") + ".json");
    const entry = JSON.parse(await readFile(file, "utf8"));
    if (entry?.body?.MRData && new Date(entry.fetchedAt).getTime() > cacheValidAfter) return entry.body.MRData;
  } catch {
    // not cached
  }
  return null;
}

/** GET one Jolpica endpoint. Keys match the app's cache so earlier responses are reused. */
async function get(endpoint, query = {}, { useCache = true } = {}) {
  const qs = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])).toString();
  if (useCache) {
    const cached = await readAppCache(`jolpica:${endpoint}?${qs}`);
    if (cached) {
      fromCache++;
      return cached;
    }
  }
  const url = `${BASE}/${endpoint}.json${qs ? `?${qs}` : ""}`;
  for (let attempt = 1; attempt <= 6; attempt++) {
    await takeToken();
    network++;
    try {
      const res = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" }, signal: AbortSignal.timeout(30_000) });
      const text = await res.text();
      if (res.status === 429 || res.status >= 500 || !text.trim()) {
        const retryAfter = Number(res.headers.get("retry-after"));
        const wait = retryAfter > 0 ? retryAfter * 1000 : 15_000 * attempt;
        console.warn(`  ${res.status} on ${endpoint}; waiting ${Math.round(wait / 1000)}s`);
        await sleep(wait);
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return JSON.parse(text).MRData;
    } catch (err) {
      if (attempt === 6) throw err;
      console.warn(`  ${err.message}; retrying`);
      await sleep(5_000 * attempt);
    }
  }
  throw new Error(`Jolpica kept failing for ${endpoint}`);
}

async function allPages(endpoint, pick) {
  const first = await get(endpoint, { limit: PAGE, offset: 0 });
  const out = [...pick(first)];
  for (let offset = PAGE; offset < Number(first.total); offset += PAGE) out.push(...pick(await get(endpoint, { limit: PAGE, offset })));
  return out;
}

const races = (d) => d.RaceTable?.Races ?? [];
const progress = (label) => console.log(`${label}  (${network} requests, ${fromCache} from cache)`);

// ---------------------------------------------------------------------------

const current = await get("current", { limit: PAGE }, { useCache: false });
const currentSeason = Number(current.RaceTable.season);
const today = new Date().toISOString().slice(0, 10);
const currentDone = races(current).length > 0 && races(current).every((r) => r.date < today);
const through = throughArg ? Number(throughArg) : currentDone ? currentSeason : currentSeason - 1;

const finalSchedule = through === currentSeason ? current : await get(String(through), { limit: PAGE });
const finalRaceDate = races(finalSchedule).at(-1)?.date;
if (!finalRaceDate || finalRaceDate >= today) throw new Error(`Season ${through} has not finished yet`);
// Cached responses older than the day after the final race could be missing its results.
cacheValidAfter = new Date(`${finalRaceDate}T00:00:00Z`).getTime() + 24 * 3600_000;
console.log(`Building F1 history snapshot for ${FIRST_SEASON}-${through}`);

const inRange = (season) => Number(season) <= through;

// Drivers' champions: one request per season.
const driverChampions = [];
for (let s = FIRST_SEASON; s <= through; s++) {
  const st = (await get(`${s}/driverStandings/1`)).StandingsTable?.StandingsLists[0]?.DriverStandings?.[0];
  if (!st) throw new Error(`No drivers' champion for ${s}`);
  driverChampions.push([s, st.Driver.driverId, st.Constructors.at(-1)?.constructorId ?? null, Number(st.points), Number(st.wins)]);
}
progress("Drivers' champions done");

// Final constructors' standings: one request per season.
const constructorStandings = {};
for (let s = FIRST_CONSTRUCTORS_SEASON; s <= through; s++) {
  const list = (await get(`${s}/constructorStandings`, { limit: PAGE })).StandingsTable?.StandingsLists[0]?.ConstructorStandings;
  if (!list?.length) throw new Error(`No constructors' standings for ${s}`);
  constructorStandings[s] = list.map((c) => [
    c.Constructor.constructorId,
    c.position ? Number(c.position) : null,
    c.positionText,
    Number(c.points),
    Number(c.wins),
  ]);
}
progress("Constructors' standings done");

// Top-three finishes, poles and fastest laps across the whole archive.
const raceIndex = new Map();
const podiums = [];
for (const position of [1, 2, 3]) {
  for (const race of await allPages(`results/${position}`, races)) {
    if (!inRange(race.season)) continue;
    const s = Number(race.season), r = Number(race.round);
    raceIndex.set(`${s}-${r}`, [s, r, race.raceName, race.Circuit.circuitId]);
    for (const res of race.Results ?? [])
      podiums.push([s, r, position, res.Driver.driverId, res.Constructor.constructorId, res.Time?.time ?? null]);
  }
  progress(`P${position} finishes done`);
}

const poles = [];
for (const race of await allPages("grid/1/results", races)) {
  if (!inRange(race.season)) continue;
  for (const res of race.Results ?? []) poles.push([Number(race.season), Number(race.round), res.Driver.driverId, res.Constructor.constructorId]);
}
progress("Poles done");

const fastestLaps = [];
for (const race of await allPages("fastest/1/results", races)) {
  if (!inRange(race.season)) continue;
  for (const res of race.Results ?? []) {
    const time = res.FastestLap?.Time?.time;
    if (time) fastestLaps.push([Number(race.season), Number(race.round), res.Driver.driverId, res.Constructor.constructorId, time]);
  }
}
progress("Fastest laps done");

// Directories (also the search index).
const drivers = await allPages("drivers", (d) => d.DriverTable?.Drivers ?? []);
const constructors = await allPages("constructors", (d) => d.ConstructorTable?.Constructors ?? []);
const circuits = await allPages("circuits", (d) => d.CircuitTable?.Circuits ?? []);
progress("Directories done");

// Sanity checks: never write a partial snapshot.
const seasonCount = through - FIRST_SEASON + 1;
if (driverChampions.length !== seasonCount) throw new Error("Missing drivers' champions");
const raceList = [...raceIndex.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
const winnerRaces = new Set(podiums.filter((p) => p[2] === 1).map((p) => `${p[0]}-${p[1]}`));
if (winnerRaces.size !== raceList.length) throw new Error("Some races have no recorded winner");
const knownDrivers = new Set(drivers.map((d) => d.driverId));
const referenced = [...podiums.map((p) => p[3]), ...poles.map((p) => p[2]), ...driverChampions.map((c) => c[1])];
const unknown = referenced.filter((id) => !knownDrivers.has(id));
if (unknown.length) throw new Error(`${unknown.length} result rows reference drivers missing from the directory`);

const snapshot = {
  generatedAt: new Date().toISOString(),
  throughSeason: through,
  drivers,
  constructors,
  circuits,
  races: raceList,
  podiums,
  poles,
  fastestLaps,
  driverChampions,
  constructorStandings,
};

await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify(snapshot));
const kb = Math.round(JSON.stringify(snapshot).length / 1024);
console.log(
  `Wrote ${path.relative(ROOT, OUT)} (${kb} KB): ${raceList.length} races, ${drivers.length} drivers, ` +
    `${constructors.length} constructors, ${circuits.length} circuits. ${network} requests, ${fromCache} from cache.`,
);
