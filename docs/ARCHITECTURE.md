# SportsCentral architecture

## 1. Folder structure

```
sportscentral/
├─ db/schema.sql                 PostgreSQL schema (core sports model, F1 extensions, users, api_cache)
├─ scripts/
│  ├─ warm-cache.mjs             Crawls the running app once to pre-fill the API cache
│  └─ ingest/f1_ingest.py        Python ETL: Jolpica-F1 → normalised PostgreSQL tables
├─ docs/ARCHITECTURE.md          This document
└─ src/
   ├─ app/                       Next.js App Router (routes only — no data logic)
   │  ├─ page.tsx                Homepage
   │  ├─ f1/                     Formula 1 module routes
   │  │  ├─ layout.tsx           F1 header + section navigation
   │  │  ├─ page.tsx             Overview
   │  │  ├─ drivers/[driverId]   Driver list + profiles
   │  │  ├─ teams/[teamId]       Constructor list + profiles
   │  │  ├─ standings/           Championship tables + charts
   │  │  ├─ calendar/            Season calendar (+ .ics export)
   │  │  ├─ results/             Race / qualifying / sprint classifications
   │  │  ├─ circuits/[circuitId] Circuit guide
   │  │  └─ records/             Champions, all-time leaders, season comparison
   │  ├─ sports/[sport]/         "Coming soon" pages for sports not yet integrated
   │  ├─ search/  favourites/  about/data/
   │  ├─ api/f1/calendar/        iCalendar export route
   │  └─ actions/favourites.ts   Server action (cookie-backed favourites)
   ├─ components/
   │  ├─ ui/                     Design-system primitives (Card, Badge, StatTile, tabs, selects, states)
   │  ├─ layout/                 Navbar, mobile nav, search box, footer
   │  ├─ data/                   DataSourceNote (provenance + last-updated), Reference tag
   │  ├─ charts/                 Recharts visualisations (client components)
   │  ├─ home/  news/  favourites/
   │  └─ f1/                     F1-specific tables, cards, media, track map
   ├─ lib/
   │  ├─ data/                   fetcher (rate limit, cache, SWR), cache-store (file | Postgres), types
   │  ├─ domain/types.ts         Sport-agnostic domain model (Athlete, Team, SportEvent, SearchHit…)
   │  ├─ news/rss.ts             RSS aggregation
   │  ├─ favourites.ts  format.ts
   └─ sports/
      ├─ registry.ts             ← the single plug-in point for every sport
      ├─ search.ts               Cross-sport search fan-out
      └─ f1/
         ├─ jolpica/             API client + raw response types
         ├─ openf1/              OpenF1 client + MultiViewer circuit geometry
         ├─ mappers.ts           Raw API → normalised models
         ├─ models.ts            F1 view models
         ├─ reference.ts         Curated facts with no API source (track lengths, logo slugs)
         ├─ service.ts           All F1 data functions used by pages
         └─ search.ts            F1 search provider
```

Pages never call `fetch` directly: they call a sport **service**, which calls typed API **clients**, which go
through the shared **fetcher**.

## 2. Reusable components

| Layer | Components |
| --- | --- |
| Primitives | `Container`, `Card`, `Badge`, `LiveDot`, `StatTile`, `SectionHeader`, `PageHeader`, `Skeleton`, `EmptyState`, `ErrorState` |
| Navigation | `Navbar`, `DesktopNav`, `MobileNav`, `SearchBox`, `LinkTabs`, `ParamSelect` / `SeasonSelect`, `F1SubNav` |
| Data trust | `DataSourceNote` (sources, last-updated, stale flag), `ReferenceDataTag` |
| Charts | `PointsProgressionChart` (toggleable series), `LeaderBarChart`, `PositionHistoryChart`, `CareerSeasonsChart`, `SeasonCompareChart` |
| F1 | `DriverAvatar`, `TeamBadge`, `DriverStandingsTable`, `ConstructorStandingsTable`, `RaceResultsTable`, `QualifyingTable`, `RaceCard`, `PositionChange`, `TrackMap` |
| Shared features | `FavouriteButton`, `NewsList`, `SportCard`, `SportIcon` |

Every data section is an async server component wrapped in `<Suspense>`, so one slow or failing provider
only affects its own block.

## 3. Database schema

See [`db/schema.sql`](../db/schema.sql). Summary:

- **Core, sport-agnostic:** `sports → competitions → seasons → events → event_sessions → session_results`,
  `standings`, `teams`, `athletes`, `team_memberships`, `venues`. Sport-specific values go in
  `session_results.extra` (JSONB) or in extension tables.
