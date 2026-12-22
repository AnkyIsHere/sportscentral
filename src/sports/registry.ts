import type { SportSlug } from "@/lib/domain/types";
import type { NewsFeed } from "@/lib/news/rss";

/**
 * Sports registry — the single place a new sport is plugged in.
 *
 * To add a sport:
 *   1. Add an entry here (status "coming-soon" until data is integrated).
 *   2. Create `src/sports/<slug>/` with API client(s), mappers and a service
 *      that returns the shared domain types from `@/lib/domain/types`.
 *   3. Add its routes under `src/app/<slug>/` and flip `status` to "live".
 *   4. Register a search provider in `src/sports/search.ts`.
 */

export interface SportDefinition {
  slug: SportSlug;
  name: string;
  tagline: string;
  status: "live" | "coming-soon";
  /** Accent colour used for the sport's section (hex). */
  accent: string;
  href: string;
  /** Short list of competitions shown on cards. */
  competitions: string[];
  newsFeeds: NewsFeed[];
  /** Candidate data providers evaluated for the module (shown on Coming Soon pages). */
  plannedSources: string[];
}

export const SPORTS: SportDefinition[] = [
  {
    slug: "f1",
    name: "Formula 1",
    tagline: "Standings, results, circuits and 75+ years of history",
    status: "live",
    accent: "#E10600",
    href: "/f1",
    competitions: ["World Drivers' Championship", "World Constructors' Championship"],
    newsFeeds: [
      { id: "bbc-f1", publisher: "BBC Sport", url: "https://feeds.bbci.co.uk/sport/formula1/rss.xml" },
      { id: "motorsport-f1", publisher: "Motorsport.com", url: "https://www.motorsport.com/rss/f1/news/" },
    ],
    plannedSources: ["Jolpica-F1", "OpenF1"],
  },
  {
    slug: "cricket",
    name: "Cricket",
    tagline: "Tests, ODIs, T20 internationals and franchise leagues",
    status: "coming-soon",
    accent: "#22C55E",
    href: "/sports/cricket",
    competitions: ["ICC Events", "Test Cricket", "IPL"],
    newsFeeds: [{ id: "bbc-cricket", publisher: "BBC Sport", url: "https://feeds.bbci.co.uk/sport/cricket/rss.xml" }],
    plannedSources: ["CricketData.org (CricAPI)", "Cricsheet ball-by-ball archive"],
  },
  {
    slug: "football",
    name: "Football",
    tagline: "Leagues, cups, fixtures and player statistics",
    status: "coming-soon",
    accent: "#3B82F6",
    href: "/sports/football",
    competitions: ["Premier League", "La Liga", "Champions League"],
    newsFeeds: [{ id: "bbc-football", publisher: "BBC Sport", url: "https://feeds.bbci.co.uk/sport/football/rss.xml" }],
    plannedSources: ["football-data.org", "API-Football"],
  },
  {
    slug: "basketball",
    name: "Basketball",
    tagline: "NBA scores, standings and player stats",
    status: "coming-soon",
    accent: "#F97316",
    href: "/sports/basketball",
    competitions: ["NBA", "EuroLeague"],
    newsFeeds: [{ id: "bbc-basketball", publisher: "BBC Sport", url: "https://feeds.bbci.co.uk/sport/basketball/rss.xml" }],
    plannedSources: ["balldontlie API", "NBA Stats"],
  },
  {
    slug: "tennis",
    name: "Tennis",
    tagline: "Grand Slams, ATP & WTA rankings and match results",
    status: "coming-soon",
    accent: "#EAB308",
    href: "/sports/tennis",
    competitions: ["Grand Slams", "ATP Tour", "WTA Tour"],
    newsFeeds: [{ id: "bbc-tennis", publisher: "BBC Sport", url: "https://feeds.bbci.co.uk/sport/tennis/rss.xml" }],
    plannedSources: ["Jeff Sackmann tennis datasets", "Commercial ATP/WTA feeds"],
  },
  {
    slug: "motogp",
    name: "MotoGP",
    tagline: "Grand Prix motorcycle racing results and standings",
    status: "coming-soon",
    accent: "#A855F7",
    href: "/sports/motogp",
    competitions: ["MotoGP", "Moto2", "Moto3"],
    newsFeeds: [{ id: "motorsport-motogp", publisher: "Motorsport.com", url: "https://www.motorsport.com/rss/motogp/news/" }],
    plannedSources: ["MotoGP results API (pulselive)", "Commercial motorsport feeds"],
  },
];

export const getSport = (slug: string) => SPORTS.find((s) => s.slug === slug);

export const GENERAL_NEWS_FEEDS: NewsFeed[] = [
  { id: "bbc-sport", publisher: "BBC Sport", url: "https://feeds.bbci.co.uk/sport/rss.xml" },
];
