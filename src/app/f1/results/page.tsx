import type { Metadata } from "next";
import Link from "next/link";
import { MapPin, Trophy } from "lucide-react";
import { settle } from "@/lib/data/types";
import { formatDate } from "@/lib/format";
import {
  FIRST_SEASON,
  getCurrentSeason,
  getQualifyingResults,
  getRaceResults,
  getSchedule,
  getSprintResults,
  seasonRange,
} from "@/sports/f1/service";
import { parseIntParam, parseSeason, type SearchParams } from "@/sports/f1/params";
import { Card, EmptyState, ErrorState, PageHeader } from "@/components/ui/primitives";
import { ParamSelect, SeasonSelect } from "@/components/ui/SeasonSelect";
import { LinkTabs } from "@/components/ui/LinkTabs";
import { DataSourceNote } from "@/components/data/DataSourceNote";
import { QualifyingTable, RaceResultsTable } from "@/components/f1/ResultsTables";
import { DriverAvatar } from "@/components/f1/Media";

export const metadata: Metadata = { title: "F1 Race Results" };

type Session = "race" | "qualifying" | "sprint";

async function SessionResults({ season, round, session }: { season: number; round: number; session: Session }) {
  if (session === "qualifying") {
    const res = await settle(getQualifyingResults(season, round));
    if (!res.ok) return <ErrorState message={res.error} />;
    if (res.value.data.length === 0)
      return <EmptyState title="No qualifying classification" message="Jolpica-F1 holds qualifying times from 1994 onwards; earlier grids are shown in the race result." />;
    return (
      <>
        <QualifyingTable rows={res.value.data} />
        <DataSourceNote meta={res.value.meta} />
      </>
    );
  }

  const res = await settle(session === "sprint" ? getSprintResults(season, round) : getRaceResults(season, round));
  if (!res.ok) return <ErrorState message={res.error} />;
  const race = res.value.data;
  if (!race || race.results.length === 0) return <EmptyState title="No classification available for this session" />;

  const podium = race.results.slice(0, 3);
  return (
    <>
      {session === "race" && (
        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          {podium.map((r) => (
            <Link key={r.driver.id} href={`/f1/drivers/${r.driver.id}`} className="card card-hover relative flex items-center gap-3 overflow-hidden p-4">
              <div className="absolute inset-y-0 left-0 w-1" style={{ background: r.team.colour }} />
              <span className={`font-display text-3xl font-black ${r.position === 1 ? "text-amber-300" : r.position === 2 ? "text-zinc-300" : "text-orange-400"}`}>P{r.position}</span>
              <DriverAvatar name={r.driver.fullName} src={r.driver.headshotUrl} colour={r.team.colour} size={48} />
              <span className="min-w-0">
                <span className="block truncate font-semibold">{r.driver.fullName}</span>
                <span className="block truncate text-xs text-dim">{r.team.name} · {r.time ?? r.status}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
      <RaceResultsTable rows={race.results} showFastestLap={session === "race"} />
      <DataSourceNote meta={res.value.meta} note={session === "race" ? "Fastest-lap data is available from 2004." : undefined} />
    </>
  );
}

export default async function ResultsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const current = await getCurrentSeason();
  const season = parseSeason(sp.season, current);
  const schedule = await settle(getSchedule(season));
  if (!schedule.ok) return <ErrorState message={schedule.error} />;

  const completed = schedule.value.data.races.filter((r) => r.status === "completed");
  const requested = parseIntParam(sp.round);
  const race = completed.find((r) => r.round === requested) ?? completed.at(-1);
  const session: Session =
    sp.session === "qualifying" ? "qualifying" : sp.session === "sprint" && race?.hasSprint ? "sprint" : "race";

  const base = race ? `/f1/results?season=${season}&round=${race.round}` : "";
  const tabs = race
    ? [
        { id: "race", label: "Race", href: base },
        { id: "qualifying", label: "Qualifying", href: `${base}&session=qualifying` },
        ...(race.hasSprint ? [{ id: "sprint", label: "Sprint", href: `${base}&session=sprint` }] : []),
      ]
    : [];

  return (
    <div>
      <PageHeader eyebrow={`${season} season`} title="Race results" description="Full classifications for every Grand Prix, with qualifying and sprint sessions where they were held.">
        <SeasonSelect seasons={seasonRange(FIRST_SEASON, current)} value={season} resetParams={["round", "session"]} />
        {completed.length > 0 && race && (
          <ParamSelect
            label="Round"
            param="round"
            value={String(race.round)}
            resetParams={["session"]}
            options={[...completed].reverse().map((r) => ({ value: String(r.round), label: `R${r.round} · ${r.name.replace(" Grand Prix", " GP")}` }))}
          />
        )}
      </PageHeader>

      {!race ? (
        <EmptyState title={`No ${season} races have been completed yet`} />
      ) : (
        <Card className="p-4 sm:p-6">
          <div className="mb-6 flex flex-col gap-4 border-b border-ink-700 pb-5 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="eyebrow">Round {race.round} · {formatDate(race.startsAt)}</p>
              <h2 className="mt-1 flex items-center gap-2 font-display text-2xl font-black sm:text-3xl">
                <Trophy className="size-6 text-f1-soft" /> {race.name}
              </h2>
              <Link href={`/f1/circuits/${race.circuit.id}`} className="mt-1 inline-flex items-center gap-1.5 text-sm text-mute hover:text-white">
                <MapPin className="size-3.5" /> {race.circuit.name}, {race.circuit.locality}, {race.circuit.country}
              </Link>
            </div>
            <LinkTabs tabs={tabs} active={session} />
          </div>
          <SessionResults season={season} round={race.round} session={session} />
        </Card>
      )}
    </div>
  );
}
