import "server-only";
import { cookies } from "next/headers";
import type { FavouriteKey } from "@/lib/domain/types";

/**
 * Favourites are stored in a cookie so server components can render
 * personalised content without an account. When user accounts are added,
 * the same keys map 1:1 onto the `user_favourites` table (see db/schema.sql).
 */

export const FAVOURITES_COOKIE = "sc_favourites";
export const MAX_FAVOURITES = 50;
const KEY_PATTERN = /^(f1|cricket|football|basketball|tennis|motogp):(driver|team|athlete):[a-z0-9_-]+$/;

export function isFavouriteKey(v: unknown): v is FavouriteKey {
  return typeof v === "string" && KEY_PATTERN.test(v);
}

export function parseFavourites(raw: string | undefined): FavouriteKey[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isFavouriteKey).slice(0, MAX_FAVOURITES) : [];
  } catch {
    return [];
  }
}

export async function getFavourites(): Promise<FavouriteKey[]> {
  const store = await cookies();
  return parseFavourites(store.get(FAVOURITES_COOKIE)?.value);
}
