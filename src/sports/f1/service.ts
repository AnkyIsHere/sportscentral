import "server-only";
import { cache } from "react";
import { TTL } from "@/lib/data/fetcher";
import { DataError, mergeMeta, settle, type DataMeta, type Fetched } from "@/lib/data/types";
import { jolpica, jolpicaAllRaces, jolpicaCount } from "./jolpica/client";
import type { JConstructor, JDriver, JRace } from "./jolpica/types";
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
  const [enr, res] = await Promise.all([getEnrichment(), jolpica(`drivers/${encodeURIComponent(driverId)}`, TTL.week)]);
  const d = res.data.DriverTable?.Drivers[0];
  return ok(d ? mapDriver(d, enr.data) : null, res.meta, enr.meta);
});

/** Season champion row (position 1 of the final standings). */
export const getSeasonChampion = cache(async (season: number): Promise<Fetched<Champion | null>> => {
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
  const [enr, res] = await Promise.all([getEnrichment(), jolpica(`constructors/${encodeURIComponent(teamId)}`, TTL.week)]);
  const c = res.data.ConstructorTable?.Constructors[0];
  return ok(c ? { ...mapTeam(c, enr.data), nationality: c.nationality ?? null, wikiUrl: c.url ?? null } : null, res.meta, enr.meta);
});

export const getConstructorCareer = cache(async (teamId: string) => {
  const id = encodeURIComponent(teamId);
  const [wins, p2, p3, poles] = await Promise.all([
    jolpicaCount(`constructors/${id}/results/1`, TTL.day),
    jolpicaCount(`constructors/${id}/results/2`, TTL.day),
    jolpicaCount(`constructors/${id}/results/3`, TTL.day),
    jolpicaCount(`constructors/${id}/grid/1/results`, TTL.day),
  ]);
  return ok(
    { wins: wins.data, podiums: wins.data + p2.data + p3.data, poles: poles.data },
    wins.meta, p2.meta, p3.meta, poles.meta,
  );
});

/** Championship position per season for every constructor, over a range of seasons. */
export const getConstructorHistory = cache(async (fromSeason: number, toSeason: number) => {
  const seasons = seasonRange(Math.max(fromSeason, FIRST_CONSTRUCTORS_SEASON), toSeason).reverse();
  const results = await Promise.all(seasons.map((s) => settle(getConstructorStandings(s))));
  const pending = results.find((r) => !r.ok && r.error.includes("still being downloaded"));
  if (pending && !pending.ok) throw new DataError(pending.error, "jolpica", "pending");
  const history: Record<string, { season: number; position: number | null; points: number; wins: number }[]> = {};
  const metas: DataMeta[] = [];
  results.forEach((r, i) => {
    if (!r.ok) return;
    metas.push(r.value.meta);
    for (const row of r.value.data.rows)
      (history[row.team.id] ??= []).push({ season: seasons[i], position: row.position, points: row.points, wins: row.wins });
  });
  return ok({ seasons, history }, ...metas);
});

/* ------------------------------------------------------------------ */
/* Circuits                                                            */
/* ------------------------------------------------------------------ */

export const getSeasonCircuits = cache(async (season: number): Promise<Fetched<F1Circuit[]>> => {
  const res = await jolpica(`${season}/circuits`, seasonTtl(season), { limit: 100 });
  return ok((res.data.CircuitTable?.Circuits ?? []).map(mapCircuit), res.meta);
});

export const getCircuit = cache(async (circuitId: string): Promise<Fetched<F1Circuit | null>> => {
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
  const id = encodeURIComponent(circuitId);
  const [enr, winners, fastest] = await Promise.all([
    getEnrichment(),
    jolpicaAllRaces(`circuits/${id}/results/1`, TTL.week),
    settle(jolpicaAllRaces(`circuits/${id}/fastest/1/results`, TTL.week)),
  ]);

  const winnerRows: CircuitWinner[] = winners.data
    .filter((r) => r.Results?.[0])
    .map((r) => {
      const res = r.Results![0];
      return {
        season: Number(r.season),
        round: Number(r.round),
        raceName: r.raceName,
        driver: mapDriver(res.Driver, enr.data),
        team: mapTeam(res.Constructor, enr.data),
        time: res.Time?.time ?? null,
      };
    })
    .reverse();

  const fastestLaps: CircuitFastestLap[] = fastest.ok
    ? fastest.value.data
        .flatMap((r) =>
          (r.Results ?? []).map((res) => ({
            season: Number(r.season),
            driver: mapDriver(res.Driver, enr.data),
            team: mapTeam(res.Constructor, enr.data),
            time: res.FastestLap?.Time?.time ?? "",
            ms: lapTimeToMs(res.FastestLap?.Time?.time) ?? Infinity,
          })),
        )
        .filter((f) => Number.isFinite(f.ms))
        .sort((a, b) => b.season - a.season)
    : [];

  return ok({ winners: winnerRows, fastestLaps }, winners.meta, fastest.ok ? fastest.value.meta : undefined, enr.meta);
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

function countLeaders(races: JRace[][]): LeaderRow[] {
  const counts = new Map<string, LeaderRow>();
  for (const list of races)
    for (const race of list)
      for (const r of race.Results ?? []) {
        const d: JDriver = r.Driver;
        const row = counts.get(d.driverId) ?? { id: d.driverId, name: `${d.givenName} ${d.familyName}`, nationality: d.nationality ?? null, count: 0 };
        row.count++;
        counts.set(d.driverId, row);
      }
  return [...counts.values()].sort((a, b) => b.count - a.count);
}

export type LeaderKind = "wins" | "podiums" | "poles";

export const getAllTimeLeaders = cache(async (kind: LeaderKind, top = 15): Promise<Fetched<LeaderRow[]>> => {
  const paths = kind === "wins" ? ["results/1"] : kind === "podiums" ? ["results/1", "results/2", "results/3"] : ["grid/1/results"];
  const lists = [];
  for (const p of paths) lists.push(await jolpicaAllRaces(p, TTL.week));
  return ok(countLeaders(lists.map((l) => l.data)).slice(0, top), ...lists.map((l) => l.meta));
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

async function allPages<T>(path: string, pick: (d: import("./jolpica/types").MRData) => T[]): Promise<Fetched<T[]>> {
  const first = await jolpica(path, TTL.week, { limit: 100, offset: 0 });
  const out = [...pick(first.data)];
  const metas = [first.meta];
  for (let offset = 100; offset < Number(first.data.total); offset += 100) {
    const page = await jolpica(path, TTL.week, { limit: 100, offset });
    out.push(...pick(page.data));
    metas.push(page.meta);
  }
  return ok(out, ...metas);
}

export const getSearchIndex = cache(async () => {
  const [drivers, constructors, circuits] = await Promise.all([
    allPages<JDriver>("drivers", (d) => d.DriverTable?.Drivers ?? []),
    allPages<JConstructor>("constructors", (d) => d.ConstructorTable?.Constructors ?? []),
    allPages("circuits", (d) => d.CircuitTable?.Circuits ?? []),
  ]);
  return ok({ drivers: drivers.data, constructors: constructors.data, circuits: circuits.data.map(mapCircuit) }, drivers.meta, constructors.meta, circuits.meta);
});
