/**
 * Sport-agnostic domain model.
 *
 * Each sport module maps its upstream API data onto these shapes so shared UI
 * (search, favourites, homepage widgets, notifications) works across sports.
 * Sport-specific detail lives in each module's own model types, which extend these.
 */

export type SportSlug = "f1" | "cricket" | "football" | "basketball" | "tennis" | "motogp";

export interface Athlete {
  sport: SportSlug;
  id: string;
  name: string;
  nationality?: string;
  teamId?: string;
  teamName?: string;
  imageUrl?: string | null;
  href: string;
}

export interface Team {
  sport: SportSlug;
  id: string;
  name: string;
  colour?: string;
  logoUrl?: string | null;
  href: string;
}

export interface SportEvent {
  sport: SportSlug;
  id: string;
  name: string;
  venue: string;
  location: string;
  /** ISO start time of the main event. */
  startsAt: string;
  status: "upcoming" | "live" | "completed";
  href: string;
}

export interface ChampionshipResult {
  sport: SportSlug;
  competition: string;
  season: string;
  winner: string;
  winnerHref?: string;
  detail?: string;
}

/** A single search hit, rendered by the shared search page. */
export interface SearchHit {
  sport: SportSlug;
  kind: "athlete" | "team" | "venue" | "event";
  id: string;
  title: string;
  subtitle?: string;
  href: string;
  imageUrl?: string | null;
  colour?: string;
}

/** Stable key used for favourites, e.g. "f1:driver:hamilton". */
export type FavouriteKey = `${SportSlug}:${"driver" | "team" | "athlete"}:${string}`;
