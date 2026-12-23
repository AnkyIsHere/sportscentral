import "server-only";
import type { DataMeta } from "@/lib/data/types";
import type { JCircuit, JConstructor, JDriver } from "../jolpica/types";
import raw from "./f1-history.json";

/**
 * Snapshot of every completed season, built by `scripts/build-f1-history.mjs`
 * from Jolpica-F1. Finished seasons don't change, so history is served from
 * this file and only seasons after `throughSeason` are fetched live.
 */
export interface F1History {
  generatedAt: string;
  throughSeason: number;
  drivers: JDriver[];
  constructors: JConstructor[];
  circuits: JCircuit[];
  races: [season: number, round: number, raceName: string, circuitId: string][];
  /** Top-three finishes. */
  podiums: [season: number, round: number, position: number, driverId: string, constructorId: string, raceTime: string | null][];
  /** Starts from grid P1. */
  poles: [season: number, round: number, driverId: string, constructorId: string][];
  /** Fastest race lap of each race (rank 1; recorded since 2004). */
  fastestLaps: [season: number, round: number, driverId: string, constructorId: string, lapTime: string][];
  driverChampions: [season: number, driverId: string, constructorId: string | null, points: number, wins: number][];
  /** Final constructors' standings, keyed by season. */
  constructorStandings: Record<string, [constructorId: string, position: number | null, positionText: string, points: number, wins: number][]>;
}

export const history = raw as unknown as F1History;

export const historyMeta: DataMeta = { fetchedAt: history.generatedAt, stale: false, sources: ["jolpica"] };

export const inSnapshot = (season: number) => season <= history.throughSeason;

const driversById = new Map(history.drivers.map((d) => [d.driverId, d]));
const constructorsById = new Map(history.constructors.map((c) => [c.constructorId, c]));
const racesByKey = new Map(history.races.map((r) => [`${r[0]}-${r[1]}`, r]));

export const snapshotDriver = (id: string): JDriver => driversById.get(id) ?? { driverId: id, givenName: "", familyName: id };
export const snapshotConstructor = (id: string): JConstructor => constructorsById.get(id) ?? { constructorId: id, name: id };
export const snapshotRace = (season: number, round: number) => racesByKey.get(`${season}-${round}`);
