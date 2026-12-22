import "server-only";
import { getCacheStore, type CacheEntry } from "./cache-store";
import { DataError, SOURCES, type Fetched, type SourceId } from "./types";

/**
 * Server-side fetch with persistent caching, per-source rate limiting,
 * retries, in-flight de-duplication and stale-while-revalidate.
 *
 * Flow for `cachedFetch(key, url)`:
 *   1. Fresh copy in memory or the persistent store  -> return it
 *   2. Expired copy exists                           -> return it immediately (flagged `stale`)
 *                                                      and refresh it in the background
 *   3. No copy at all                                -> fetch upstream (rate-limited, retried);
 *                                                      after 25 s the caller gets a "pending" DataError
 *                                                      while the fetch continues in the background
 *   4. Upstream fails and nothing is cached          -> throw DataError (the UI shows an error state)
 */

interface RateLimit {
  /** Requests that may be sent back-to-back. */
  burst: number;
  /** Milliseconds to regain one request token (sustained rate). */
  refillMs: number;
}

const RATE_LIMITS: Record<SourceId, RateLimit> = {
  // Jolpica: burst 4 req/s, sustained 500 req/h (one per 7.2 s). Kept slightly under.
  jolpica: { burst: 4, refillMs: 7_500 },
  // OpenF1 free tier: 3 req/s, 30 req/min.
  openf1: { burst: 3, refillMs: 2_000 },
  multiviewer: { burst: 2, refillMs: 1_000 },
  rss: { burst: 10, refillMs: 200 },
  reference: { burst: Infinity, refillMs: 0 },
};

interface SourceState {
  queue: Promise<void>;
  tokens: number;
  lastRefill: number;
  blockedUntil: number;
}

const g = globalThis as unknown as {
  __scMemory?: Map<string, CacheEntry>;
  __scInflight?: Map<string, Promise<Fetched<unknown>>>;
  __scSources?: Map<SourceId, SourceState>;
};
const memory: Map<string, CacheEntry> = (g.__scMemory ??= new Map());
const inflight: Map<string, Promise<Fetched<unknown>>> = (g.__scInflight ??= new Map());
const sources: Map<SourceId, SourceState> = (g.__scSources ??= new Map());

const USER_AGENT = `SportsCentral/0.1 (${process.env.SPORTSCENTRAL_CONTACT ?? "sportscentral-dev"})`;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function sourceState(source: SourceId): SourceState {
  let state = sources.get(source);
  if (!state) {
    state = { queue: Promise.resolve(), tokens: RATE_LIMITS[source].burst, lastRefill: Date.now(), blockedUntil: 0 };
    sources.set(source, state);
  }
  return state;
}

/** Token-bucket limiter: requests to one source are serialised and paced. */
function acquireSlot(source: SourceId): Promise<void> {
  const { burst, refillMs } = RATE_LIMITS[source];
  const state = sourceState(source);
  const turn = state.queue.then(async () => {
    if (state.blockedUntil > Date.now()) await sleep(state.blockedUntil - Date.now());
    const now = Date.now();
    if (refillMs > 0) {
      state.tokens = Math.min(burst, state.tokens + (now - state.lastRefill) / refillMs);
      state.lastRefill = now;
      if (state.tokens < 1) {
        await sleep((1 - state.tokens) * refillMs);
        state.tokens = 1;
        state.lastRefill = Date.now();
      }
      state.tokens -= 1;
    }
  });
  state.queue = turn.catch(() => undefined);
  return turn;
}

/** Pause all traffic to a source, e.g. after a 429. */
function backOff(source: SourceId, ms: number) {
  const state = sourceState(source);
  state.blockedUntil = Math.max(state.blockedUntil, Date.now() + ms);
  state.tokens = 0;
}

