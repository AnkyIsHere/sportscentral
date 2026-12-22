-- =====================================================================
-- SportsCentral — PostgreSQL schema
--
-- Sport-agnostic core model shared by every sport module, plus
-- sport-specific extension tables (prefixed with the sport slug, e.g. f1_*).
--
--   sports ─┬─ competitions ── seasons ─┬─ events ── event_sessions ── session_results
--           │                           └─ standings
--           ├─ teams ─┐
--           ├─ athletes ── team_memberships
--           └─ venues
--
--   users ── user_favourites / notification_subscriptions   (future accounts)
--   data_sources ── ingestion_runs                         (provenance)
--   api_cache                                              (used by the web app today)
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;   -- fuzzy search on names

-- ---------------------------------------------------------------------
-- Provenance
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS data_sources (
    id            TEXT PRIMARY KEY,                 -- 'jolpica', 'openf1', ...
    name          TEXT NOT NULL,
    base_url      TEXT NOT NULL,
    kind          TEXT NOT NULL CHECK (kind IN ('live', 'reference')),
    licence_note  TEXT
);

CREATE TABLE IF NOT EXISTS ingestion_runs (
    id            BIGSERIAL PRIMARY KEY,
    source_id     TEXT NOT NULL REFERENCES data_sources(id),
    scope         TEXT NOT NULL,                    -- e.g. 'f1:season:2026'
    started_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    finished_at   TIMESTAMPTZ,
    status        TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'succeeded', 'failed')),
    requests_made INTEGER NOT NULL DEFAULT 0,
    error         TEXT
);

-- ---------------------------------------------------------------------
-- Core sports model
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sports (
    slug          TEXT PRIMARY KEY,                 -- 'f1', 'cricket', ...
    name          TEXT NOT NULL,
    status        TEXT NOT NULL CHECK (status IN ('live', 'coming-soon')),
    accent_colour TEXT
);

CREATE TABLE IF NOT EXISTS competitions (
    id            BIGSERIAL PRIMARY KEY,
    sport_slug    TEXT NOT NULL REFERENCES sports(slug),
    external_id   TEXT NOT NULL,                    -- provider identifier
    name          TEXT NOT NULL,                    -- 'Formula One World Championship'
    UNIQUE (sport_slug, external_id)
);

CREATE TABLE IF NOT EXISTS seasons (
    id             BIGSERIAL PRIMARY KEY,
    competition_id BIGINT NOT NULL REFERENCES competitions(id),
    year           INTEGER NOT NULL,
    label          TEXT,                            -- e.g. '2025/26' for split-year sports
    is_complete    BOOLEAN NOT NULL DEFAULT false,
    UNIQUE (competition_id, year)
);

CREATE TABLE IF NOT EXISTS venues (
    id            BIGSERIAL PRIMARY KEY,
    sport_slug    TEXT NOT NULL REFERENCES sports(slug),
    external_id   TEXT NOT NULL,
    name          TEXT NOT NULL,
    locality      TEXT,
    country       TEXT,
    latitude      NUMERIC(9, 6),
    longitude     NUMERIC(9, 6),
    info_url      TEXT,
    UNIQUE (sport_slug, external_id)
);

CREATE TABLE IF NOT EXISTS teams (
    id            BIGSERIAL PRIMARY KEY,
    sport_slug    TEXT NOT NULL REFERENCES sports(slug),
    external_id   TEXT NOT NULL,
    name          TEXT NOT NULL,
    nationality   TEXT,
    primary_colour TEXT,
    logo_url      TEXT,
    info_url      TEXT,
    UNIQUE (sport_slug, external_id)
);
CREATE INDEX IF NOT EXISTS teams_name_trgm ON teams USING gin (name gin_trgm_ops);

CREATE TABLE IF NOT EXISTS athletes (
    id            BIGSERIAL PRIMARY KEY,
    sport_slug    TEXT NOT NULL REFERENCES sports(slug),
    external_id   TEXT NOT NULL,
    given_name    TEXT NOT NULL,
    family_name   TEXT NOT NULL,
    display_code  TEXT,                             -- e.g. 'HAM'
    permanent_number TEXT,
    nationality   TEXT,
    date_of_birth DATE,
    image_url     TEXT,
    info_url      TEXT,
    UNIQUE (sport_slug, external_id)
);
CREATE INDEX IF NOT EXISTS athletes_name_trgm ON athletes USING gin ((given_name || ' ' || family_name) gin_trgm_ops);

CREATE TABLE IF NOT EXISTS team_memberships (
    athlete_id    BIGINT NOT NULL REFERENCES athletes(id),
    team_id       BIGINT NOT NULL REFERENCES teams(id),
    season_id     BIGINT NOT NULL REFERENCES seasons(id),
    PRIMARY KEY (athlete_id, team_id, season_id)
);

-- A Grand Prix, a football match, a tennis tie...
CREATE TABLE IF NOT EXISTS events (
    id            BIGSERIAL PRIMARY KEY,
    season_id     BIGINT NOT NULL REFERENCES seasons(id),
    external_id   TEXT NOT NULL,
    round         INTEGER,
    name          TEXT NOT NULL,
    venue_id      BIGINT REFERENCES venues(id),
    starts_at     TIMESTAMPTZ NOT NULL,
    status        TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'completed', 'cancelled')),
    UNIQUE (season_id, external_id)
);
CREATE INDEX IF NOT EXISTS events_starts_at ON events (starts_at);

