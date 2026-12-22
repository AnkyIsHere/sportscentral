import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { settle, mergeMeta } from "@/lib/data/types";
import { formatPoints } from "@/lib/format";
import {
  FIRST_SEASON,
  getAllTimeLeaders,
  getConstructorChampions,
  getConstructorStandings,
  getDriverChampions,
  getDriverStandings,
  getLastCompletedSeason,
  getSchedule,
  seasonRange,
  type LeaderKind,
} from "@/sports/f1/service";
import type { Champion } from "@/sports/f1/models";
import { parseSeason, type SearchParams } from "@/sports/f1/params";
import { Card, ErrorState, PageHeader, SectionHeader, Skeleton, SkeletonRows } from "@/components/ui/primitives";
import { SeasonSelect } from "@/components/ui/SeasonSelect";
import { DataSourceNote } from "@/components/data/DataSourceNote";
import { LeaderBarChart, SeasonCompareChart } from "@/components/charts/Charts";

export const metadata: Metadata = { title: "F1 Historical Records" };

function titleCounts(champions: Champion[]) {
  const map = new Map<string, { label: string; value: number }>();
  for (const c of champions) {
    const e = map.get(c.id) ?? { label: c.name, value: 0 };
    e.value++;
    map.set(c.id, e);
  }
  return [...map.values()].sort((a, b) => b.value - a.value).slice(0, 10);
}

