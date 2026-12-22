import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

/**
 * Persistent cache for upstream API responses.
 *
 * - With DATABASE_URL set, entries live in the PostgreSQL `api_cache` table
 *   (shared across server instances, survives deploys).
 * - Otherwise they are written as JSON files under `.cache/api/`.
 *
 * Persisting responses matters because Jolpica-F1 enforces ~500 requests/hour:
 * historical data (finished seasons) never changes and should be fetched once.
 */

export interface CacheEntry<T = unknown> {
  key: string;
  body: T;
  fetchedAt: string;
  /** Epoch ms after which the entry should be refreshed. `null` = never expires. */
  expiresAt: number | null;
}

export interface CacheStore {
  get<T>(key: string): Promise<CacheEntry<T> | null>;
  set<T>(entry: CacheEntry<T>): Promise<void>;
}

class FileStore implements CacheStore {
  private dir = path.join(process.cwd(), ".cache", "api");

  private file(key: string) {
    return path.join(this.dir, createHash("sha1").update(key).digest("hex") + ".json");
  }

  async get<T>(key: string) {
    try {
      const raw = await fs.readFile(this.file(key), "utf8");
      return JSON.parse(raw) as CacheEntry<T>;
    } catch {
      return null;
    }
  }

  async set<T>(entry: CacheEntry<T>) {
    await fs.mkdir(this.dir, { recursive: true });
    const target = this.file(entry.key);
    const tmp = `${target}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(entry));
    await fs.rename(tmp, target);
  }
}

class PostgresStore implements CacheStore {
  private poolPromise: Promise<import("pg").Pool>;

  constructor(connectionString: string) {
    this.poolPromise = import("pg").then(({ Pool }) => new Pool({ connectionString, max: 5 }));
  }

  async get<T>(key: string) {
    const pool = await this.poolPromise;
    const { rows } = await pool.query(
      "SELECT cache_key, body, fetched_at, expires_at FROM api_cache WHERE cache_key = $1",
      [key],
    );
    if (rows.length === 0) return null;
    const r = rows[0];
    return {
      key: r.cache_key,
      body: r.body as T,
      fetchedAt: new Date(r.fetched_at).toISOString(),
      expiresAt: r.expires_at ? new Date(r.expires_at).getTime() : null,
    };
  }

  async set<T>(entry: CacheEntry<T>) {
    const pool = await this.poolPromise;
    await pool.query(
      `INSERT INTO api_cache (cache_key, body, fetched_at, expires_at)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (cache_key) DO UPDATE
         SET body = EXCLUDED.body, fetched_at = EXCLUDED.fetched_at, expires_at = EXCLUDED.expires_at`,
      [entry.key, JSON.stringify(entry.body), entry.fetchedAt, entry.expiresAt ? new Date(entry.expiresAt) : null],
    );
  }
}

const globalForStore = globalThis as unknown as { __scCacheStore?: CacheStore };

export function getCacheStore(): CacheStore {
  if (!globalForStore.__scCacheStore) {
    const url = process.env.DATABASE_URL;
    globalForStore.__scCacheStore = url ? new PostgresStore(url) : new FileStore();
  }
  return globalForStore.__scCacheStore;
}
