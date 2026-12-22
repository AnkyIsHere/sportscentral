import "server-only";
import { cachedFetch } from "@/lib/data/fetcher";
import { DataError, mergeMeta, type Fetched } from "@/lib/data/types";
import type { JRace, JolpicaResponse, MRData } from "./types";

const BASE = "https://api.jolpi.ca/ergast/f1";
/** Jolpica caps `limit` at 100 rows per page. */
const PAGE_SIZE = 100;

/** Fetch a single Jolpica endpoint, e.g. `jolpica("2026/driverStandings", ttl)`. */
export async function jolpica(path: string, ttl: number, query: Record<string, string | number> = {}): Promise<Fetched<MRData>> {
  const qs = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])).toString();
  const url = `${BASE}/${path}.json${qs ? `?${qs}` : ""}`;
  const res = await cachedFetch<JolpicaResponse>(`${path}?${qs}`, url, { source: "jolpica", ttl });
  if (!res.data?.MRData) throw new DataError(`Unexpected Jolpica response for ${path}`, "jolpica", "parse");
  return { data: res.data.MRData, meta: res.meta };
}

/**
 * Fetch every page of a paginated race-table endpoint and merge the races.
 * Jolpica paginates by result row, so one race can be split across pages;
 * rows for the same season/round are merged back together.
 */
export async function jolpicaAllRaces(path: string, ttl: number): Promise<Fetched<JRace[]>> {
  const first = await jolpica(path, ttl, { limit: PAGE_SIZE, offset: 0 });
  const total = Number(first.data.total);
  const pages = [first];
  for (let offset = PAGE_SIZE; offset < total; offset += PAGE_SIZE) {
    pages.push(await jolpica(path, ttl, { limit: PAGE_SIZE, offset }));
  }

  const byKey = new Map<string, JRace>();
  for (const page of pages) {
    for (const race of page.data.RaceTable?.Races ?? []) {
      const key = `${race.season}-${race.round}`;
      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, { ...race });
        continue;
      }
      if (race.Results) existing.Results = [...(existing.Results ?? []), ...race.Results];
      if (race.SprintResults) existing.SprintResults = [...(existing.SprintResults ?? []), ...race.SprintResults];
      if (race.QualifyingResults)
        existing.QualifyingResults = [...(existing.QualifyingResults ?? []), ...race.QualifyingResults];
    }
  }
  const races = [...byKey.values()].sort(
    (a, b) => Number(a.season) - Number(b.season) || Number(a.round) - Number(b.round),
  );
  return { data: races, meta: mergeMeta(...pages.map((p) => p.meta)) };
}

/** Fetch only the `total` count of an endpoint (cheap: one row). */
export async function jolpicaCount(path: string, ttl: number): Promise<Fetched<number>> {
  const res = await jolpica(path, ttl, { limit: 1 });
  return { data: Number(res.data.total), meta: res.meta };
}