- **F1 extensions:** `f1_race_results` (grid, laps, fastest lap), `f1_circuit_specs`.
- **Provenance:** `data_sources`, `ingestion_runs` (scope, status, request count, error).
- **Personalisation (future):** `users`, `user_favourites` (keys match the app's cookie format),
  `notification_subscriptions`.
- **App cache:** `api_cache`, used automatically by the Next.js data layer when `DATABASE_URL` is set.

## 4. Data flow

```
Browser ──► Next.js server component (page)
              │  calls
              ▼
          sports/f1/service.ts   ── composes, maps, computes (progressions, career totals, in-form)
              │  calls
              ▼
          jolpica/client.ts · openf1/client.ts · news/rss.ts
              │  calls
              ▼
          lib/data/fetcher.ts  cachedFetch(key, url, { source, ttl })
              ├─ 1. memory / persistent store fresh?  → return
              ├─ 2. expired copy?  → return it now (stale: true) + refresh in background
              └─ 3. nothing cached → token-bucket limiter → upstream API → store → return
                         │
                         ▼
          cache-store.ts:  .cache/api/*.json   or   PostgreSQL api_cache
```

- All upstream calls are **server-side**; API hosts never see user browsers.
- Every service result is `Fetched<T> = { data, meta: { fetchedAt, stale, sources } }`. Pages render `meta`
  through `DataSourceNote`, so each block shows its source and **last-updated timestamp**.
- **TTL policy:** live session checks 60 s; latest results and news 15 min; current-season tables 1 h;
  finished seasons 30 days; all-time aggregates 1 week.
- `react/cache` de-duplicates identical calls within one render, and the fetcher de-duplicates concurrent
  in-flight requests across renders.
- **History snapshot:** completed seasons never change, so `scripts/build-f1-history.mjs` (`npm run history`)
  downloads them once into `src/sports/f1/history/f1-history.json` (champions, final constructors' standings,
  top-three finishes, poles, fastest laps, and the driver/constructor/circuit directories). The service answers
  champions, career totals, circuit history, all-time leaders and search from this file, and fetches only seasons
  newer than `throughSeason` live. Its `generatedAt` is shown as the "last updated" time. Rebuild after each season.
- Optional ETL path: `scripts/ingest/f1_ingest.py` loads the same data into normalised tables for SQL
  analytics and a future database-first read path.

## 5. API limitations and how they're handled

| Source | Limitation | Handling |
| --- | --- | --- |
| Jolpica-F1 | Burst 4 req/s, **~500 req/h sustained** (≈1 per 7.2 s); 429 or empty body when exceeded | Token bucket (burst 4, refill 7.5 s), honours `Retry-After`, persistent cache, stale-while-revalidate, `npm run warm` |
| Jolpica-F1 | Max 100 rows per page; races split across pages | `jolpicaAllRaces` paginates and re-merges by season/round |
| Jolpica-F1 | Standings always need a season (no all-time champions query) | Completed seasons come from the history snapshot; newer seasons are fetched one request per season |
| Jolpica-F1 | No aggregate endpoints (most wins etc.) | Computed from the history snapshot plus live results of newer seasons |
| Jolpica-F1 | Qualifying data only from 1994 | Poles counted as starts from grid P1 (matches official totals for e.g. Senna's 65); labelled in the UI |
| Jolpica-F1 | Fastest-lap times only from 2004 | Labelled; circuit "fastest race lap on record" carries historical context |
| Jolpica-F1 | A driver's constructor list in standings is not chronological | Current team taken from the latest race classification |
| OpenF1 | Data from 2023 only; 3 req/s, 30 req/min | Used only for imagery, colours, meetings and live-session detection; fallbacks everywhere |
| MultiViewer | Unofficial; layouts from 2023 | Optional enrichment for track maps and corner counts; falls back to the OpenF1 circuit image |
| Track length | No free API | Curated `reference.ts`, tagged "Reference" in the UI; unknown values left blank |
| Team logos | No API | formula1.com assets where they exist; coloured monogram fallback |
| News | No free keyless news API | Publisher RSS (BBC Sport, Motorsport.com), linked to the source |
| Other sports | No integrated provider yet | "Coming soon" pages: no fabricated scores; real headlines only |

## 6. Adding a new sport

1. Add or flip the entry in `src/sports/registry.ts`.
2. Create `src/sports/<slug>/` with `client.ts` (using `cachedFetch` and a new `RATE_LIMITS` entry),
   `mappers.ts`, `models.ts` and `service.ts` returning `Fetched<T>`.
3. Map entities onto `@/lib/domain/types` so search, favourites and homepage widgets work unchanged.
4. Add routes under `src/app/<slug>/` and reuse the `components/ui` and `components/charts` building blocks.
5. Register a search provider in `src/sports/search.ts` and extend the favourites key pattern if needed.
6. Optionally add an ingestion script writing into the shared schema.
