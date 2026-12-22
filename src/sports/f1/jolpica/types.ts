/** Raw response shapes returned by the Jolpica-F1 (Ergast-compatible) API. */

export interface JDriver {
  driverId: string;
  permanentNumber?: string;
  code?: string;
  url?: string;
  givenName: string;
  familyName: string;
  dateOfBirth?: string;
  nationality?: string;
}

export interface JConstructor {
  constructorId: string;
  url?: string;
  name: string;
  nationality?: string;
}

export interface JLocation {
  lat: string;
  long: string;
  locality: string;
  country: string;
}

export interface JCircuit {
  circuitId: string;
  url?: string;
  circuitName: string;
  Location: JLocation;
}

export interface JSession {
  date: string;
  time?: string;
}

export interface JTime {
  millis?: string;
  time: string;
}

export interface JFastestLap {
  rank?: string;
  lap?: string;
  Time?: { time: string };
  AverageSpeed?: { units: string; speed: string };
}

export interface JResult {
  number: string;
  position: string;
  positionText: string;
  points: string;
  Driver: JDriver;
  Constructor: JConstructor;
  grid?: string;
  laps?: string;
  status?: string;
  Time?: JTime;
  FastestLap?: JFastestLap;
}

export interface JQualifyingResult {
  number: string;
  position: string;
  Driver: JDriver;
  Constructor: JConstructor;
  Q1?: string;
  Q2?: string;
  Q3?: string;
}

export interface JRace {
  season: string;
  round: string;
  url?: string;
  raceName: string;
  Circuit: JCircuit;
  date: string;
  time?: string;
  FirstPractice?: JSession;
  SecondPractice?: JSession;
  ThirdPractice?: JSession;
  Qualifying?: JSession;
  Sprint?: JSession;
  SprintQualifying?: JSession;
  SprintShootout?: JSession;
  Results?: JResult[];
  SprintResults?: JResult[];
  QualifyingResults?: JQualifyingResult[];
}

export interface JDriverStanding {
  position?: string;
  positionText: string;
  points: string;
  wins: string;
  Driver: JDriver;
  Constructors: JConstructor[];
}

export interface JConstructorStanding {
  position?: string;
  positionText: string;
  points: string;
  wins: string;
  Constructor: JConstructor;
}

export interface JStandingsList {
  season: string;
  round: string;
  DriverStandings?: JDriverStanding[];
  ConstructorStandings?: JConstructorStanding[];
}

export interface MRData {
  limit: string;
  offset: string;
  total: string;
  RaceTable?: { season?: string; round?: string; Races: JRace[] };
  StandingsTable?: { season?: string; round?: string; StandingsLists: JStandingsList[] };
  DriverTable?: { Drivers: JDriver[] };
  ConstructorTable?: { Constructors: JConstructor[] };
  CircuitTable?: { Circuits: JCircuit[] };
  SeasonTable?: { Seasons: { season: string; url: string }[] };
}

export interface JolpicaResponse {
  MRData: MRData;
}
