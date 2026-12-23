import "server-only";
import { cache } from "react";
import { TTL } from "@/lib/data/fetcher";
import { DataError, mergeMeta, settle, type DataMeta, type Fetched } from "@/lib/data/types";
import { history, historyMeta, inSnapshot, snapshotConstructor, snapshotDriver, snapshotRace } from "./history";
import { jolpica, jolpicaAllRaces } from "./jolpica/client";
import type { JCircuit, JConstructor, JDriver, JRace } from "./jolpica/types";
import { getLatestSession, getLatestSessionDrivers, getMeetings, type OF1Meeting, type OF1Session } from "./openf1/client";
import { getCircuitInfo, type CircuitInfo } from "./openf1/multiviewer";
import {
  EMPTY_ENRICHMENT,
  lapTimeToMs,
  mapCircuit,
  mapDriver,
  mapQualifying,
  mapRace,
  mapResult,
  mapTeam,
  type Enrichment,
} from "./mappers";
import type {
  Champion,
  CompletedRace,
  ConstructorStandingRow,
  DriverCareer,
  DriverSeasonSummary,
  DriverStandingRow,
  F1Circuit,
  F1Driver,
  F1Race,
  F1TeamRef,
  LeaderRow,
  QualifyingRow,
  RaceResultRow,
} from "./models";

/**
 * Formula 1 data service.
 *
 * All functions run server-side only. They compose Jolpica-F1 (schedules,
 * results, standings, history) with OpenF1 (headshots, team colours, meetings)
 * and return `Fetched<T>` so pages can show provenance and freshness.
 * `react/cache` de-duplicates identical calls within one render.
 */

export const FIRST_SEASON = 1950;
export const FIRST_CONSTRUCTORS_SEASON = 1958;

const thisYear = () => new Date().getUTCFullYear();
const seasonTtl = (season: number) => (season < thisYear() ? TTL.archive : TTL.hour);
const ok = <T>(data: T, ...metas: (DataMeta | undefined)[]): Fetched<T> => ({ data, meta: mergeMeta(...metas) });

/* ------------------------------------------------------------------ */
/* Enrichment (OpenF1 headshots + team colours)                        */
/* ------------------------------------------------------------------ */

export const getEnrichment = cache(async (): Promise<Fetched<Enrichment>> => {
  const [drivers, lastRace] = await Promise.all([
    settle(getLatestSessionDrivers()),
    settle(jolpica("current/last/results", TTL.short, { limit: 100 })),
  ]);
  if (!drivers.ok) return ok(EMPTY_ENRICHMENT);

  const headshotByCode = new Map<string, string>();
  const colourByCode = new Map<string, string>();
  for (const d of drivers.value.data) {
    if (d.headshot_url) headshotByCode.set(d.name_acronym, d.headshot_url);
    if (d.team_colour) colourByCode.set(d.name_acronym, `#${d.team_colour}`);
  }

  // Map OpenF1 colours (keyed by driver) onto Jolpica constructor ids via the latest race line-up.
  const colourByTeam = new Map<string, string>();
  if (lastRace.ok) {
    for (const r of lastRace.value.data.RaceTable?.Races[0]?.Results ?? []) {
      const colour = r.Driver.code ? colourByCode.get(r.Driver.code) : undefined;
      if (colour && !colourByTeam.has(r.Constructor.constructorId)) colourByTeam.set(r.Constructor.constructorId, colour);
    }
  }
  return ok({ headshotByCode, colourByTeam }, drivers.value.meta, lastRace.ok ? lastRace.value.meta : undefined);
});

/* ------------------------------------------------------------------ */
/* Schedule                                                            */
/* ------------------------------------------------------------------ */

export const getSchedule = cache(async (season?: number): Promise<Fetched<{ season: number; races: F1Race[] }>> => {
  const res = await jolpica(season ? String(season) : "current", season ? seasonTtl(season) : TTL.hour, { limit: 100 });
  const races = (res.data.RaceTable?.Races ?? []).map(mapRace);
  return ok({ season: Number(res.data.RaceTable?.season ?? season ?? thisYear()), races }, res.meta);
});

export async function getCurrentSeason(): Promise<number> {
  const res = await settle(getSchedule());
  return res.ok ? res.value.data.season : thisYear();
}

/** The most recent season whose final race has been run. */
export async function getLastCompletedSeason(): Promise<number> {
  const res = await settle(getSchedule());
  if (!res.ok) return thisYear() - 1;
  const { season, races } = res.value.data;
  return races.length > 0 && races.every((r) => r.status === "completed") ? season : season - 1;
}

