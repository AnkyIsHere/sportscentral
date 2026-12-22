"""
Ingest Formula 1 seasons from Jolpica-F1 into the normalised PostgreSQL schema
(db/schema.sql).

The web app works without this (it reads the APIs through its cache), but the
normalised tables enable SQL analytics, cross-sport queries and a future
DB-first read path.

Usage:
    pip install -r scripts/ingest/requirements.txt
    set DATABASE_URL=postgres://user:pass@localhost:5432/sportscentral
    python scripts/ingest/f1_ingest.py 2024 2025 2026

Jolpica allows a burst of 4 requests and ~500 per hour, so the client below
paces itself with a token bucket. A full season needs roughly 20-30 requests.
"""

from __future__ import annotations

import json
import os
import sys
import time
from datetime import datetime, timezone
from typing import Any, Iterator

import psycopg
import requests

BASE = "https://api.jolpi.ca/ergast/f1"
PAGE = 100
USER_AGENT = f"SportsCentral-ingest/0.1 ({os.environ.get('SPORTSCENTRAL_CONTACT', 'sportscentral-dev')})"


class TokenBucket:
    """Burst of `capacity` requests, then one every `refill_s` seconds."""

    def __init__(self, capacity: int = 4, refill_s: float = 7.5) -> None:
        self.capacity, self.refill_s = capacity, refill_s
        self.tokens, self.last = float(capacity), time.monotonic()

    def take(self) -> None:
        now = time.monotonic()
        self.tokens = min(self.capacity, self.tokens + (now - self.last) / self.refill_s)
        self.last = now
        if self.tokens < 1:
            time.sleep((1 - self.tokens) * self.refill_s)
            self.tokens, self.last = 1.0, time.monotonic()
        self.tokens -= 1


class Jolpica:
    def __init__(self) -> None:
        self.session = requests.Session()
        self.session.headers["User-Agent"] = USER_AGENT
        self.bucket = TokenBucket()
        self.requests_made = 0

    def get(self, path: str, **params: Any) -> dict:
        for attempt in range(1, 5):
            self.bucket.take()
            self.requests_made += 1
            resp = self.session.get(f"{BASE}/{path}.json", params=params, timeout=30)
            if resp.status_code == 429 or not resp.text.strip():
                time.sleep(float(resp.headers.get("Retry-After", 15 * attempt)))
                continue
            resp.raise_for_status()
            return resp.json()["MRData"]
        raise RuntimeError(f"Jolpica kept throttling {path}")

    def races(self, path: str) -> list[dict]:
        """All pages of a race table, re-merging races split across pages."""
        merged: dict[str, dict] = {}
        offset, total = 0, 1
        while offset < total:
            data = self.get(path, limit=PAGE, offset=offset)
            total = int(data["total"])
            for race in data["RaceTable"]["Races"]:
                existing = merged.get(race["round"])
                if existing is None:
                    merged[race["round"]] = dict(race)
                    continue
                for key in ("Results", "SprintResults", "QualifyingResults"):
                    if key in race:
                        existing[key] = existing.get(key, []) + race[key]
            offset += PAGE
        return [merged[k] for k in sorted(merged, key=int)]


def iso(date: str, t: str | None) -> datetime:
    return datetime.fromisoformat(f"{date}T{(t or '00:00:00Z').replace('Z', '+00:00')}")


def upsert(cur: psycopg.Cursor, sql: str, params: tuple) -> int:
    cur.execute(sql + " RETURNING id", params)
    return cur.fetchone()[0]


