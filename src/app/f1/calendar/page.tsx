import type { Metadata } from "next";
import { CalendarPlus } from "lucide-react";
import { settle } from "@/lib/data/types";
import { FIRST_SEASON, getCurrentSeason, getSchedule, seasonRange } from "@/sports/f1/service";
import { parseSeason, type SearchParams } from "@/sports/f1/params";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/primitives";
import { SeasonSelect } from "@/components/ui/SeasonSelect";
import { DataSourceNote } from "@/components/data/DataSourceNote";
import { RaceCard } from "@/components/f1/RaceCard";

export const metadata: Metadata = { title: "F1 Race Calendar" };

const monthFmt = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" });

export default async function CalendarPage({ searchParams }: { searchParams: SearchParams }) {
  const current = await getCurrentSeason();
  const season = parseSeason((await searchParams).season, current);
  const res = await settle(getSchedule(season));

  const races = res.ok ? res.value.data.races : [];
  const nextRound = races.find((r) => r.status !== "completed")?.round;
  const byMonth = new Map<string, typeof races>();
  for (const r of races) {
    const m = monthFmt.format(new Date(r.startsAt));
    byMonth.set(m, [...(byMonth.get(m) ?? []), r]);
  }
  const completed = races.filter((r) => r.status === "completed").length;
  const hasUpcoming = races.some((r) => r.status !== "completed");

  return (
    <div>
      <PageHeader
        eyebrow={`${season} season`}
        title="Race calendar"
        description={races.length ? `${races.length} Grands Prix · ${completed} completed · ${races.length - completed} to go. Session times shown in UTC.` : undefined}
      >
        <SeasonSelect seasons={seasonRange(FIRST_SEASON, current)} value={season} />
        {hasUpcoming && (
          <a
            href={`/api/f1/calendar?season=${season}`}
            className="inline-flex items-center gap-2 rounded-lg border border-ink-600 bg-ink-800 px-3 py-1.5 text-sm font-semibold transition hover:border-f1 hover:text-white"
            download
          >
            <CalendarPlus className="size-4" /> Add to my calendar
          </a>
        )}
      </PageHeader>

      {!res.ok ? (
        <ErrorState message={res.error} />
      ) : races.length === 0 ? (
        <EmptyState title={`The ${season} calendar has not been published yet`} />
      ) : (
        <div className="space-y-10">
          {[...byMonth.entries()].map(([month, list]) => (
            <section key={month}>
              <h2 className="eyebrow mb-3 text-white/70">{month}</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {list.map((r) => (
                  <RaceCard key={r.round} race={r} highlight={r.round === nextRound} showSessions={r.status !== "completed"} />
                ))}
              </div>
            </section>
          ))}
          <DataSourceNote meta={res.value.meta} note="Completed rounds link to results; upcoming rounds link to the circuit guide." />
        </div>
      )}
    </div>
  );
}