export function seasonRange(from: number, to: number): number[] {
  const out: number[] = [];
  for (let s = to; s >= from; s--) out.push(s);
  return out;
}

/* ------------------------------------------------------------------ */
/* Standings                                                           */
/* ------------------------------------------------------------------ */

const rawStandings = (kind: "driverStandings" | "constructorStandings", season: number, round?: number) =>
  jolpica(`${season}${round ? `/${round}` : ""}/${kind}`, seasonTtl(season), { limit: 100 });

export const getDriverStandings = cache(
  async (season: number): Promise<Fetched<{ season: number; round: number; rows: DriverStandingRow[] }>> => {
    const [enr, cur] = await Promise.all([getEnrichment(), rawStandings("driverStandings", season)]);
    const list = cur.data.StandingsTable?.StandingsLists[0];
    if (!list?.DriverStandings) return ok({ season, round: 0, rows: [] }, cur.meta);

    const round = Number(list.round);
    const [prev, last] = await Promise.all([
      round > 1 ? settle(rawStandings("driverStandings", season, round - 1)) : null,
      // Jolpica's per-driver constructor list is not chronological, so the
      // current team comes from the most recent race classification.
      settle(jolpica(`${season}/${round}/results`, seasonTtl(season), { limit: 100 })),
    ]);
    const prevPos = new Map<string, number>();
    if (prev?.ok)
      for (const s of prev.value.data.StandingsTable?.StandingsLists[0]?.DriverStandings ?? [])
        if (s.position) prevPos.set(s.Driver.driverId, Number(s.position));
    const lastTeam = new Map<string, JConstructor>();
    if (last.ok)
      for (const r of last.value.data.RaceTable?.Races[0]?.Results ?? []) lastTeam.set(r.Driver.driverId, r.Constructor);

    const rows = list.DriverStandings.map((s): DriverStandingRow => {
      const position = s.position ? Number(s.position) : null;
      const before = prevPos.get(s.Driver.driverId);
      const teams = s.Constructors.map((c) => mapTeam(c, enr.data));
      const latest = lastTeam.get(s.Driver.driverId);
      return {
        position,
        positionText: s.positionText,
        points: Number(s.points),
        wins: Number(s.wins),
        driver: mapDriver(s.Driver, enr.data),
        team: latest ? mapTeam(latest, enr.data) : (teams.at(-1) ?? null),
        teams,
        change: position !== null && before !== undefined ? before - position : null,
      };
    });
    return ok({ season, round, rows }, cur.meta, prev?.ok ? prev.value.meta : undefined, last.ok ? last.value.meta : undefined, enr.meta);
  },
);

export const getConstructorStandings = cache(
  async (season: number): Promise<Fetched<{ season: number; round: number; rows: ConstructorStandingRow[] }>> => {
    if (season < FIRST_CONSTRUCTORS_SEASON) return ok({ season, round: 0, rows: [] });
    const [enr, cur] = await Promise.all([getEnrichment(), rawStandings("constructorStandings", season)]);
    const list = cur.data.StandingsTable?.StandingsLists[0];
    if (!list?.ConstructorStandings) return ok({ season, round: 0, rows: [] }, cur.meta);

    const round = Number(list.round);
    const prevPos = new Map<string, number>();
    let prevMeta: DataMeta | undefined;
    if (round > 1) {
      const prev = await settle(rawStandings("constructorStandings", season, round - 1));
      if (prev.ok) {
        prevMeta = prev.value.meta;
        for (const s of prev.value.data.StandingsTable?.StandingsLists[0]?.ConstructorStandings ?? [])
          if (s.position) prevPos.set(s.Constructor.constructorId, Number(s.position));
      }
    }

    const rows = list.ConstructorStandings.map((s): ConstructorStandingRow => {
      const position = s.position ? Number(s.position) : null;
      const before = prevPos.get(s.Constructor.constructorId);
      return {
        position,
        positionText: s.positionText,
        points: Number(s.points),
        wins: Number(s.wins),
        team: mapTeam(s.Constructor, enr.data),
        change: position !== null && before !== undefined ? before - position : null,
      };
    });
    return ok({ season, round, rows }, cur.meta, prevMeta, enr.meta);
  },
);

/* ------------------------------------------------------------------ */
/* Results                                                             */
/* ------------------------------------------------------------------ */

function toCompleted(race: JRace, enr: Enrichment, key: "Results" | "SprintResults"): CompletedRace {
  return { ...mapRace(race), results: (race[key] ?? []).map((r) => mapResult(r, enr)) };
}

