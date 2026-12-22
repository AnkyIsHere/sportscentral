import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { settle } from "@/lib/data/types";
import { formatPoints } from "@/lib/format";
import {
  FIRST_SEASON,
  getConstructorStandings,
  getCurrentSeason,
  getDriverStandings,
  getSeasonProgression,
  seasonRange,
} from "@/sports/f1/service";
import { parseSeason, type SearchParams } from "@/sports/f1/params";
import { Card, EmptyState, ErrorState, PageHeader, SectionHeader, Skeleton } from "@/components/ui/primitives";
import { SeasonSelect } from "@/components/ui/SeasonSelect";
import { LinkTabs } from "@/components/ui/LinkTabs";
import { DataSourceNote } from "@/components/data/DataSourceNote";
import { ConstructorStandingsTable, DriverStandingsTable } from "@/components/f1/StandingsTables";
import { PointsProgressionChart } from "@/components/charts/Charts";

export const metadata: Metadata = { title: "F1 Standings" };

async function ProgressionSection({ season, view }: { season: number; view: "drivers" | "constructors" }) {
  const res = await settle(getSeasonProgression(season));
  if (!res.ok) return <ErrorState message={res.error} />;
  const p = res.value.data;
  if (p.rounds.length === 0) return <EmptyState title="No races completed yet" />;

  return (
    <div className="space-y-10">
      <section>
        <SectionHeader title="Points progression" eyebrow="Cumulative points after each round" />
        <Card className="p-4 sm:p-5">
          {view === "drivers" ? (
            <PointsProgressionChart data={p.driverCumulative} series={p.drivers} initialVisible={6} />
          ) : (
            <PointsProgressionChart data={p.teamCumulative} series={p.teams} initialVisible={p.teams.length} />
          )}
          <DataSourceNote meta={res.value.meta} note="Calculated from race and sprint classifications. Penalties applied to the championship outside a race may not be reflected." />
        </Card>
      </section>

      {view === "drivers" && (
        <section>
          <SectionHeader title="Points earned per race" eyebrow="Race + sprint points by round" />
          <Card className="p-2 sm:p-4">
            <div className="overflow-x-auto">
              <table className="table-base text-xs">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-10 bg-ink-850">Driver</th>
                    {p.rounds.map((r) => (
                      <th key={r.round} className="px-1.5 text-center leading-tight" title={`Round ${r.round}: ${r.name}`}>
                        <span className="block text-white/70">{r.round}</span>
                        <span className="block">{r.short.slice(0, 3).toUpperCase()}</span>
                      </th>
                    ))}
                    <th className="text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {p.drivers.map((d) => {
                    const per = p.driverPerRound[d.id] ?? {};
                    const total = Object.values(per).reduce((a, b) => a + b, 0);
                    return (
                      <tr key={d.id}>
                        <td className="sticky left-0 z-10 bg-ink-850">
                          <Link href={`/f1/drivers/${d.id}`} className="flex items-center gap-2 font-semibold hover:text-f1-soft">
                            <span className="h-3 w-1 rounded-full" style={{ background: d.colour }} />
                            {d.short}
                          </Link>
                        </td>
                        {p.rounds.map((r) => {
                          const v = per[r.round];
                          const strength = v ? Math.min(1, v / 33) : 0;
                          return (
                            <td key={r.round} className="px-1 text-center">
                              <span
                                className="inline-grid h-6 min-w-7 place-items-center rounded tabular"
                                style={{ background: v ? `rgba(225, 6, 0, ${0.12 + strength * 0.55})` : "transparent", color: v ? "#fff" : "#3a3a43" }}
                                title={`${d.name} — ${r.name}: ${v ?? 0} pts`}
                              >
                                {v === undefined ? "·" : formatPoints(v)}
                              </span>
                            </td>
                          );
                        })}
                        <td className="text-right font-display text-sm font-bold tabular">{formatPoints(total)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="px-2 pt-3 text-[11px] text-dim">“·” = did not take part in that round.</p>
          </Card>
        </section>
      )}
    </div>
  );
}

export default async function StandingsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const current = await getCurrentSeason();
  const season = parseSeason(sp.season, current);
  const view = sp.view === "constructors" && season >= 1958 ? "constructors" : "drivers";
  const drivers = view === "drivers" ? await settle(getDriverStandings(season)) : null;
  const teams = view === "constructors" ? await settle(getConstructorStandings(season)) : null;
  const res = (drivers ?? teams)!;

  return (
    <div className="space-y-10">
      <PageHeader eyebrow="World Championship" title={`${season} standings`} description="Official championship tables with movement since the previous round. Choose any season back to 1950.">
        <SeasonSelect seasons={seasonRange(FIRST_SEASON, current)} value={season} />
      </PageHeader>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <LinkTabs
          active={view}
          tabs={[
            { id: "drivers", label: "Drivers", href: `/f1/standings?season=${season}` },
            ...(season >= 1958 ? [{ id: "constructors", label: "Constructors", href: `/f1/standings?season=${season}&view=constructors` }] : []),
          ]}
        />
        {res.ok && res.value.data.round > 0 && <p className="text-sm text-mute">After round {res.value.data.round}</p>}
      </div>

      <Card className="p-4 sm:p-5">
        {!res.ok ? (
          <ErrorState message={res.error} />
        ) : res.value.data.rows.length === 0 ? (
          <EmptyState title="No standings available for this season yet" />
        ) : drivers?.ok ? (
          <DriverStandingsTable rows={drivers.value.data.rows} />
        ) : teams?.ok ? (
          <ConstructorStandingsTable rows={teams.value.data.rows} />
        ) : null}
        {res.ok && <DataSourceNote meta={res.value.meta} note="Arrows show change since the previous round." />}
      </Card>

      <Suspense fallback={<Skeleton className="h-[28rem]" />}>
        <ProgressionSection season={season} view={view} />
      </Suspense>
    </div>
  );
}