async function requestUpstream(source: SourceId, url: string, as: "json" | "text"): Promise<unknown> {
  const maxAttempts = 4;
  let lastError: DataError | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    await acquireSlot(source);
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": USER_AGENT, Accept: as === "json" ? "application/json" : "*/*" },
        cache: "no-store",
        signal: AbortSignal.timeout(20_000),
      });
      if (res.status === 404) throw new DataError(`Not found: ${url}`, source, "not-found");
      if (res.status === 429 || res.status === 403 || res.status >= 500) {
        const retryAfter = Number(res.headers.get("retry-after"));
        const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : RATE_LIMITS[source].refillMs * 2 * attempt;
        lastError = new DataError(`${source} responded ${res.status}`, source, res.status === 429 ? "rate-limited" : "http");
        console.warn(`[data] ${source} ${res.status} (attempt ${attempt}); pausing ${Math.round(wait / 1000)}s`);
        backOff(source, wait);
        continue;
      }
      if (!res.ok) throw new DataError(`${source} responded ${res.status}`, source, "http");

      const text = await res.text();
      if (as === "text") return text;
      if (!text.trim()) {
        // Jolpica occasionally answers a throttled request with an empty body.
        lastError = new DataError(`${source} returned an empty response`, source, "rate-limited");
        backOff(source, RATE_LIMITS[source].refillMs * 2);
        continue;
      }
      try {
        return JSON.parse(text);
      } catch {
        throw new DataError(`${source} returned invalid JSON`, source, "parse");
      }
    } catch (err) {
      if (err instanceof DataError) {
        if (err.kind === "not-found" || err.kind === "parse") throw err;
        lastError = err;
      } else {
        lastError = new DataError(`Network error contacting ${source}: ${(err as Error).message}`, source, "network");
        await sleep(1000 * attempt);
      }
    }
  }
  throw lastError ?? new DataError(`Request to ${source} failed`, source);
}

export interface CachedFetchOptions {
  source: SourceId;
  /** Seconds the response stays fresh. `Infinity` for immutable historical data. */
  ttl: number;
  as?: "json" | "text";
}

export async function cachedFetch<T>(key: string, url: string, opts: CachedFetchOptions): Promise<Fetched<T>> {
  const cacheKey = `${opts.source}:${key}`;
  const isFresh = (e: CacheEntry | null | undefined) => Boolean(e && (e.expiresAt === null || e.expiresAt > Date.now()));
  const toFetched = (e: CacheEntry, stale = false): Fetched<T> => ({
    data: e.body as T,
    meta: { fetchedAt: e.fetchedAt, stale, sources: [opts.source] },
  });

  const refresh = (): Promise<Fetched<unknown>> => {
    const pending = inflight.get(cacheKey);
    if (pending) return pending;
    const work = (async () => {
      const body = await requestUpstream(opts.source, url, opts.as ?? "json");
      const entry: CacheEntry = {
        key: cacheKey,
        body,
        fetchedAt: new Date().toISOString(),
        expiresAt: Number.isFinite(opts.ttl) ? Date.now() + opts.ttl * 1000 : null,
      };
      memory.set(cacheKey, entry);
      await getCacheStore().set(entry).catch((e) => console.warn("[cache] write failed", e));
      return { data: body, meta: { fetchedAt: entry.fetchedAt, stale: false, sources: [opts.source] } };
    })();
    inflight.set(cacheKey, work);
    work.finally(() => inflight.delete(cacheKey)).catch(() => undefined);
    return work;
  };

  let cached: CacheEntry | null | undefined = memory.get(cacheKey);
  if (!cached) {
    cached = await getCacheStore().get(cacheKey).catch(() => null);
    if (cached) memory.set(cacheKey, cached);
  }

  if (cached && isFresh(cached)) return toFetched(cached);

  if (cached) {
    refresh().catch((err) => console.warn(`[data] background refresh of ${cacheKey} failed:`, (err as Error).message));
    return toFetched(cached, true);
  }

  // A cold request can sit behind many others in the rate-limit queue. Rather than hold the
  // page open for minutes, give up waiting after a while; the fetch carries on and fills the cache.
  const work = refresh();
  work.catch(() => undefined);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new DataError(PENDING_MESSAGE.replace("{source}", SOURCES[opts.source].name), opts.source, "pending")),
      MAX_COLD_WAIT_MS,
    );
  });
  try {
    return (await Promise.race([work, deadline])) as Fetched<T>;
  } finally {
    clearTimeout(timer);
  }
}

const MAX_COLD_WAIT_MS = 25_000;
/** Also matched by scripts/warm-cache.mjs to re-queue pages that are still loading. */
export const PENDING_MESSAGE = "This data is still being downloaded from {source}, which limits request rates.";

/** Cache TTL presets (seconds). */
export const TTL = {
  live: 60,
  short: 15 * 60,
  hour: 60 * 60,
  day: 24 * 60 * 60,
  week: 7 * 24 * 60 * 60,
  /** Finished seasons: corrections are rare, so refresh monthly. */
  archive: 30 * 24 * 60 * 60,
  forever: Infinity,
} as const;
