import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Crown } from "lucide-react";
import { settle } from "@/lib/data/types";
import { formatPoints, ordinal } from "@/lib/format";
import { getCurrentSeason, getDriverCareerTotals, getDriverStandings, seasonRange, FIRST_SEASON } from "@/sports/f1/service";
import { parseSeason, type SearchParams } from "@/sports/f1/params";
import type { DriverStandingRow } from "@/sports/f1/models";
import { EmptyState, ErrorState, PageHeader, Skeleton } from "@/components/ui/primitives";
import { SeasonSelect } from "@/components/ui/SeasonSelect";
import { DataSourceNote } from "@/components/data/DataSourceNote";
import { DriverAvatar } from "@/components/f1/Media";

export const metadata: Metadata = { title: "F1 Drivers" };

async function CareerStats({ driverId }: { driverId: string }) {
  const res = await settle(getDriverCareerTotals(driverId));
  if (!res.ok) return <p className="text-xs text-amber-300/80">Career stats unavailable right now</p>;
  const c = res.value.data;
  const stats = [
    { label: "Titles", value: c.titles.length },
    { label: "Wins", value: c.wins },
    { label: "Podiums", value: c.podiums },
    { label: "Poles", value: c.poles },
  ];
  return (
    <dl className="grid grid-cols-4 gap-1 text-center">
      {stats.map((s) => (
        <div key={s.label} className="rounded-lg bg-ink-900/70 py-2">
          <dd className="font-display text-lg font-bold tabular">{s.value}</dd>
          <dt className="text-[10px] uppercase tracking-wider text-dim">{s.label}</dt>
        </div>
      ))}
    </dl>
  );
}

function DriverCard({ row, season }: { row: DriverStandingRow; season: number }) {
  const colour = row.team?.colour ?? "#3a3a43";
  return (
    <Link href={`/f1/drivers/${row.driver.id}`} className="card card-hover group relative flex flex-col overflow-hidden">
      <div className="relative flex h-36 items-end justify-between overflow-hidden px-4" style={{ background: `linear-gradient(135deg, ${colour}55, ${colour}0a 70%)` }}>
        <span className="absolute -left-2 -top-6 font-display text-[7rem] font-black leading-none text-white/[0.06] tabular">
          {row.driver.number ?? ""}
        </span>
        <div className="relative z-10 pb-3">
          <p className="text-xs font-semibold text-white/70">{row.driver.firstName}</p>
          <p className="font-display text-2xl font-black uppercase leading-none tracking-tight">{row.driver.lastName}</p>
        </div>
        <DriverAvatar name={row.driver.fullName} src={row.driver.headshotUrl} colour={colour} size={112} className="relative z-10 translate-y-4 rounded-full ring-0" />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-2 truncate text-mute">
            <span className="h-3 w-1 rounded-full" style={{ background: colour }} />
            {row.teams.map((t) => t.name).join(" / ") || "—"}
          </span>
          <span className="font-display font-bold tabular">{row.driver.number ? `#${row.driver.number}` : row.driver.code}</span>
        </div>
        <div className="flex items-center justify-between text-xs text-dim">
          <span>{row.driver.nationality}</span>
          <span className="flex items-center gap-1">
            {row.position === 1 && <Crown className="size-3.5 text-amber-400" />}
            {row.position ? `${ordinal(row.position)} in ${season}` : row.positionText} · {formatPoints(row.points)} pts
          </span>
        </div>
        <Suspense fallback={<Skeleton className="h-14" />}>
          <CareerStats driverId={row.driver.id} />
        </Suspense>
      </div>
    </Link>
  );
}

export default async function DriversPage({ searchParams }: { searchParams: SearchParams }) {
  const current = await getCurrentSeason();
  const season = parseSeason((await searchParams).season, current);
  const res = await settle(getDriverStandings(season));

  return (
    <div>
      <PageHeader
        eyebrow={`${season} season`}
        title="Drivers"
        description="Every driver who started a Grand Prix this season, with career totals across their entire Formula 1 history."
      >
        <SeasonSelect seasons={seasonRange(FIRST_SEASON, current)} value={season} />
      </PageHeader>

      {!res.ok ? (
        <ErrorState message={res.error} />
      ) : res.value.data.rows.length === 0 ? (
        <EmptyState title={`No classified drivers for ${season} yet`} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {res.value.data.rows.map((row) => (
              <DriverCard key={row.driver.id} row={row} season={season} />
            ))}
          </div>
          <DataSourceNote
            meta={res.value.meta}
            note="Career statistics are computed from every race result in the Jolpica-F1 archive. Poles = races started from grid P1."
          />
        </>
      )}
    </div>
  );
}
