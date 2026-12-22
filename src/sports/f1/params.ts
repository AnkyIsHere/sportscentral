import { FIRST_SEASON } from "./service";

/** Parse and clamp a `?season=` param; falls back to `fallback` when absent or invalid. */
export function parseSeason(raw: string | string[] | undefined, fallback: number, min = FIRST_SEASON): number {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(n) && n >= min && n <= fallback ? n : fallback;
}

export function parseIntParam(raw: string | string[] | undefined): number | null {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;
