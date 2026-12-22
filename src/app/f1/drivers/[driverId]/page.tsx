import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExternalLink } from "lucide-react";
import { settle, mergeMeta } from "@/lib/data/types";
import { age, formatDate, formatPoints, ordinal } from "@/lib/format";
import { getFavourites } from "@/lib/favourites";
import { getDriver, getDriverCareer, getDriverSeasonResults, getCurrentSeason, getDriverStandings } from "@/sports/f1/service";
import { Card, ErrorState, SectionHeader, Skeleton, SkeletonRows, StatTile } from "@/components/ui/primitives";
import { DataSourceNote } from "@/components/data/DataSourceNote";
import { DriverAvatar, TeamBadge } from "@/components/f1/Media";
import { FavouriteButton } from "@/components/favourites/FavouriteButton";
import { CareerSeasonsChart } from "@/components/charts/Charts";

type Params = Promise<{ driverId: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { driverId } = await params;
  const res = await settle(getDriver(driverId));
  return { title: res.ok && res.value.data ? res.value.data.fullName : "Driver" };
}

async function Career({ driverId, colour }: { driverId: string; colour: string }) {
  const res = await settle(getDriverCareer(driverId));
  if (!res.ok) return <ErrorState message={res.error} />;
  const c = res.value.data;
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="World titles" value={c.titles.length} hint={c.titles.length ? c.titles.join(", ") : "—"} accent="#fbbf24" />
        <StatTile label="Race wins" value={c.wins} hint={c.starts ? `${((c.wins / c.starts) * 100).toFixed(1)}% of starts` : undefined} accent={colour} />
        <StatTile label="Podiums" value={c.podiums} accent={colour} />
        <StatTile label="Pole positions" value={c.poles} hint="Starts from grid P1" accent={colour} />
        <StatTile label="Grand Prix starts" value={c.starts} hint={c.firstRace ? `Debut: ${c.firstRace.season} ${c.firstRace.name}` : undefined} />
        <StatTile label="Career points" value={formatPoints(c.points)} hint="Under each era's scoring system" />
        <StatTile label="Fastest laps" value={c.fastestLaps} hint="Data available from 2004" />
        <StatTile label="Best finish" value={c.bestFinish ? ordinal(c.bestFinish) : "—"} />
      </div>

      {c.seasons.length > 1 && (
        <Card className="p-4 sm:p-5">
          <SectionHeader title="Career by season" accent={colour} />
          <CareerSeasonsChart data={c.seasons} colour={colour} />
        </Card>
      )}

      <Card className="p-4 sm:p-5">
        <SectionHeader title="Season-by-season" accent={colour} />
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Season</th>
                <th>Team</th>
                <th className="text-right">Starts</th>
                <th className="text-right">Wins</th>
                <th className="text-right">Podiums</th>
                <th className="text-right">Poles</th>
                <th className="text-right">Points</th>
              </tr>
            </thead>
            <tbody>
              {[...c.seasons].reverse().map((s) => (
                <tr key={s.season}>
                  <td className="font-display font-bold">
                    {s.season}
                    {c.titles.includes(s.season) && <span className="ml-2 rounded bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">CHAMPION</span>}
                  </td>
                  <td>
                    <span className="flex flex-wrap gap-x-3 gap-y-1">
                      {s.teams.map((t) => (
                        <Link key={t.id} href={`/f1/teams/${t.id}`} className="inline-flex items-center gap-1.5 text-mute hover:text-white">
                          <span className="h-3 w-1 rounded-full" style={{ background: t.colour }} />
                          {t.name}
                        </Link>
                      ))}
                    </span>
                  </td>
                  <td className="text-right tabular text-mute">{s.races}</td>
                  <td className="text-right tabular">{s.wins}</td>
                  <td className="text-right tabular">{s.podiums}</td>
                  <td className="text-right tabular text-mute">{s.poles}</td>
                  <td className="text-right font-display font-bold tabular">{formatPoints(s.points)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <DataSourceNote meta={res.value.meta} note="Totals derived from every race result for this driver in Jolpica-F1." />
      </Card>
    </div>
  );
}

async function SeasonResults({ driverId, season }: { driverId: string; season: number }) {
  const res = await settle(getDriverSeasonResults(driverId, season));
  if (!res.ok) return <ErrorState message={res.error} />;
  if (res.value.data.length === 0) return null;
  return (
    <Card className="p-4 sm:p-5">
      <SectionHeader title={`${season} race by race`} />
      <div className="overflow-x-auto">
        <table className="table-base">
          <thead>
            <tr>
              <th>Rd</th>
              <th>Grand Prix</th>
              <th className="hidden sm:table-cell">Team</th>
              <th className="text-right">Grid</th>
              <th className="text-right">Finish</th>
              <th className="hidden text-right md:table-cell">Status</th>
              <th className="text-right">Pts</th>
            </tr>
          </thead>
          <tbody>
            {res.value.data.map((race) => {
              const r = race.results[0];
              if (!r) return null;
              return (
                <tr key={race.round}>
                  <td className="tabular text-dim">{race.round}</td>
                  <td>
                    <Link href={`/f1/results?season=${season}&round=${race.round}`} className="font-semibold hover:text-f1-soft">{race.name}</Link>
                    <span className="block text-xs text-dim">{formatDate(race.startsAt)}</span>
                  </td>
                  <td className="hidden text-mute sm:table-cell">{r.team.name}</td>
                  <td className="text-right tabular text-mute">{r.grid || "Pit"}</td>
                  <td className={`text-right font-display font-bold tabular ${r.position && r.position <= 3 ? "text-amber-300" : ""}`}>{r.positionText}</td>
                  <td className="hidden text-right text-xs text-mute md:table-cell">{r.status}</td>
                  <td className="text-right tabular">{formatPoints(r.points)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <DataSourceNote meta={res.value.meta} />
    </Card>
  );
}

export default async function DriverProfilePage({ params }: { params: Params }) {
  const { driverId } = await params;
  const [driverRes, season, favourites] = await Promise.all([settle(getDriver(driverId)), getCurrentSeason(), getFavourites()]);
  if (!driverRes.ok) return <ErrorState message={driverRes.error} />;
  const driver = driverRes.value.data;
  if (!driver) notFound();

  const standings = await settle(getDriverStandings(season));
  const currentRow = standings.ok ? standings.value.data.rows.find((r) => r.driver.id === driver.id) : undefined;
  const team = currentRow?.team ?? null;
  const colour = team?.colour ?? "#E10600";
  const favKey = `f1:driver:${driver.id}`;

  return (
    <div className="space-y-10">
      <section className="card relative overflow-hidden">
        <div className="absolute inset-0" style={{ background: `linear-gradient(120deg, ${colour}40, transparent 60%)` }} aria-hidden />
        <span className="pointer-events-none absolute -bottom-10 right-4 font-display text-[12rem] font-black leading-none text-white/[0.05] tabular sm:text-[16rem]" aria-hidden>
          {driver.number ?? ""}
        </span>
        <div className="relative flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
          <DriverAvatar name={driver.fullName} src={driver.headshotUrl} colour={colour} size={144} className="ring-2 ring-white/10" />
          <div className="flex-1">
            <p className="eyebrow">{driver.nationality}{driver.code && ` · ${driver.code}`}{driver.number && ` · #${driver.number}`}</p>
            <h1 className="mt-1 font-display text-4xl font-black tracking-tight sm:text-5xl">
              <span className="text-white/70">{driver.firstName}</span> <span className="uppercase">{driver.lastName}</span>
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-mute">
              {team && (
                <Link href={`/f1/teams/${team.id}`} className="inline-flex items-center gap-2 hover:text-white">
                  <TeamBadge name={team.name} logoUrl={team.logoUrl} colour={team.colour} size={24} />
                  {team.name}
                </Link>
              )}
              {driver.dateOfBirth && <span>Born {formatDate(driver.dateOfBirth)} ({age(driver.dateOfBirth)})</span>}
              {currentRow && <span>{season}: {currentRow.position ? ordinal(currentRow.position) : currentRow.positionText}, {formatPoints(currentRow.points)} pts</span>}
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <FavouriteButton favKey={favKey} initial={(favourites as string[]).includes(favKey)} label={driver.fullName} />
              {driver.wikiUrl && (
                <a href={driver.wikiUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-ink-600 px-3 py-2 text-sm font-semibold text-mute transition hover:text-white">
                  Biography <ExternalLink className="size-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="relative px-6 pb-4 sm:px-8">
          <DataSourceNote meta={mergeMeta(driverRes.value.meta, standings.ok ? standings.value.meta : undefined)} note={driver.headshotUrl ? "Photo: Formula 1 via OpenF1." : undefined} />
        </div>
      </section>

      <Suspense fallback={<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>}>
        <Career driverId={driver.id} colour={colour} />
      </Suspense>

      {currentRow && (
        <Suspense fallback={<SkeletonRows rows={8} />}>
          <SeasonResults driverId={driver.id} season={season} />
        </Suspense>
      )}
    </div>
  );
}