def ingest_season(conn: psycopg.Connection, api: Jolpica, year: int) -> None:
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO ingestion_runs (source_id, scope) VALUES ('jolpica', %s) RETURNING id", (f"f1:season:{year}",)
        )
        run_id = cur.fetchone()[0]
    conn.commit()
    start_requests = api.requests_made

    try:
        with conn.transaction(), conn.cursor() as cur:
            comp_id = upsert(
                cur,
                """INSERT INTO competitions (sport_slug, external_id, name) VALUES ('f1', 'wdc', 'Formula One World Championship')
                   ON CONFLICT (sport_slug, external_id) DO UPDATE SET name = EXCLUDED.name""",
                (),
            )
            schedule = api.get(str(year), limit=PAGE)["RaceTable"]["Races"]
            now = datetime.now(timezone.utc)
            complete = bool(schedule) and all(iso(r["date"], r.get("time")) < now for r in schedule)
            season_id = upsert(
                cur,
                """INSERT INTO seasons (competition_id, year, is_complete) VALUES (%s, %s, %s)
                   ON CONFLICT (competition_id, year) DO UPDATE SET is_complete = EXCLUDED.is_complete""",
                (comp_id, year, complete),
            )

            venue_ids: dict[str, int] = {}
            event_ids: dict[str, int] = {}
            for race in schedule:
                c = race["Circuit"]
                venue_ids[c["circuitId"]] = upsert(
                    cur,
                    """INSERT INTO venues (sport_slug, external_id, name, locality, country, latitude, longitude, info_url)
                       VALUES ('f1', %s, %s, %s, %s, %s, %s, %s)
                       ON CONFLICT (sport_slug, external_id) DO UPDATE SET name = EXCLUDED.name""",
                    (c["circuitId"], c["circuitName"], c["Location"]["locality"], c["Location"]["country"],
                     c["Location"]["lat"], c["Location"]["long"], c.get("url")),
                )
                starts = iso(race["date"], race.get("time"))
                event_ids[race["round"]] = upsert(
                    cur,
                    """INSERT INTO events (season_id, external_id, round, name, venue_id, starts_at, status)
                       VALUES (%s, %s, %s, %s, %s, %s, %s)
                       ON CONFLICT (season_id, external_id) DO UPDATE
                         SET name = EXCLUDED.name, starts_at = EXCLUDED.starts_at, status = EXCLUDED.status""",
                    (season_id, race["round"], int(race["round"]), race["raceName"], venue_ids[c["circuitId"]],
                     starts, "completed" if starts < now else "scheduled"),
                )
                sessions = {
                    "fp1": race.get("FirstPractice"), "fp2": race.get("SecondPractice"), "fp3": race.get("ThirdPractice"),
                    "sprint_qualifying": race.get("SprintQualifying") or race.get("SprintShootout"),
                    "sprint": race.get("Sprint"), "qualifying": race.get("Qualifying"),
                    "race": {"date": race["date"], "time": race.get("time")},
                }
                for kind, s in sessions.items():
                    if s:
                        cur.execute(
                            """INSERT INTO event_sessions (event_id, kind, starts_at) VALUES (%s, %s, %s)
                               ON CONFLICT (event_id, kind) DO UPDATE SET starts_at = EXCLUDED.starts_at""",
                            (event_ids[race["round"]], kind, iso(s["date"], s.get("time"))),
                        )

            athlete_ids: dict[str, int] = {}
            team_ids: dict[str, int] = {}

            def athlete(d: dict) -> int:
                if d["driverId"] not in athlete_ids:
                    athlete_ids[d["driverId"]] = upsert(
                        cur,
                        """INSERT INTO athletes (sport_slug, external_id, given_name, family_name, display_code,
                                                 permanent_number, nationality, date_of_birth, info_url)
                           VALUES ('f1', %s, %s, %s, %s, %s, %s, %s, %s)
                           ON CONFLICT (sport_slug, external_id) DO UPDATE
                             SET display_code = EXCLUDED.display_code, permanent_number = EXCLUDED.permanent_number""",
                        (d["driverId"], d["givenName"], d["familyName"], d.get("code"), d.get("permanentNumber"),
                         d.get("nationality"), d.get("dateOfBirth"), d.get("url")),
                    )
                return athlete_ids[d["driverId"]]

            def team(c: dict) -> int:
                if c["constructorId"] not in team_ids:
                    team_ids[c["constructorId"]] = upsert(
                        cur,
                        """INSERT INTO teams (sport_slug, external_id, name, nationality, info_url)
                           VALUES ('f1', %s, %s, %s, %s)
                           ON CONFLICT (sport_slug, external_id) DO UPDATE SET name = EXCLUDED.name""",
                        (c["constructorId"], c["name"], c.get("nationality"), c.get("url")),
                    )
                return team_ids[c["constructorId"]]

            def session_id(rnd: str, kind: str) -> int:
                cur.execute("SELECT id FROM event_sessions WHERE event_id = %s AND kind = %s", (event_ids[rnd], kind))
                return cur.fetchone()[0]

            def store_results(races: list[dict], key: str, kind: str) -> None:
                for race in races:
                    if race["round"] not in event_ids:
                        continue
                    sid = session_id(race["round"], kind)
                    for r in race.get(key, []):
                        a, t = athlete(r["Driver"]), team(r["Constructor"])
                        cur.execute(
                            "INSERT INTO team_memberships VALUES (%s, %s, %s) ON CONFLICT DO NOTHING", (a, t, season_id)
                        )
                        extra = {k: r[k] for k in ("grid", "laps", "Q1", "Q2", "Q3") if k in r}
                        cur.execute(
                            """INSERT INTO session_results (session_id, athlete_id, team_id, position, position_text, points, status, extra)
                               VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                               ON CONFLICT (session_id, athlete_id) DO UPDATE
                                 SET position = EXCLUDED.position, points = EXCLUDED.points, status = EXCLUDED.status, extra = EXCLUDED.extra""",
                            (sid, a, t, int(r["position"]) if r.get("position", "").isdigit() else None,
                             r.get("positionText", r.get("position", "")), float(r.get("points", 0)),
                             r.get("status"), json.dumps(extra)),
                        )
                        if kind == "race":
                            fl = r.get("FastestLap", {})
                            cur.execute(
                                """INSERT INTO f1_race_results (session_id, athlete_id, grid, laps, race_time,
                                                                fastest_lap_rank, fastest_lap_number, fastest_lap_time)
                                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                                   ON CONFLICT (session_id, athlete_id) DO NOTHING""",
                                (sid, a, int(r["grid"]) if r.get("grid") else None, int(r["laps"]) if r.get("laps") else None,
                                 r.get("Time", {}).get("time"), int(fl["rank"]) if fl.get("rank") else None,
                                 int(fl["lap"]) if fl.get("lap") else None, fl.get("Time", {}).get("time")),
                            )

            store_results(api.races(f"{year}/results"), "Results", "race")
            if year >= 2021:
                store_results(api.races(f"{year}/sprint"), "SprintResults", "sprint")
            if year >= 1994:
                store_results(api.races(f"{year}/qualifying"), "QualifyingResults", "qualifying")

            for kind, key, subject in (("driverStandings", "DriverStandings", "athlete"),
                                       ("constructorStandings", "ConstructorStandings", "team")):
                if kind == "constructorStandings" and year < 1958:
                    continue
                lists = api.get(f"{year}/{kind}", limit=PAGE)["StandingsTable"]["StandingsLists"]
                if not lists:
                    continue
                after_round = int(lists[0]["round"])
                for s in lists[0][key]:
                    sid = athlete(s["Driver"]) if subject == "athlete" else team(s["Constructor"])
                    cur.execute(
                        """INSERT INTO standings (season_id, after_round, subject_kind, subject_id, position, points, wins)
                           VALUES (%s, %s, %s, %s, %s, %s, %s)
                           ON CONFLICT (season_id, after_round, subject_kind, subject_id) DO UPDATE
                             SET position = EXCLUDED.position, points = EXCLUDED.points, wins = EXCLUDED.wins""",
                        (season_id, after_round, subject, sid, int(s["position"]) if s.get("position") else None,
                         float(s["points"]), int(s["wins"])),
                    )

        status, error = "succeeded", None
    except Exception as exc:  # recorded on the run row, then re-raised
        status, error = "failed", str(exc)
        raise
    finally:
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE ingestion_runs SET finished_at = now(), status = %s, requests_made = %s, error = %s WHERE id = %s",
                (status, api.requests_made - start_requests, error, run_id),
            )
        conn.commit()


def main(argv: list[str]) -> None:
    url = os.environ.get("DATABASE_URL")
    if not url:
        sys.exit("DATABASE_URL is not set")
    years = [int(a) for a in argv] or [datetime.now(timezone.utc).year]
    api = Jolpica()
    with psycopg.connect(url) as conn:
        for year in years:
            print(f"Ingesting {year}...", flush=True)
            ingest_season(conn, api, year)
            print(f"  done ({api.requests_made} requests so far)", flush=True)


if __name__ == "__main__":
    main(sys.argv[1:])
