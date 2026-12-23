# SPORTSCENTRAL

**Every Sport. Every Statistic. One Place.**

A universal sports statistics hub built with Next.js, React, TypeScript, Tailwind CSS and Recharts.
Formula 1 is the first fully developed module, built on real data from Jolpica-F1 and OpenF1. Cricket,
football, basketball, tennis and MotoGP are registered and show Coming Soon pages until a verified data
provider is integrated. The app never shows fabricated statistics.

## Quick start

```bash
npm install
npm run dev            # http://localhost:3000
```

This project folder includes a pre-filled `.cache/` directory (git-ignored), so pages render instantly. With an empty cache,
the first visit to data-heavy pages (driver careers, historical records) is slow, because Jolpica allows
about 500 requests per hour. To fill the cache in one pass:

```bash
npm run dev            # terminal 1
npm run warm           # terminal 2: crawls every page once
```

### Optional: PostgreSQL

```bash
psql "$DATABASE_URL" -f db/schema.sql
# .env.local
DATABASE_URL=postgres://user:pass@localhost:5432/sportscentral
```

With `DATABASE_URL` set, API responses are cached in the `api_cache` table instead of `.cache/`. To load
normalised F1 data for SQL analytics:

```bash
pip install -r scripts/ingest/requirements.txt
python scripts/ingest/f1_ingest.py 2024 2025 2026
```

## Features

- **Homepage:** sport cards, live and upcoming events (OpenF1 live-session detection), news from publisher
  RSS feeds, an "in form" panel computed from the last three Grands Prix, recent champions, and quick links.
- **F1 Overview:** season summary, latest Grand Prix, upcoming races, both championships, points
  progression chart, F1 news.
- **Drivers:** headshots, teams, numbers, nationalities, and career wins, podiums, poles and titles, plus
  profile pages with season-by-season tables and charts.
- **Teams:** logos and colours, line-ups, standings, a 10-season history heat map, and team profiles with
  all-time totals and a position-history chart.
- **Standings:** any season since 1950, movement since the previous round, an interactive progression chart,
  and a points-per-race grid.
- **Calendar:** sessions in UTC, completed and upcoming status, and an **.ics export** with 30-minute
  reminders.
- **Results:** race, qualifying and sprint classifications with grid gains and fastest laps.
- **Circuits:** track maps, length, corner count, fastest race lap with historical context, and past
  winners.
- **Records:** drivers' and constructors' champions, most titles, wins, podiums and poles, and
  head-to-head season comparison.
- **Search** across every F1 driver, constructor and circuit since 1950.
- **Favourites:** cookie-based, rendered on the server, and ready to move to user accounts.
- **Provenance everywhere:** every data block names its source and shows a last-updated timestamp.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for folder structure, components, schema, data flow and
API limitations.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build && npm start` | Production build |
| `npm run typecheck` | TypeScript check |
| `npm run warm` | Pre-fill the API cache (needs the server running) |
| `npm run history` | Rebuild `src/sports/f1/history/f1-history.json`, the snapshot of every completed F1 season. Run once after each season ends and commit the file. |

## Data credits

[Jolpica-F1](https://github.com/jolpica/jolpica-f1) · [OpenF1](https://openf1.org) ·
[MultiViewer](https://multiviewer.app) · BBC Sport and Motorsport.com RSS. SportsCentral is not affiliated
with Formula 1 or the FIA.
