import type { JCircuit, JConstructor, JDriver, JQualifyingResult, JRace, JResult } from "./jolpica/types";
import type { F1Circuit, F1Driver, F1Race, F1Session, F1TeamRef, QualifyingRow, RaceResultRow, RaceStatus } from "./models";
import { NEUTRAL_TEAM_COLOUR, TEAM_FALLBACK_COLOUR, teamLogoUrl } from "./reference";

/** Visual enrichment sourced from OpenF1 (headshots, official team colours). */
export interface Enrichment {
  headshotByCode: Map<string, string>;
  colourByTeam: Map<string, string>;
}

export const EMPTY_ENRICHMENT: Enrichment = { headshotByCode: new Map(), colourByTeam: new Map() };

const num = (v: string | undefined | null): number | null => {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export function mapDriver(d: JDriver, e: Enrichment): F1Driver {
  return {
    id: d.driverId,
    code: d.code ?? null,
    number: d.permanentNumber ?? null,
    firstName: d.givenName,
    lastName: d.familyName,
    fullName: `${d.givenName} ${d.familyName}`,
    nationality: d.nationality ?? null,
    dateOfBirth: d.dateOfBirth ?? null,
    wikiUrl: d.url ?? null,
    headshotUrl: (d.code && e.headshotByCode.get(d.code)) || null,
  };
}

export function mapTeam(c: JConstructor, e: Enrichment): F1TeamRef {
  return {
    id: c.constructorId,
    name: c.name,
    colour: e.colourByTeam.get(c.constructorId) ?? TEAM_FALLBACK_COLOUR[c.constructorId] ?? NEUTRAL_TEAM_COLOUR,
    logoUrl: teamLogoUrl(c.constructorId),
  };
}

export function mapCircuit(c: JCircuit): F1Circuit {
  return {
    id: c.circuitId,
    name: c.circuitName,
    locality: c.Location.locality,
    country: c.Location.country,
    lat: Number(c.Location.lat),
    lng: Number(c.Location.long),
    wikiUrl: c.url ?? null,
  };
}

const toIso = (date: string, time?: string) => new Date(`${date}T${time ?? "00:00:00Z"}`).toISOString();

/** A race is treated as finished three hours after its scheduled start. */
const RACE_DURATION_MS = 3 * 60 * 60 * 1000;

export function raceStatus(startsAt: string, firstSessionAt: string, now = Date.now()): RaceStatus {
  const start = new Date(startsAt).getTime();
  if (now > start + RACE_DURATION_MS) return "completed";
  if (now >= new Date(firstSessionAt).getTime()) return "live";
  return "upcoming";
}

export function mapRace(r: JRace): F1Race {
  const sessions: F1Session[] = [];
  const add = (name: string, s?: { date: string; time?: string }) => s && sessions.push({ name, startsAt: toIso(s.date, s.time) });
  add("Practice 1", r.FirstPractice);
  add("Practice 2", r.SecondPractice);
  add("Practice 3", r.ThirdPractice);
  add("Sprint Qualifying", r.SprintQualifying ?? r.SprintShootout);
  add("Sprint", r.Sprint);
  add("Qualifying", r.Qualifying);
  const startsAt = toIso(r.date, r.time);
  sessions.push({ name: "Race", startsAt });
  sessions.sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  return {
    season: Number(r.season),
    round: Number(r.round),
    name: r.raceName,
    circuit: mapCircuit(r.Circuit),
    startsAt,
    sessions,
    hasSprint: Boolean(r.Sprint),
    status: raceStatus(startsAt, sessions[0].startsAt),
    wikiUrl: r.url ?? null,
  };
}

export function mapResult(r: JResult, e: Enrichment): RaceResultRow {
  return {
    position: num(r.position),
    positionText: r.positionText,
    number: r.number,
    driver: mapDriver(r.Driver, e),
    team: mapTeam(r.Constructor, e),
    grid: num(r.grid),
    laps: num(r.laps),
    status: r.status ?? "",
    time: r.Time?.time ?? null,
    points: Number(r.points ?? 0),
    fastestLap: r.FastestLap
      ? { rank: num(r.FastestLap.rank), lap: num(r.FastestLap.lap), time: r.FastestLap.Time?.time ?? null }
      : null,
  };
}

export function mapQualifying(r: JQualifyingResult, e: Enrichment): QualifyingRow {
  return {
    position: Number(r.position),
    number: r.number,
    driver: mapDriver(r.Driver, e),
    team: mapTeam(r.Constructor, e),
    q1: r.Q1 || null,
    q2: r.Q2 || null,
    q3: r.Q3 || null,
  };
}

/** Parse a lap time like "1:12.909" or "58.123" into milliseconds. */
export function lapTimeToMs(time: string | null | undefined): number | null {
  if (!time) return null;
  const parts = time.split(":");
  const secs = Number(parts.pop());
  const mins = parts.length ? Number(parts.pop()) : 0;
  if (!Number.isFinite(secs) || !Number.isFinite(mins)) return null;
  return Math.round((mins * 60 + secs) * 1000);
}
