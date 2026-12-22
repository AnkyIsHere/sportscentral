import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExternalLink } from "lucide-react";
import { settle } from "@/lib/data/types";
import { formatPoints, ordinal } from "@/lib/format";
import { getFavourites } from "@/lib/favourites";
import {
  getConstructor,
  getConstructorCareer,
  getConstructorChampions,
  getConstructorHistory,
  getCurrentSeason,
  getDriverStandings,
  getConstructorStandings,
} from "@/sports/f1/service";
import { Card, ErrorState, SectionHeader, Skeleton, StatTile } from "@/components/ui/primitives";
import { DataSourceNote } from "@/components/data/DataSourceNote";
import { DriverAvatar, TeamBadge } from "@/components/f1/Media";
import { FavouriteButton } from "@/components/favourites/FavouriteButton";
import { PositionHistoryChart } from "@/components/charts/Charts";

type Params = Promise<{ teamId: string }>;
const HISTORY_SEASONS = 15;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { teamId } = await params;
  const res = await settle(getConstructor(teamId));
  return { title: res.ok && res.value.data ? res.value.data.name : "Team" };
}

async function CareerTiles({ teamId, colour }: { teamId: string; colour: string }) {
  const [career, champs] = await Promise.all([settle(getConstructorCareer(teamId)), settle(getConstructorChampions())]);
  if (!career.ok) return <ErrorState message={career.error} />;
  const titles = champs.ok ? champs.value.data.champions.filter((c) => c.id === teamId).map((c) => c.season) : null;
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Constructors' titles" value={titles ? titles.length : "–"} hint={titles?.length ? titles.slice(-6).join(", ") + (titles.length > 6 ? "…" : "") : undefined} accent="#fbbf24" />
        <StatTile label="Race wins" value={career.value.data.wins} accent={colour} />
        <StatTile label="Podium finishes" value={career.value.data.podiums} hint="Counts every car on the podium" accent={colour} />
        <StatTile label="Pole positions" value={career.value.data.poles} hint="Starts from grid P1" accent={colour} />
      </div>
      <DataSourceNote meta={career.value.meta} note="All-time totals under this constructor identity (the championship began in 1958)." />
    </div>
  );
}

async function History({ teamId, season, colour }: { teamId: string; season: number; colour: string }) {
  const res = await settle(getConstructorHistory(season - HISTORY_SEASONS + 1, season));
  if (!res.ok) return <ErrorState message={res.error} />;
  const data = res.value.data.history[teamId] ?? [];
  if (data.length < 2) return <p className="text-sm text-mute">Not enough seasons under this name to chart.</p>;
  return (
    <Card className="p-4 sm:p-5">
      <PositionHistoryChart data={data} colour={colour} />
      <DataSourceNote meta={res.value.meta} note="Line: championship position (higher is better). Bars: points scored." />
    </Card>
  );
}

export default async function TeamPage({ params }: { params: Params }) {
  const { teamId } = await params;
  const [teamRes, season, favourites] = await Promise.all([settle(getConstructor(teamId)), getCurrentSeason(), getFavourites()]);
  if (!teamRes.ok) return <ErrorState message={teamRes.error} />;
  const team = teamRes.value.data;
  if (!team) notFound();

  const [drivers, standings] = await Promise.all([settle(getDriverStandings(season)), settle(getConstructorStandings(season))]);
  const lineup = drivers.ok ? drivers.value.data.rows.filter((d) => d.teams.some((t) => t.id === team.id)) : [];
  const standing = standings.ok ? standings.value.data.rows.find((r) => r.team.id === team.id) : undefined;
  const favKey = `f1:team:${team.id}`;

  return (
    <div className="space-y-10">
      <section className="card relative overflow-hidden">
        <div className="absolute inset-0" style={{ background: `linear-gradient(120deg, ${team.colour}45, transparent 65%)` }} aria-hidden />
        <div className="h-1.5" style={{ background: team.colour }} />
        <div className="relative flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
          <TeamBadge name={team.name} logoUrl={team.logoUrl} colour={team.colour} size={96} className="rounded-2xl" />
          <div className="flex-1">
            <p className="eyebrow">{team.nationality ?? "Constructor"}</p>
            <h1 className="mt-1 font-display text-4xl font-black tracking-tight sm:text-5xl">{team.name}</h1>
            {standing && (
              <p className="mt-2 text-mute">
                {season}: <span className="font-semibold text-white">{standing.position ? ordinal(standing.position) : standing.positionText}</span> · {formatPoints(standing.points)} pts · {standing.wins} wins
              </p>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              <FavouriteButton favKey={favKey} initial={(favourites as string[]).includes(favKey)} label={team.name} />
              {team.wikiUrl && (
                <a href={team.wikiUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-ink-600 px-3 py-2 text-sm font-semibold text-mute transition hover:text-white">
                  Team history <ExternalLink className="size-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      <Suspense fallback={<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>}>
        <CareerTiles teamId={team.id} colour={team.colour} />
      </Suspense>

      {lineup.length > 0 && (
        <section>
          <SectionHeader title={`${season} drivers`} accent={team.colour} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {lineup.map((d) => (
              <Link key={d.driver.id} href={`/f1/drivers/${d.driver.id}`} className="card card-hover flex items-center gap-4 p-4">
                <DriverAvatar name={d.driver.fullName} src={d.driver.headshotUrl} colour={team.colour} size={64} />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-bold">{d.driver.fullName}</p>
                  <p className="text-sm text-mute">{d.driver.nationality}{d.driver.number && ` · #${d.driver.number}`}</p>
                  <p className="text-xs text-dim">{d.position ? ordinal(d.position) : d.positionText} · {formatPoints(d.points)} pts · {d.wins} wins</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <SectionHeader title="Historical performance" eyebrow={`Last ${HISTORY_SEASONS} seasons`} accent={team.colour} />
        <Suspense fallback={<Skeleton className="h-72" />}>
          <History teamId={team.id} season={season} colour={team.colour} />
        </Suspense>
      </section>
    </div>
  );
}
