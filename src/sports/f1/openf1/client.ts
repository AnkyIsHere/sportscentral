import "server-only";
import { cachedFetch, TTL } from "@/lib/data/fetcher";
import type { Fetched } from "@/lib/data/types";

/**
 * OpenF1 (https://openf1.org) — session, driver and meeting data from 2023 onwards.
 * Used here for driver headshots, official team colours, meeting/circuit imagery
 * and to detect whether a session is currently live.
 */

const BASE = "https://api.openf1.org/v1";

export interface OF1Driver {
  driver_number: number;
  broadcast_name: string;
  full_name: string;
  name_acronym: string;
  team_name: string | null;
  team_colour: string | null;
  first_name: string;
  last_name: string;
  headshot_url: string | null;
  country_code: string | null;
}

export interface OF1Meeting {
  meeting_key: number;
  meeting_name: string;
  meeting_official_name: string;
  location: string;
  country_code: string;
  country_name: string;
  country_flag?: string;
  circuit_key: number;
  circuit_short_name: string;
  circuit_type?: string;
  circuit_info_url?: string;
  circuit_image?: string;
  date_start: string;
  date_end?: string;
  year: number;
  is_cancelled?: boolean;
}

export interface OF1Session {
  session_key: number;
  session_type: string;
  session_name: string;
  date_start: string;
  date_end: string;
  meeting_key: number;
  circuit_short_name: string;
  country_name: string;
  location: string;
  year: number;
  is_cancelled?: boolean;
}

function openf1<T>(path: string, query: Record<string, string | number>, ttl: number): Promise<Fetched<T>> {
  const qs = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])).toString();
  return cachedFetch<T>(`${path}?${qs}`, `${BASE}/${path}?${qs}`, { source: "openf1", ttl });
}

/** Driver line-up (with headshots and team colours) for the most recent session. */
export const getLatestSessionDrivers = () => openf1<OF1Driver[]>("drivers", { session_key: "latest" }, TTL.hour);

export const getMeetings = (year: number) => openf1<OF1Meeting[]>("meetings", { year }, TTL.day);

/** The most recent (or currently running) session — used to detect live events. */
export const getLatestSession = () => openf1<OF1Session[]>("sessions", { session_key: "latest" }, TTL.live);