export const getLatestRaceResult = cache(async (): Promise<Fetched<CompletedRace | null>> => {
  const [enr, res] = await Promise.all([getEnrichment(), jolpica("current/last/results", TTL.short, { limit: 100 })]);
  const race = res.data.RaceTable?.Races[0];
  return ok(race ? toCompleted(race, enr.data, "Results") : null, res.meta, enr.meta);
});

export const getRaceResults = cache(async (season: number, round: number): Promise<Fetched<CompletedRace | null>> => {
  const [enr, res] = await Promise.all([getEnrichment(), jolpica(`${season}/${round}/results`, seasonTtl(season), { limit: 100 })]);
  const race = res.data.RaceTable?.Races[0];
  return ok(race ? toCompleted(race, enr.data, "Results") : null, res.meta, enr.meta);
});

export const getSprintResults = cache(async (season: number, round: number): Promise<Fetched<CompletedRace | null>> => {
  const [enr, res] = await Promise.all([getEnrichment(), jolpica(`${season}/${round}/sprint`, seasonTtl(season), { limit: 100 })]);
  const race = res.data.RaceTable?.Races[0];
  return ok(race ? toCompleted(race, enr.data, "SprintResults") : null, res.meta, enr.meta);
});

export const getQualifyingResults = cache(async (season: number, round: number): Promise<Fetched<QualifyingRow[]>> => {
  const [enr, res] = await Promise.all([
    getEnrichment(),
    jolpica(`${season}/${round}/qualifying`, seasonTtl(season), { limit: 100 }),
  ]);
  const rows = (res.data.RaceTable?.Races[0]?.QualifyingResults ?? []).map((q) => mapQualifying(q, enr.data));
  return ok(rows, res.meta, enr.meta);
});

export const getSeasonResults = cache(async (season: number): Promise<Fetched<CompletedRace[]>> => {
  const [enr, races] = await Promise.all([getEnrichment(), jolpicaAllRaces(`${season}/results`, seasonTtl(season))]);
  return ok(races.data.map((r) => toCompleted(r, enr.data, "Results")), races.meta, enr.meta);
});

export const getSeasonSprints = cache(async (season: number): Promise<Fetched<CompletedRace[]>> => {
  if (season < 2021) return ok([]);
  const [enr, races] = await Promise.all([getEnrichment(), jolpicaAllRaces(`${season}/sprint`, seasonTtl(season))]);
  return ok(races.data.map((r) => toCompleted(r, enr.data, "SprintResults")), races.meta, enr.meta);
});

/* ------------------------------------------------------------------ */
/* History snapshot + live seasons                                     */
/* ------------------------------------------------------------------ */

/** Race results of every season newer than the history snapshot (usually none or one). */
const getPostSnapshotResults = cache(async (): Promise<Fetched<CompletedRace[]>> => {
  const current = await getCurrentSeason();
  const seasons = seasonRange(history.throughSeason + 1, current).reverse();
  const lists = await Promise.all(seasons.map((s) => getSeasonResults(s)));
  return ok(lists.flatMap((l) => l.data), historyMeta, ...lists.map((l) => l.meta));
});

export interface FinishCounts {
  wins: number;
  podiums: number;
  /** Races started from grid P1. */
  poles: number;
}

/** All-time wins, podiums and poles per driver or per constructor: snapshot plus live seasons. */
const getFinishTallies = cache(async (by: "driver" | "constructor"): Promise<Fetched<Map<string, FinishCounts>>> => {
  const live = await getPostSnapshotResults();
  const counts = new Map<string, FinishCounts>();
  const add = (key: string, field: keyof FinishCounts) => {
    const c = counts.get(key) ?? { wins: 0, podiums: 0, poles: 0 };
    c[field]++;
    counts.set(key, c);
  };
  for (const [, , position, driverId, constructorId] of history.podiums) {
    const key = by === "driver" ? driverId : constructorId;
    add(key, "podiums");
    if (position === 1) add(key, "wins");
  }
  for (const [, , driverId, constructorId] of history.poles) add(by === "driver" ? driverId : constructorId, "poles");
  for (const race of live.data)
    for (const r of race.results) {
      const key = by === "driver" ? r.driver.id : r.team.id;
      if (r.position === 1) add(key, "wins");
      if (r.position !== null && r.position <= 3) add(key, "podiums");
      if (r.grid === 1) add(key, "poles");
    }
  return ok(counts, live.meta);
});

/* ------------------------------------------------------------------ */
/* Points progression (charts + points-per-race table)                 */
/* ------------------------------------------------------------------ */

export interface ProgressionSeries {
  id: string;
  name: string;
  short: string;
  colour: string;
}

