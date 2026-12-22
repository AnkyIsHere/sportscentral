/** Normalised Formula 1 models used by the UI (mapped from Jolpica + OpenF1). */

export interface F1TeamRef {
  id: string;
  name: string;
  colour: string;
  logoUrl: string | null;
}

export interface F1Driver {
  id: string;
  code: string | null;
  number: string | null;
  firstName: string;
  lastName: string;
  fullName: string;
  nationality: string | null;
  dateOfBirth: string | null;
  wikiUrl: string | null;
  headshotUrl: string | null;
}

export interface F1Circuit {
  id: string;
  name: string;
  locality: string;
  country: string;
  lat: number;
  lng: number;
  wikiUrl: string | null;
}

export type RaceStatus = "completed" | "live" | "upcoming";

export interface F1Session {
  name: string;
  /** ISO datetime (UTC). Date-only sessions get midnight UTC. */
  startsAt: string;
}

export interface F1Race {
  season: number;
  round: number;
  name: string;
  circuit: F1Circuit;
  startsAt: string;
  sessions: F1Session[];
  hasSprint: boolean;
  status: RaceStatus;
  wikiUrl: string | null;
}

export interface DriverStandingRow {
  position: number | null;
  positionText: string;
  points: number;
  wins: number;
  driver: F1Driver;
  /** Most recent team in the season. */
  team: F1TeamRef | null;
  /** Every team the driver raced for in the season (mid-season moves). */
  teams: F1TeamRef[];
  /** Positive = places gained since the previous round. `null` when unknown. */
  change: number | null;
}

export interface ConstructorStandingRow {
  position: number | null;
  positionText: string;
  points: number;
  wins: number;
  team: F1TeamRef;
  change: number | null;
}

export interface FastestLap {
  rank: number | null;
  lap: number | null;
  time: string | null;
}

export interface RaceResultRow {
  position: number | null;
  positionText: string;
  number: string;
  driver: F1Driver;
  team: F1TeamRef;
  grid: number | null;
  laps: number | null;
  status: string;
  time: string | null;
  points: number;
  fastestLap: FastestLap | null;
}

export interface QualifyingRow {
  position: number;
  number: string;
  driver: F1Driver;
  team: F1TeamRef;
  q1: string | null;
  q2: string | null;
  q3: string | null;
}

export interface CompletedRace extends F1Race {
  results: RaceResultRow[];
}

export interface DriverSeasonSummary {
  season: number;
  teams: F1TeamRef[];
  races: number;
  wins: number;
  podiums: number;
  poles: number;
  points: number;
}

export interface DriverCareer {
  starts: number;
  wins: number;
  podiums: number;
  /** Races started from grid position 1. */
  poles: number;
  points: number;
  fastestLaps: number;
  bestFinish: number | null;
  titles: number[];
  firstRace: { season: number; name: string } | null;
  lastRace: { season: number; name: string } | null;
  seasons: DriverSeasonSummary[];
}

export interface Champion {
  season: number;
  name: string;
  id: string;
  teamName: string | null;
  points: number;
  wins: number;
}

export interface LeaderRow {
  id: string;
  name: string;
  nationality: string | null;
  count: number;
}
