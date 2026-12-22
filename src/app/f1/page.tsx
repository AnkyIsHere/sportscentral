import type { Metadata } from "next";
import { Suspense } from "react";
import { settle, mergeMeta } from "@/lib/data/types";
import { formatPoints } from "@/lib/format";
import { getNews } from "@/lib/news/rss";
import { getSport } from "@/sports/registry";
import {
  getConstructorStandings,
  getCurrentSeason,
  getDriverStandings,
  getLatestRaceResult,
  getSchedule,
  getSeasonProgression,
} from "@/sports/f1/service";
import { Card, EmptyState, ErrorState, PageHeader, SectionHeader, Skeleton, SkeletonRows, StatTile } from "@/components/ui/primitives";
import { DataSourceNote } from "@/components/data/DataSourceNote";
import { ConstructorStandingsTable, DriverStandingsTable } from "@/components/f1/StandingsTables";
import { RaceResultsTable } from "@/components/f1/ResultsTables";
import { RaceCard } from "@/components/f1/RaceCard";
import { PointsProgressionChart } from "@/components/charts/Charts";
import { NewsList } from "@/components/news/NewsList";

export const metadata: Metadata = { title: "Formula 1 Overview" };

async function SeasonOverview({ season }: { season: number }) {
  const [schedule, drivers, teams] = await Promise.all([
    settle(getSchedule(season)),
    settle(getDriverStandings(season)),
    settle(getConstructorStandings(season)),
  ]);
  if (!schedule.ok || !drivers.ok) return <ErrorState message={!schedule.ok ? schedule.error : !drivers.ok ? drivers.error : undefined} />;

  const races = schedule.value.data.races;
  const done = races.filter((r) => r.status === "completed").length;
  const leader = drivers.value.data.rows[0];
  const teamLeader = teams.ok ? teams.value.data.rows[0] : undefined;
  const winners = drivers.value.data.rows.filter((r) => r.wins > 0).length;
  const complete = done === races.length && races.length > 0;

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Rounds completed" value={`${done} / ${races.length}`} hint={complete ? "Season complete" : `${races.length - done} remaining`} accent="#E10600" />
        <StatTile
          label={complete ? "Drivers' champion" : "Championship leader"}
          value={leader ? leader.driver.lastName : "–"}
          hint={leader ? `${formatPoints(leader.points)} pts · ${leader.wins} wins` : undefined}
          accent={leader?.team?.colour}
        />
        <StatTile
          label={complete ? "Constructors' champion" : "Leading constructor"}
          value={teamLeader ? teamLeader.team.name : "–"}
          hint={teamLeader ? `${formatPoints(teamLeader.points)} pts` : undefined}
          accent={teamLeader?.team.colour}
        />
        <StatTile label="Different winners" value={winners} hint={`${drivers.value.data.rows.length} drivers classified`} />
      </div>
      <DataSourceNote meta={mergeMeta(schedule.value.meta, drivers.value.meta, teams.ok ? teams.value.meta : undefined)} />
    </div>
  );
}

async function LatestResult() {
  const res = await settle(getLatestRaceResult());
  if (!res.ok) return <ErrorState message={res.error} />;
  const race = res.value.data;
  if (!race) return <EmptyState title="No results yet this season" />;
  return (
    <Card className="p-4 sm:p-5">
      <SectionHeader
        title={race.name}
        eyebrow={`Latest Grand Prix · Round ${race.round}`}
        action={{ href: `/f1/results?season=${race.season}&round=${race.round}`, label: "Full results" }}
      />
      <RaceResultsTable rows={race.results.slice(0, 10)} />
      <DataSourceNote meta={res.value.meta} />
    </Card>
  );
}

async function Upcoming({ season }: { season: number }) {
  const res = await settle(getSchedule(season));
  if (!res.ok) return <ErrorState message={res.error} />;
  const upcoming = res.value.data.races.filter((r) => r.status !== "completed").slice(0, 3);
  if (upcoming.length === 0)
    return (
      <EmptyState
        title={`The ${season} season has finished`}
        message="Upcoming races will be listed here once next season's calendar is available from Jolpica-F1."
      />
    );
  return (
    <div className="grid gap-3">
      {upcoming.map((r, i) => (
        <RaceCard key={r.round} race={r} highlight={i === 0} showSessions={i === 0} />
      ))}
    </div>
  );
}

async function Leaderboards({ season }: { season: number }) {
  const [drivers, teams] = await Promise.all([settle(getDriverStandings(season)), settle(getConstructorStandings(season))]);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="p-4 sm:p-5">
        <SectionHeader title="Drivers' championship" action={{ href: "/f1/standings", label: "Full table" }} />
        {drivers.ok ? <DriverStandingsTable rows={drivers.value.data.rows} limit={10} compact /> : <ErrorState message={drivers.error} />}
        {drivers.ok && <DataSourceNote meta={drivers.value.meta} />}
      </Card>
      <Card className="p-4 sm:p-5">
        <SectionHeader title="Constructors' championship" action={{ href: "/f1/standings?view=constructors", label: "Full table" }} />
        {teams.ok ? <ConstructorStandingsTable rows={teams.value.data.rows} compact /> : <ErrorState message={teams.error} />}
        {teams.ok && <DataSourceNote meta={teams.value.meta} />}
      </Card>
    </div>
  );
}

async function Progression({ season }: { season: number }) {
  const res = await settle(getSeasonProgression(season));
  if (!res.ok) return <ErrorState message={res.error} />;
  const { driverCumulative, drivers } = res.value.data;
  if (driverCumulative.length === 0) return <EmptyState title="No races completed yet" />;
  return (
    <Card className="p-4 sm:p-5">
      <PointsProgressionChart data={driverCumulative} series={drivers.slice(0, 12)} initialVisible={5} />
      <DataSourceNote meta={res.value.meta} note="Cumulative race + sprint points." />
    </Card>
  );
}

async function F1News() {
  const res = await settle(getNews(getSport("f1")!.newsFeeds, 7));
  if (!res.ok) return <ErrorState title="News feeds unavailable" message={res.error} />;
  return (
    <>
      <NewsList items={res.value.data} />
      <DataSourceNote meta={res.value.meta} />
    </>
  );
}

export default async function F1OverviewPage() {
  const season = await getCurrentSeason();
  return (
    <div className="space-y-12">
      <PageHeader eyebrow={`${season} season`} title="Season overview" description="The state of the championship, the latest Grand Prix and what's next." />

      <Suspense fallback={<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)}</div>}>
        <SeasonOverview season={season} />
      </Suspense>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Suspense fallback={<SkeletonRows rows={10} />}>
            <LatestResult />
          </Suspense>
        </div>
        <section>
          <SectionHeader title="Upcoming races" action={{ href: "/f1/calendar", label: "Calendar" }} />
          <Suspense fallback={<SkeletonRows rows={4} />}>
            <Upcoming season={season} />
          </Suspense>
        </section>
      </div>

      <Suspense fallback={<SkeletonRows rows={10} />}>
        <Leaderboards season={season} />
      </Suspense>

      <section>
        <SectionHeader title="Championship battle" eyebrow="Points progression" action={{ href: "/f1/standings", label: "More charts" }} />
        <Suspense fallback={<Skeleton className="h-96" />}>
          <Progression season={season} />
        </Suspense>
      </section>

      <section>
        <SectionHeader title="Latest F1 news" />
        <Suspense fallback={<SkeletonRows rows={6} />}>
          <F1News />
        </Suspense>
      </section>
    </div>
  );
}
