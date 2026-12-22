import "server-only";
import type { SearchHit, SportSlug } from "@/lib/domain/types";
import { searchF1 } from "./f1/search";

/** Search providers per sport. Sports without a provider are simply skipped. */
const PROVIDERS: Partial<Record<SportSlug, (q: string) => Promise<SearchHit[]>>> = {
  f1: searchF1,
};

export async function searchAllSports(query: string) {
  const entries = Object.entries(PROVIDERS) as [SportSlug, (q: string) => Promise<SearchHit[]>][];
  const results = await Promise.allSettled(entries.map(([, fn]) => fn(query)));
  const hits: SearchHit[] = [];
  const failed: SportSlug[] = [];
  results.forEach((r, i) => (r.status === "fulfilled" ? hits.push(...r.value) : failed.push(entries[i][0])));
  return { hits, failed };
}