export interface SeasonProgression {
  rounds: { round: number; name: string; short: string }[];
  drivers: ProgressionSeries[];
  teams: ProgressionSeries[];
  /** Cumulative points per round, keyed by driver id. */
  driverCumulative: Record<string, number | string>[];
  teamCumulative: Record<string, number | string>[];
  /** Points scored in each round (race + sprint), keyed driverId -> round -> points. */
  driverPerRound: Record<string, Record<number, number>>;
}

const shortRaceName = (name: string) => name.replace(" Grand Prix", "").replace("Grand Prix of ", "");

export const getSeasonProgression = cache(async (season: number): Promise<Fetched<SeasonProgression>> => {
  const [races, sprints] = await Promise.all([getSeasonResults(season), settle(getSeasonSprints(season))]);
  const sprintList = sprints.ok ? sprints.value.data : [];

  const driverPerRound: Record<string, Record<number, number>> = {};
  const teamPerRound: Record<string, Record<number, number>> = {};
  const driverInfo = new Map<string, ProgressionSeries>();
  const teamInfo = new Map<string, ProgressionSeries>();

  const tally = (round: number, rows: RaceResultRow[]) => {
    for (const r of rows) {
      (driverPerRound[r.driver.id] ??= {})[round] = (driverPerRound[r.driver.id][round] ?? 0) + r.points;
      (teamPerRound[r.team.id] ??= {})[round] = (teamPerRound[r.team.id][round] ?? 0) + r.points;
      driverInfo.set(r.driver.id, {
        id: r.driver.id,
        name: r.driver.fullName,
        short: r.driver.code ?? r.driver.lastName.slice(0, 3).toUpperCase(),
        colour: r.team.colour,
      });
      teamInfo.set(r.team.id, { id: r.team.id, name: r.team.name, short: r.team.name, colour: r.team.colour });
    }
  };
  for (const race of races.data) tally(race.round, race.results);
  for (const sprint of sprintList) tally(sprint.round, sprint.results);

  const rounds = races.data.map((r) => ({ round: r.round, name: r.name, short: shortRaceName(r.name) }));
  const cumulative = (perRound: Record<string, Record<number, number>>) => {
    const running: Record<string, number> = {};
    return rounds.map(({ round, short }) => {
      const point: Record<string, number | string> = { round, label: short };
      for (const id of Object.keys(perRound)) {
        running[id] = (running[id] ?? 0) + (perRound[id][round] ?? 0);
        point[id] = Math.round(running[id] * 10) / 10;
      }
      return point;
    });
  };

  const total = (perRound: Record<string, Record<number, number>>, id: string) =>
    Object.values(perRound[id] ?? {}).reduce((a, b) => a + b, 0);

  const drivers = [...driverInfo.values()].sort((a, b) => total(driverPerRound, b.id) - total(driverPerRound, a.id));
  const teams = [...teamInfo.values()].sort((a, b) => total(teamPerRound, b.id) - total(teamPerRound, a.id));

  return ok(
    {
      rounds,
      drivers,
      teams,
      driverCumulative: cumulative(driverPerRound),
      teamCumulative: cumulative(teamPerRound),
      driverPerRound,
    },
    races.meta,
    sprints.ok ? sprints.value.meta : undefined,
  );
});

/* ------------------------------------------------------------------ */
/* Drivers                                                             */
/* ------------------------------------------------------------------ */

export const getDriver = cache(async (driverId: string): Promise<Fetched<F1Driver | null>> => {
  const known = history.drivers.find((d) => d.driverId === driverId);
  if (known) {
    const enr = await getEnrichment();
    return ok(mapDriver(known, enr.data), historyMeta, enr.meta);
  }
  const [enr, res] = await Promise.all([getEnrichment(), jolpica(`drivers/${encodeURIComponent(driverId)}`, TTL.week)]);
  const d = res.data.DriverTable?.Drivers[0];
  return ok(d ? mapDriver(d, enr.data) : null, res.meta, enr.meta);
});

