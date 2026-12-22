/**
 * Shared types for the data layer.
 *
 * Every piece of data rendered by the UI carries provenance metadata so the
 * interface can show where it came from, when it was fetched, and whether it is
 * a stale fallback copy served because the upstream source was unavailable.
 */

export type SourceId = "jolpica" | "openf1" | "multiviewer" | "rss" | "reference";

export interface SourceInfo {
  id: SourceId;
  name: string;
  url: string;
  /** "live" = fetched from an API, "reference" = curated static facts shipped with the app. */
  kind: "live" | "reference";
}

export const SOURCES: Record<SourceId, SourceInfo> = {
  jolpica: { id: "jolpica", name: "Jolpica-F1", url: "https://github.com/jolpica/jolpica-f1", kind: "live" },
  openf1: { id: "openf1", name: "OpenF1", url: "https://openf1.org", kind: "live" },
  multiviewer: { id: "multiviewer", name: "MultiViewer circuit data", url: "https://multiviewer.app", kind: "live" },
  rss: { id: "rss", name: "Publisher RSS feeds", url: "https://www.bbc.co.uk/sport", kind: "live" },
  reference: { id: "reference", name: "SportsCentral reference data", url: "/about/data", kind: "reference" },
};

export interface DataMeta {
  /** ISO timestamp of the oldest upstream fetch that contributed to this value. */
  fetchedAt: string;
  /** True if at least one contributing response is past its cache lifetime and is being refreshed. */
  stale: boolean;
  sources: SourceId[];
}

export interface Fetched<T> {
  data: T;
  meta: DataMeta;
}

export class DataError extends Error {
  constructor(
    message: string,
    public readonly source: SourceId,
    public readonly kind: "network" | "http" | "rate-limited" | "parse" | "not-found" | "pending" = "network",
  ) {
    super(message);
    this.name = "DataError";
  }
}

/** Merge metadata from several fetches: oldest timestamp wins, staleness is contagious. */
export function mergeMeta(...metas: (DataMeta | undefined)[]): DataMeta {
  const list = metas.filter((m): m is DataMeta => Boolean(m));
  if (list.length === 0) return { fetchedAt: new Date().toISOString(), stale: false, sources: [] };
  return {
    fetchedAt: list.map((m) => m.fetchedAt).sort()[0],
    stale: list.some((m) => m.stale),
    sources: [...new Set(list.flatMap((m) => m.sources))],
  };
}

export type Settled<T> = { ok: true; value: T } | { ok: false; error: string };

/** Await a promise without throwing, so one failing section never takes down a whole page. */
export async function settle<T>(promise: Promise<T>): Promise<Settled<T>> {
  try {
    return { ok: true, value: await promise };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    if (typeof window === "undefined") console.warn("[data] section failed:", error);
    return { ok: false, error };
  }
}