async function ChampionsSection({ kind }: { kind: "drivers" | "constructors" }) {
  const res = await settle(kind === "drivers" ? getDriverChampions() : getConstructorChampions());
  if (!res.ok) return <ErrorState message={res.error} />;
  const { champions, missing } = res.value.data;
  const hrefBase = kind === "drivers" ? "/f1/drivers" : "/f1/teams";

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card className="max-h-[34rem] overflow-y-auto p-2 sm:p-4 lg:col-span-3">
        <table className="table-base">
          <thead className="sticky top-0 z-10 bg-ink-850">
            <tr>
              <th>Season</th>
              <th>{kind === "drivers" ? "Champion" : "Constructor"}</th>
              {kind === "drivers" && <th className="hidden sm:table-cell">Team</th>}
              <th className="text-right">Wins</th>
              <th className="text-right">Pts</th>
            </tr>
          </thead>
          <tbody>
            {champions.map((c) => (
              <tr key={c.season}>
                <td><Link href={`/f1/standings?season=${c.season}${kind === "constructors" ? "&view=constructors" : ""}`} className="font-display font-bold hover:text-f1-soft">{c.season}</Link></td>
                <td><Link href={`${hrefBase}/${c.id}`} className="font-semibold hover:text-f1-soft">{c.name}</Link></td>
                {kind === "drivers" && <td className="hidden text-mute sm:table-cell">{c.teamName}</td>}
                <td className="text-right tabular text-mute">{c.wins}</td>
                <td className="text-right font-display font-bold tabular">{formatPoints(c.points)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card className="p-4 lg:col-span-2">
        <p className="eyebrow mb-3">Most titles</p>
        <LeaderBarChart data={titleCounts(champions)} valueLabel="Titles" colour={kind === "drivers" ? "#fbbf24" : "#E10600"} />
      </Card>
      <div className="lg:col-span-5">
        <DataSourceNote
          meta={res.value.meta}
          note={missing > 0 ? `${missing} season(s) could not be loaded right now and are omitted.` : kind === "constructors" ? "The constructors' championship was first awarded in 1958." : undefined}
        />
      </div>
    </div>
  );
}

const LEADER_META: Record<LeaderKind, { title: string; colour: string; note?: string }> = {
  wins: { title: "Most race wins", colour: "#E10600" },
  podiums: { title: "Most podiums", colour: "#f97316" },
  poles: { title: "Most pole positions", colour: "#a855f7", note: "Counted as races started from grid P1." },
};

async function LeadersSection({ kind }: { kind: LeaderKind }) {
  const res = await settle(getAllTimeLeaders(kind, 12));
  const meta = LEADER_META[kind];
  return (
    <Card className="p-4">
      <p className="eyebrow mb-3">{meta.title}</p>
      {res.ok ? (
        <>
          <LeaderBarChart data={res.value.data.map((r) => ({ label: r.name, value: r.count }))} colour={meta.colour} valueLabel={meta.title.replace("Most ", "")} />
          <DataSourceNote meta={res.value.meta} note={meta.note} />
        </>
      ) : (
        <ErrorState message={res.error} />
      )}
    </Card>
  );
}

async function loadSeasonSummary(season: number) {
  const [drivers, teams, schedule] = await Promise.all([
    settle(getDriverStandings(season)),
    settle(getConstructorStandings(season)),
    settle(getSchedule(season)),
  ]);
  if (!drivers.ok) return null;
  const rows = drivers.value.data.rows;
  return {
    season,
    races: schedule.ok ? schedule.value.data.races.length : null,
    champion: rows[0],
    runnerUp: rows[1],
    constructor: teams.ok ? teams.value.data.rows[0] : undefined,
    winners: rows.filter((r) => r.wins > 0).length,
    topPoints: rows.slice(0, 10).map((r) => r.points),
    meta: mergeMeta(drivers.value.meta, teams.ok ? teams.value.meta : undefined, schedule.ok ? schedule.value.meta : undefined),
  };
}

async function Comparison({ a, b }: { a: number; b: number }) {
  const [sa, sb] = await Promise.all([loadSeasonSummary(a), loadSeasonSummary(b)]);
  if (!sa || !sb) return <ErrorState />;
  const rows: { label: string; a: string; b: string }[] = [
    { label: "Grands Prix", a: String(sa.races ?? "—"), b: String(sb.races ?? "—") },
    { label: "Drivers' champion", a: sa.champion?.driver.fullName ?? "—", b: sb.champion?.driver.fullName ?? "—" },
    { label: "Champion's points", a: sa.champion ? formatPoints(sa.champion.points) : "—", b: sb.champion ? formatPoints(sb.champion.points) : "—" },
    { label: "Champion's wins", a: String(sa.champion?.wins ?? "—"), b: String(sb.champion?.wins ?? "—") },
    {
      label: "Title margin",
      a: sa.champion && sa.runnerUp ? `${formatPoints(sa.champion.points - sa.runnerUp.points)} pts` : "—",
      b: sb.champion && sb.runnerUp ? `${formatPoints(sb.champion.points - sb.runnerUp.points)} pts` : "—",
    },
    { label: "Constructors' champion", a: sa.constructor?.team.name ?? "—", b: sb.constructor?.team.name ?? "—" },
    { label: "Different race winners", a: String(sa.winners), b: String(sb.winners) },
  ];
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="overflow-hidden">
        <table className="table-base">
          <thead>
            <tr>
              <th />
              <th className="text-right text-f1-soft">{a}</th>
              <th className="text-right">{b}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <td className="text-mute">{r.label}</td>
                <td className="text-right font-semibold">{r.a}</td>
                <td className="text-right font-semibold">{r.b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card className="p-4">
        <p className="eyebrow mb-3">Points of the top 10 finishers</p>
        <SeasonCompareChart a={sa.topPoints} b={sb.topPoints} labelA={String(a)} labelB={String(b)} />
      </Card>
      <div className="lg:col-span-2">
        <DataSourceNote meta={mergeMeta(sa.meta, sb.meta)} note="Points systems have changed many times since 1950, so raw totals are not directly comparable across eras." />
      </div>
    </div>
  );
}

export default async function RecordsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const last = await getLastCompletedSeason();
  const a = parseSeason(sp.a, last);
  const b = sp.b ? parseSeason(sp.b, last) : last - 10;
  const seasons = seasonRange(FIRST_SEASON, last);

  return (
    <div className="space-y-14">
      <PageHeader eyebrow="Since 1950" title="Historical records" description="World champions, all-time leaders and season-versus-season comparisons from the complete championship archive." />

      <section>
        <SectionHeader title="Season comparison" eyebrow="Head to head" />
        <div className="mb-4 flex flex-wrap gap-4">
          <SeasonSelect seasons={seasons} value={a} param="a" label="Season A" />
          <SeasonSelect seasons={seasons} value={b} param="b" label="Season B" />
        </div>
        <Suspense key={`${a}-${b}`} fallback={<Skeleton className="h-80" />}>
          <Comparison a={a} b={b} />
        </Suspense>
      </section>

      <section>
        <SectionHeader title="All-time leaders" eyebrow="Career records" />
        <div className="grid gap-4 lg:grid-cols-3">
          {(["wins", "podiums", "poles"] as const).map((k) => (
            <Suspense key={k} fallback={<Skeleton className="h-96" />}>
              <LeadersSection kind={k} />
            </Suspense>
          ))}
        </div>
      </section>

      <section>
        <SectionHeader title="Drivers' world champions" />
        <Suspense fallback={<SkeletonRows rows={10} />}>
          <ChampionsSection kind="drivers" />
        </Suspense>
      </section>

      <section>
        <SectionHeader title="Constructors' champions" />
        <Suspense fallback={<SkeletonRows rows={10} />}>
          <ChampionsSection kind="constructors" />
        </Suspense>
      </section>
    </div>
  );
}