/** Season champion row (position 1 of the final standings). */
export const getSeasonChampion = cache(async (season: number): Promise<Fetched<Champion | null>> => {
  if (inSnapshot(season)) {
    const c = history.driverChampions.find(([s]) => s === season);
    if (!c) return ok(null, historyMeta);
    const [, driverId, constructorId, points, wins] = c;
    const d = snapshotDriver(driverId);
    const teamName = constructorId ? snapshotConstructor(constructorId).name : null;
    return ok({ season, id: driverId, name: `${d.givenName} ${d.familyName}`, teamName, points, wins }, historyMeta);
  }
  const res = await jolpica(`${season}/driverStandings/1`, seasonTtl(season));
  const s = res.data.StandingsTable?.StandingsLists[0]?.DriverStandings?.[0];
  if (!s) return ok(null, res.meta);
  return ok(
    {
      season,
      id: s.Driver.driverId,
      name: `${s.Driver.givenName} ${s.Driver.familyName}`,
      teamName: s.Constructors.at(-1)?.name ?? null,
      points: Number(s.points),
      wins: Number(s.wins),
    },
    res.meta,
  );
});

export const getConstructorChampion = cache(async (season: number): Promise<Fetched<Champion | null>> => {
  if (season < FIRST_CONSTRUCTORS_SEASON) return ok(null);
  if (inSnapshot(season)) {
    const row = history.constructorStandings[season]?.find(([, position]) => position === 1);
    if (!row) return ok(null, historyMeta);
    const [constructorId, , , points, wins] = row;
    return ok({ season, id: constructorId, name: snapshotConstructor(constructorId).name, teamName: null, points, wins }, historyMeta);
  }
  const res = await jolpica(`${season}/constructorStandings/1`, seasonTtl(season));
  const s = res.data.StandingsTable?.StandingsLists[0]?.ConstructorStandings?.[0];
  if (!s) return ok(null, res.meta);
  return ok(
    {
      season,
      id: s.Constructor.constructorId,
      name: s.Constructor.name,
      teamName: null,
      points: Number(s.points),
      wins: Number(s.wins),
    },
    res.meta,
  );
});

export const getDriverCareer = cache(async (driverId: string): Promise<Fetched<DriverCareer>> => {
  const [enr, races, lastCompleted] = await Promise.all([
    getEnrichment(),
    jolpicaAllRaces(`drivers/${encodeURIComponent(driverId)}/results`, TTL.day),
    getLastCompletedSeason(),
  ]);

  const bySeason = new Map<number, DriverSeasonSummary>();
  let wins = 0, podiums = 0, poles = 0, points = 0, fastestLaps = 0;
  let bestFinish: number | null = null;

  for (const race of races.data) {
    const r = race.Results?.[0];
    if (!r) continue;
    const season = Number(race.season);
    const pos = r.position ? Number(r.position) : null;
    const summary = bySeason.get(season) ?? { season, teams: [], races: 0, wins: 0, podiums: 0, poles: 0, points: 0 };
    summary.races++;
    summary.points += Number(r.points);
    if (!summary.teams.some((t) => t.id === r.Constructor.constructorId)) summary.teams.push(mapTeam(r.Constructor, enr.data));
    if (pos === 1) (wins++, summary.wins++);
    if (pos !== null && pos <= 3) (podiums++, summary.podiums++);
    if (r.grid === "1") (poles++, summary.poles++);
    if (r.FastestLap?.rank === "1") fastestLaps++;
    if (pos !== null && (bestFinish === null || pos < bestFinish)) bestFinish = pos;
    points += Number(r.points);
    bySeason.set(season, summary);
  }

  const seasons = [...bySeason.values()].sort((a, b) => a.season - b.season);
  // Not settled individually: a missing season would silently undercount titles.
  const champChecks = await Promise.all(
    seasons.filter((s) => s.season <= lastCompleted).map((s) => getSeasonChampion(s.season)),
  );
  const titles = champChecks.filter((c) => c.data?.id === driverId).map((c) => c.data!.season);

  const first = races.data[0];
  const last = races.data.at(-1);
  return ok(
    {
      starts: races.data.length,
      wins,
      podiums,
      poles,
      points: Math.round(points * 10) / 10,
      fastestLaps,
      bestFinish,
      titles,
      firstRace: first ? { season: Number(first.season), name: first.raceName } : null,
      lastRace: last ? { season: Number(last.season), name: last.raceName } : null,
      seasons,
    },
    races.meta,
    ...champChecks.map((c) => c.meta),
  );
});

/** Titles, wins, podiums and poles only — cheap enough to show on every driver card. */
export const getDriverCareerTotals = cache(async (driverId: string): Promise<Fetched<FinishCounts & { titles: number[] }>> => {
  const [tallies, lastCompleted, current] = await Promise.all([getFinishTallies("driver"), getLastCompletedSeason(), getCurrentSeason()]);
  // Not settled individually: a missing season would silently undercount titles.
  const liveChampions = await Promise.all(
    seasonRange(history.throughSeason + 1, Math.min(lastCompleted, current)).map((s) => getSeasonChampion(s)),
  );
  const titles = [
    ...history.driverChampions.filter(([, id]) => id === driverId).map(([season]) => season),
    ...liveChampions.filter((c) => c.data?.id === driverId).map((c) => c.data!.season),
  ];
  const counts = tallies.data.get(driverId) ?? { wins: 0, podiums: 0, poles: 0 };
  return ok({ ...counts, titles }, tallies.meta, ...liveChampions.map((c) => c.meta));
});

