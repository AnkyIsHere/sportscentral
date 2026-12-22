import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { settle } from "@/lib/data/types";
import { formatPoints, ordinal } from "@/lib/format";
import {
  FIRST_CONSTRUCTORS_SEASON,
  getConstructorHistory,
  getConstructorStandings,
  getCurrentSeason,
  getDriverStandings,
  seasonRange,
} from "@/sports/f1/service";
import { parseSeason, type SearchParams } from "@/sports/f1/params";
import { Card, EmptyState, ErrorState, PageHeader, SectionHeader, SkeletonRows } from "@/components/ui/primitives";
import { SeasonSelect } from "@/components/ui/SeasonSelect";
import { DataSourceNote } from "@/components/data/DataSourceNote";
import { DriverAvatar, TeamBadge } from "@/components/f1/Media";
import { ConstructorStandingsTable } from "@/components/f1/StandingsTables";

export const metadata: Metadata = { title: "F1 Teams" };

const HISTORY_SEASONS = 10;

async function HistoryGrid({ season, teamIds }: { season: number; teamIds: { id: string; name: string; colour: string }[] }) {
  const res = await settle(getConstructorHistory(season - HISTORY_SEASONS + 1, season));
  if (!res.ok) return <ErrorState message={res.error} />;
  const { seasons, history } = res.value.data;
  const cell = (pos: number | null | undefined) => {
    if (!pos) return "bg-ink-900 text-ink-500";
    if (pos === 1) return "bg-amber-400/25 text-amber-200";
    if (pos <= 3) return "bg-emerald-500/20 text-emerald-200";
    if (pos <= 6) return "bg-sky-500/15 text-sky-200";
    return "bg-ink-700 text-mute";
  };
  return (
    <Card className="p-4 sm:p-5">
      <div className="overflow-x-auto">
        <table className="table-base">
          <caption className="sr-only">Constructors' championship finishing positions by season</caption>
          <thead>
            <tr>
              <th>Team</th>
              {seasons.map((s) => <th key={s} className="text-center">{String(s).slice(2)}&apos;</th>)}
            </tr>
          </thead>
          <tbody>
            {teamIds.map((t) => {
              const bySeason = new Map((history[t.id] ?? []).map((h) => [h.season, h.position]));
              return (
                <tr key={t.id}>
                  <td>
                    <Link href={`/f1/teams/${t.id}`} className="flex items-center gap-2 font-semibold hover:text-f1-soft">
                      <span className="h-4 w-1 rounded-full" style={{ background: t.colour }} />{t.name}
                    </Link>
                  </td>
                  {seasons.map((s) => {
                    const pos = bySeason.get(s);
                    return (
                      <td key={s} className="px-1 text-center">
                        <span className={`inline-grid h-7 w-9 place-items-center rounded-md text-xs font-bold tabular ${cell(pos)}`} title={pos ? `${s}: ${ordinal(pos)}` : `${s}: did not compete under this name`}>
                          {pos ?? "·"}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <DataSourceNote meta={res.value.meta} note="Teams that raced under a different constructor name in earlier seasons show as “·”." />
    </Card>
  );
}

export default async function TeamsPage({ searchParams }: { searchParams: SearchParams }) {
  const current = await getCurrentSeason();
  const season = parseSeason((await searchParams).season, current, FIRST_CONSTRUCTORS_SEASON);
  const [teams, drivers] = await Promise.all([settle(getConstructorStandings(season)), settle(getDriverStandings(season))]);

  return (
    <div className="space-y-12">
      <PageHeader eyebrow={`${season} season`} title="Teams" description="Every constructor on the grid, their drivers, championship standing and recent history.">
        <SeasonSelect seasons={seasonRange(FIRST_CONSTRUCTORS_SEASON, current)} value={season} />
      </PageHeader>

      {!teams.ok ? (
        <ErrorState message={teams.error} />
      ) : teams.value.data.rows.length === 0 ? (
        <EmptyState title={`No constructor standings for ${season}`} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {teams.value.data.rows.map((row) => {
              const line = drivers.ok ? drivers.value.data.rows.filter((d) => d.teams.some((t) => t.id === row.team.id)) : [];
              return (
                <Link key={row.team.id} href={`/f1/teams/${row.team.id}`} className="card card-hover group relative overflow-hidden">
                  <div className="h-1.5" style={{ background: row.team.colour }} />
                  <div className="absolute inset-x-0 top-0 h-28 opacity-30" style={{ background: `linear-gradient(180deg, ${row.team.colour}55, transparent)` }} aria-hidden />
                  <div className="relative p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <TeamBadge name={row.team.name} logoUrl={row.team.logoUrl} colour={row.team.colour} size={48} />
                        <div>
                          <p className="font-display text-xl font-bold leading-tight group-hover:text-f1-soft">{row.team.name}</p>
                          <p className="text-xs text-dim">{row.position ? `${ordinal(row.position)} in ${season}` : row.positionText}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-2xl font-black tabular">{formatPoints(row.points)}</p>
                        <p className="text-[10px] uppercase tracking-wider text-dim">points</p>
                      </div>
                    </div>
                    <ul className="mt-5 space-y-2">
                      {line.map((d) => (
                        <li key={d.driver.id} className="flex items-center justify-between gap-2 rounded-lg bg-ink-900/60 px-2 py-1.5">
                          <span className="flex items-center gap-2">
                            <DriverAvatar name={d.driver.fullName} src={d.driver.headshotUrl} colour={row.team.colour} size={28} />
                            <span className="text-sm font-semibold">{d.driver.fullName}</span>
                          </span>
                          <span className="text-xs tabular text-dim">{d.driver.number ? `#${d.driver.number}` : ""}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 text-xs text-dim">{row.wins} win{row.wins === 1 ? "" : "s"} in {season}</p>
                  </div>
                </Link>
              );
            })}
          </div>
          <DataSourceNote meta={teams.value.meta} note="Team logos © their respective owners, via formula1.com." />

          <section>
            <SectionHeader title="Constructors' championship" />
            <Card className="p-4 sm:p-5">
              <ConstructorStandingsTable rows={teams.value.data.rows} />
            </Card>
          </section>

          <section>
            <SectionHeader title="Historical performance" eyebrow={`Last ${HISTORY_SEASONS} seasons`} />
            <Suspense fallback={<SkeletonRows rows={10} />}>
              <HistoryGrid season={season} teamIds={teams.value.data.rows.map((r) => ({ id: r.team.id, name: r.team.name, colour: r.team.colour }))} />
            </Suspense>
          </section>
        </>
      )}
    </div>
  );
}