-- Practice / qualifying / sprint / race; innings; sets...
CREATE TABLE IF NOT EXISTS event_sessions (
    id            BIGSERIAL PRIMARY KEY,
    event_id      BIGINT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    kind          TEXT NOT NULL,                    -- 'race', 'qualifying', 'sprint', 'fp1'...
    starts_at     TIMESTAMPTZ,
    UNIQUE (event_id, kind)
);

CREATE TABLE IF NOT EXISTS session_results (
    session_id    BIGINT NOT NULL REFERENCES event_sessions(id) ON DELETE CASCADE,
    athlete_id    BIGINT NOT NULL REFERENCES athletes(id),
    team_id       BIGINT REFERENCES teams(id),
    position      INTEGER,                          -- NULL when not classified
    position_text TEXT NOT NULL,                    -- 'R', 'D', 'W' etc. for F1
    points        NUMERIC(6, 2) NOT NULL DEFAULT 0,
    status        TEXT,
    extra         JSONB NOT NULL DEFAULT '{}'::jsonb, -- sport-specific detail (grid, laps, Q1-Q3...)
    PRIMARY KEY (session_id, athlete_id)
);

-- Championship tables after a given round.
CREATE TABLE IF NOT EXISTS standings (
    season_id     BIGINT NOT NULL REFERENCES seasons(id),
    after_round   INTEGER NOT NULL,
    subject_kind  TEXT NOT NULL CHECK (subject_kind IN ('athlete', 'team')),
    subject_id    BIGINT NOT NULL,
    position      INTEGER,
    points        NUMERIC(7, 2) NOT NULL,
    wins          INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (season_id, after_round, subject_kind, subject_id)
);

-- ---------------------------------------------------------------------
-- Formula 1 extensions
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS f1_race_results (
    session_id    BIGINT NOT NULL,
    athlete_id    BIGINT NOT NULL,
    grid          INTEGER,
    laps          INTEGER,
    race_time     TEXT,
    fastest_lap_rank INTEGER,
    fastest_lap_number INTEGER,
    fastest_lap_time TEXT,
    PRIMARY KEY (session_id, athlete_id),
    FOREIGN KEY (session_id, athlete_id) REFERENCES session_results(session_id, athlete_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS f1_circuit_specs (
    venue_id      BIGINT PRIMARY KEY REFERENCES venues(id),
    length_km     NUMERIC(5, 3),
    corners       INTEGER,
    layout_year   INTEGER,
    source_id     TEXT NOT NULL REFERENCES data_sources(id)
);

-- ---------------------------------------------------------------------
-- Users & personalisation (future version)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email         TEXT UNIQUE NOT NULL,
    display_name  TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Keys match the web app's cookie format: '<sport>:<driver|team|athlete>:<external id>'
CREATE TABLE IF NOT EXISTS user_favourites (
    user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    favourite_key TEXT NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, favourite_key)
);

CREATE TABLE IF NOT EXISTS notification_subscriptions (
    id            BIGSERIAL PRIMARY KEY,
    user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sport_slug    TEXT NOT NULL REFERENCES sports(slug),
    topic         TEXT NOT NULL,                    -- 'session-start', 'result', 'favourite-update'
    target_key    TEXT,                             -- optional favourite key filter
    channel       TEXT NOT NULL CHECK (channel IN ('email', 'push', 'webhook')),
    lead_minutes  INTEGER NOT NULL DEFAULT 30,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- Response cache used by the Next.js data layer (src/lib/data/cache-store.ts)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS api_cache (
    cache_key     TEXT PRIMARY KEY,
    body          JSONB NOT NULL,
    fetched_at    TIMESTAMPTZ NOT NULL,
    expires_at    TIMESTAMPTZ                       -- NULL = never expires
);
CREATE INDEX IF NOT EXISTS api_cache_expires ON api_cache (expires_at);

-- Seed reference rows
INSERT INTO data_sources (id, name, base_url, kind) VALUES
    ('jolpica', 'Jolpica-F1', 'https://api.jolpi.ca/ergast/f1', 'live'),
    ('openf1', 'OpenF1', 'https://api.openf1.org/v1', 'live'),
    ('multiviewer', 'MultiViewer circuit data', 'https://api.multiviewer.app/api/v1', 'live'),
    ('reference', 'SportsCentral reference data', '', 'reference')
ON CONFLICT (id) DO NOTHING;

INSERT INTO sports (slug, name, status, accent_colour) VALUES
    ('f1', 'Formula 1', 'live', '#E10600'),
    ('cricket', 'Cricket', 'coming-soon', '#22C55E'),
    ('football', 'Football', 'coming-soon', '#3B82F6'),
    ('basketball', 'Basketball', 'coming-soon', '#F97316'),
    ('tennis', 'Tennis', 'coming-soon', '#EAB308'),
    ('motogp', 'MotoGP', 'coming-soon', '#A855F7')
ON CONFLICT (slug) DO NOTHING;