export const getDriverSeasonResults = cache(async (driverId: string, season: number): Promise<Fetched<CompletedRace[]>> => {
  const [enr, races] = await Promise.all([
    getEnrichment(),
    jolpicaAllRaces(`${season}/drivers/${encodeURIComponent(driverId)}/results`, seasonTtl(season)),
  ]);
  return ok(races.data.map((r) => toCompleted(r, enr.data, "Results")), races.meta, enr.meta);
});

/* ------------------------------------------------------------------ */
/* Constructors                                                        */
/* ------------------------------------------------------------------ */

export const getConstructor = cache(async (teamId: string): Promise<Fetched<(F1TeamRef & { nationality: string | null; wikiUrl: string | null }) | null>> => {
  const known = history.constructors.find((c) => c.constructorId === teamId);
  if (known) {
    const enr = await getEnrichment();
    return ok({ ...mapTeam(known, enr.data), nationality: known.nationality ?? null, wikiUrl: known.url ?? null }, historyMeta, enr.meta);
  }
  const [enr, res] = await Promise.all([getEnrichment(), jolpica(`constructors/${encodeURIComponent(teamId)}`, TTL.week)]);
  const c = res.data.ConstructorTable?.Constructors[0];
  return ok(c ? { ...mapTeam(c, enr.data), nationality: c.nationality ?? null, wikiUrl: c.url ?? null } : null, res.meta, enr.meta);
});

export const getConstructorCareer = cache(async (teamId: string): Promise<Fetched<FinishCounts>> => {
  const tallies = await getFinishTallies("constructor");
  return ok(tallies.data.get(teamId) ?? { wins: 0, podiums: 0, poles: 0 }, tallies.meta);
});

/** Championship position per season for every constructor, over a range of seasons. */
export const getConstructorHistory = cache(async (fromSeason: number, toSeason: number) => {
  const seasons = seasonRange(Math.max(fromSeason, FIRST_CONSTRUCTORS_SEASON), toSeason).reverse();
  type Row = { teamId: string; position: number | null; points: number; wins: number };
  const results = await Promise.all(
    seasons.map(async (s) => {
      if (inSnapshot(s)) {
        const rows: Row[] = (history.constructorStandings[s] ?? []).map(([teamId, position, , points, wins]) => ({ teamId, position, points, wins }));
        return { ok: true as const, value: { data: rows, meta: historyMeta } };
      }
      const live = await settle(getConstructorStandings(s));
      if (!live.ok) return live;
      const rows: Row[] = live.value.data.rows.map((r) => ({ teamId: r.team.id, position: r.position, points: r.points, wins: r.wins }));
      return { ok: true as const, value: { data: rows, meta: live.value.meta } };
    }),
  );
  const pending = results.find((r) => !r.ok && r.error.includes("still being downloaded"));
  if (pending && !pending.ok) throw new DataError(pending.error, "jolpica", "pending");
  const byTeam: Record<string, { season: number; position: number | null; points: number; wins: number }[]> = {};
  const metas: DataMeta[] = [];
  results.forEach((r, i) => {
    if (!r.ok) return;
    metas.push(r.value.meta);
    for (const row of r.value.data)
      (byTeam[row.teamId] ??= []).push({ season: seasons[i], position: row.position, points: row.points, wins: row.wins });
  });
  return ok({ seasons, history: byTeam }, ...metas);
});

/* ------------------------------------------------------------------ */
/* Circuits                                                            */
/* ------------------------------------------------------------------ */

export const getSeasonCircuits = cache(async (season: number): Promise<Fetched<F1Circuit[]>> => {
  const res = await jolpica(`${season}/circuits`, seasonTtl(season), { limit: 100 });
  return ok((res.data.CircuitTable?.Circuits ?? []).map(mapCircuit), res.meta);
});

export const getCircuit = cache(async (circuitId: string): Promise<Fetched<F1Circuit | null>> => {
  const known = history.circuits.find((c) => c.circuitId === circuitId);
  if (known) return ok(mapCircuit(known), historyMeta);
  const res = await jolpica(`circuits/${encodeURIComponent(circuitId)}`, TTL.week);
  const c = res.data.CircuitTable?.Circuits[0];
  return ok(c ? mapCircuit(c) : null, res.meta);
});

export interface CircuitWinner {
  season: number;
  round: number;
  raceName: string;
  driver: F1Driver;
  team: F1TeamRef;
  time: string | null;
}

export interface CircuitFastestLap {
  season: number;
  driver: F1Driver;
  team: F1TeamRef;
  time: string;
  ms: number;
}

export const getCircuitHistory = cache(async (circuitId: string) => {
  const [enr, live] = await Promise.all([getEnrichment(), getPostSnapshotResults()]);
  const atCircuit = (season: number, round: number) => snapshotRace(season, round)?.[3] === circuitId;

  const winners: CircuitWinner[] = [];
  for (const [season, round, position, driverId, constructorId, time] of history.podiums) {
    if (position !== 1 || !atCircuit(season, round)) continue;
    winners.push({
      season,
      round,
      raceName: snapshotRace(season, round)![2],
      driver: mapDriver(snapshotDriver(driverId), enr.data),
      team: mapTeam(snapshotConstructor(constructorId), enr.data),
      time,
    });
  }

  const fastestLaps: CircuitFastestLap[] = [];
  for (const [season, round, driverId, constructorId, time] of history.fastestLaps) {
    const ms = lapTimeToMs(time);
    if (!atCircuit(season, round) || ms === null) continue;
    fastestLaps.push({ season, driver: mapDriver(snapshotDriver(driverId), enr.data), team: mapTeam(snapshotConstructor(constructorId), enr.data), time, ms });
  }

  for (const race of live.data) {
    if (race.circuit.id !== circuitId) continue;
    const winner = race.results.find((r) => r.position === 1);
    if (winner) winners.push({ season: race.season, round: race.round, raceName: race.name, driver: winner.driver, team: winner.team, time: winner.time });
    const fastest = race.results.find((r) => r.fastestLap?.rank === 1);
    const ms = lapTimeToMs(fastest?.fastestLap?.time);
    if (fastest?.fastestLap?.time && ms !== null) fastestLaps.push({ season: race.season, driver: fastest.driver, team: fastest.team, time: fastest.fastestLap.time, ms });
  }

  winners.sort((a, b) => b.season - a.season || b.round - a.round);
  fastestLaps.sort((a, b) => b.season - a.season);
  return ok({ winners, fastestLaps }, live.meta, enr.meta);
});

/** Matches a Jolpica race to its OpenF1 meeting by date, then loads circuit geometry. */
export const getCircuitLayout = cache(
  async (race: F1Race): Promise<Fetched<{ meeting: OF1Meeting; info: CircuitInfo | null } | null>> => {
    if (race.season < 2023) return ok(null);
    const meetings = await getMeetings(race.season);
    const raceDay = race.startsAt.slice(0, 10);
    const meeting = meetings.data.find((m) => {
      const start = m.date_start.slice(0, 10);
      const end = (m.date_end ?? m.date_start).slice(0, 10);
      return raceDay >= start && raceDay <= end && !m.meeting_name.toLowerCase().includes("testing");
    });
    if (!meeting) return ok(null, meetings.meta);
    const info = await settle(getCircuitInfo(meeting.circuit_key, race.season));
    return ok({ meeting, info: info.ok ? info.value.data : null }, meetings.meta, info.ok ? info.value.meta : undefined);
  },
);

/* ------------------------------------------------------------------ */
/* Historical records                                                  */
/* ------------------------------------------------------------------ */

async function collectChampions(seasons: number[], fn: (s: number) => Promise<Fetched<Champion | null>>) {
  const results = await Promise.allSettled(seasons.map(fn));
  // Prefer an auto-refreshing "loading" state over a list with gaps while the archive downloads.
  const pending = results.find((r) => r.status === "rejected" && r.reason instanceof DataError && r.reason.kind === "pending");
  if (pending) throw (pending as PromiseRejectedResult).reason;
  const champions: Champion[] = [];
  const metas: DataMeta[] = [];
  let missing = 0;
  for (const r of results) {
    if (r.status === "rejected") { missing++; continue; }
    metas.push(r.value.meta);
    if (r.value.data) champions.push(r.value.data);
  }
  return ok({ champions, missing }, ...metas);
}

export const getDriverChampions = cache(async () => {
  const last = await getLastCompletedSeason();
  return collectChampions(seasonRange(FIRST_SEASON, last), getSeasonChampion);
});

export const getConstructorChampions = cache(async () => {
  const last = await getLastCompletedSeason();
  return collectChampions(seasonRange(FIRST_CONSTRUCTORS_SEASON, last), getConstructorChampion);
});

export type LeaderKind = "wins" | "podiums" | "poles";

export const getAllTimeLeaders = cache(async (kind: LeaderKind, top = 15): Promise<Fetched<LeaderRow[]>> => {
  const [tallies, live] = await Promise.all([getFinishTallies("driver"), getPostSnapshotResults()]);
  const liveDrivers = new Map(live.data.flatMap((race) => race.results.map((r) => [r.driver.id, r.driver] as const)));
  const rows: LeaderRow[] = [...tallies.data].map(([id, counts]) => {
    const d = snapshotDriver(id);
    const fallback = liveDrivers.get(id);
    return {
      id,
      name: d.givenName ? `${d.givenName} ${d.familyName}` : (fallback?.fullName ?? id),
      nationality: d.nationality ?? fallback?.nationality ?? null,
      count: counts[kind],
    };
  });
  return ok(rows.filter((r) => r.count > 0).sort((a, b) => b.count - a.count).slice(0, top), tallies.meta);
});

/* ------------------------------------------------------------------ */
/* Homepage helpers                                                    */
/* ------------------------------------------------------------------ */

/** Points scored over the last N completed rounds (race + sprint) — used for "in form". */
export const getInForm = cache(async (lastN = 3) => {
  const season = await getCurrentSeason();
  const prog = await getSeasonProgression(season);
  const rounds = prog.data.rounds.slice(-lastN).map((r) => r.round);
  const totals = prog.data.drivers.map((d) => ({
    ...d,
    points: rounds.reduce((sum, r) => sum + (prog.data.driverPerRound[d.id]?.[r] ?? 0), 0),
  }));
  totals.sort((a, b) => b.points - a.points);
  const teamTotals = new Map<string, { id: string; name: string; colour: string; points: number }>();
  const lastRaces = (await getSeasonResults(season)).data.filter((r) => rounds.includes(r.round));
  for (const race of lastRaces)
    for (const r of race.results) {
      const t = teamTotals.get(r.team.id) ?? { id: r.team.id, name: r.team.name, colour: r.team.colour, points: 0 };
      t.points += r.points;
      teamTotals.set(r.team.id, t);
    }
  return ok(
    {
      season,
      rounds: prog.data.rounds.filter((r) => rounds.includes(r.round)),
      drivers: totals.slice(0, 5),
      teams: [...teamTotals.values()].sort((a, b) => b.points - a.points).slice(0, 3),
    },
    prog.meta,
  );
});

/** OpenF1 session that is running right now, if any. */
export async function getLiveSession(): Promise<Fetched<OF1Session | null>> {
  const res = await getLatestSession();
  const now = Date.now();
  const s = res.data[0];
  const live = s && !s.is_cancelled && new Date(s.date_start).getTime() <= now && now <= new Date(s.date_end).getTime();
  return ok(live ? s : null, res.meta);
}

/* ------------------------------------------------------------------ */
/* Search index                                                        */
/* ------------------------------------------------------------------ */

function withExtras<T>(base: T[], extras: T[], id: (x: T) => string): T[] {
  const seen = new Set(base.map(id));
  return [...base, ...extras.filter((x) => !seen.has(id(x)))];
}

/** Every driver, constructor and circuit: the snapshot directory plus this season's newcomers. */
export const getSearchIndex = cache(async () => {
  const [drivers, constructors, circuits] = await Promise.all([
    settle(jolpica("current/drivers", TTL.day, { limit: 100 })),
    settle(jolpica("current/constructors", TTL.day, { limit: 100 })),
    settle(jolpica("current/circuits", TTL.day, { limit: 100 })),
  ]);
  const extraDrivers: JDriver[] = drivers.ok ? (drivers.value.data.DriverTable?.Drivers ?? []) : [];
  const extraTeams: JConstructor[] = constructors.ok ? (constructors.value.data.ConstructorTable?.Constructors ?? []) : [];
  const extraCircuits: JCircuit[] = circuits.ok ? (circuits.value.data.CircuitTable?.Circuits ?? []) : [];
  return ok(
    {
      drivers: withExtras(history.drivers, extraDrivers, (d) => d.driverId),
      constructors: withExtras(history.constructors, extraTeams, (c) => c.constructorId),
      circuits: withExtras(history.circuits, extraCircuits, (c) => c.circuitId).map(mapCircuit),
    },
    historyMeta,
    drivers.ok ? drivers.value.meta : undefined,
    constructors.ok ? constructors.value.meta : undefined,
    circuits.ok ? circuits.value.meta : undefined,
  );
});
