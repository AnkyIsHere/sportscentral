import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExternalLink, MapPin, Timer } from "lucide-react";
import { settle, mergeMeta } from "@/lib/data/types";
import { formatDate } from "@/lib/format";
import { getCircuit, getCircuitHistory, getCircuitLayout, getCurrentSeason, getSchedule } from "@/sports/f1/service";
import { CIRCUIT_LENGTH_KM } from "@/sports/f1/reference";
import type { F1Race } from "@/sports/f1/models";
import { Card, EmptyState, ErrorState, SectionHeader, Skeleton, SkeletonRows } from "@/components/ui/primitives";
import { DataSourceNote, ReferenceDataTag } from "@/components/data/DataSourceNote";
import { TrackMap } from "@/components/f1/TrackMap";
import { DriverAvatar } from "@/components/f1/Media";
import { LeaderBarChart } from "@/components/charts/Charts";

type Params = Promise<{ circuitId: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { circuitId } = await params;
  const res = await settle(getCircuit(circuitId));
  return { title: res.ok && res.value.data ? res.value.data.name : "Circuit" };
}

/** Most recent race at this circuit within the seasons OpenF1 covers (2023+). */
async function findRecentRace(circuitId: string, currentSeason: number): Promise<F1Race | null> {
  for (let s = currentSeason; s >= Math.max(2023, currentSeason - 3); s--) {
    const sched = await settle(getSchedule(s));
    if (!sched.ok) continue;
    const race = [...sched.value.data.races].reverse().find((r) => r.circuit.id === circuitId);
    if (race) return race;
  }
  return null;
}

async function Layout({ circuitId, name, season }: { circuitId: string; name: string; season: number }) {
  const race = await findRecentRace(circuitId, season);
  const layout = race ? await settle(getCircuitLayout(race)) : null;
  const data = layout?.ok ? layout.value.data : null;
  const length = CIRCUIT_LENGTH_KM[circuitId];
  const corners = data?.info?.corners.length;

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <Card className="relative flex aspect-[4/3] items-center justify-center overflow-hidden p-6 lg:col-span-3">
        {data?.info ? (
          <TrackMap info={data.info} label={name} />
        ) : data?.meeting.circuit_image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={data.meeting.circuit_image} alt={`${name} layout`} className="max-h-full max-w-full object-contain" />
        ) : (
          <EmptyState title="Track map unavailable" message="Detailed layout data is available for circuits used since 2023." />
        )}
        {race && data && <span className="absolute bottom-3 left-4 text-[11px] text-dim">Layout as raced in {race.season}</span>}
      </Card>
      <div className="grid content-start gap-3 lg:col-span-2">
        <Card className="p-4">
          <p className="eyebrow">Track length</p>
          <p className="mt-1 font-display text-3xl font-bold tabular">
            {length ? `${length.toFixed(3)} km` : "—"}
            {length && <ReferenceDataTag />}
          </p>
          {!length && <p className="text-xs text-dim">Not available for this layout</p>}
        </Card>
        <Card className="p-4">
          <p className="eyebrow">Corners</p>
          <p className="mt-1 font-display text-3xl font-bold tabular">{corners ?? "—"}</p>
          <p className="text-xs text-dim">{corners ? "Numbered corners on the current layout" : "Corner data available from 2023"}</p>
        </Card>
        {data?.meeting && (
          <Card className="flex items-center gap-3 p-4">
            {data.meeting.country_flag && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={data.meeting.country_flag} alt="" className="h-8 w-12 rounded object-cover" />
            )}
            <div>
              <p className="font-semibold">{data.meeting.meeting_official_name}</p>
              <p className="text-xs text-dim">{data.meeting.circuit_type ? `${data.meeting.circuit_type} circuit` : data.meeting.location}</p>
            </div>
          </Card>
        )}
        {layout?.ok && <DataSourceNote meta={layout.value.meta} className="mt-0" />}
      </div>
    </div>
  );
}

async function History({ circuitId }: { circuitId: string }) {
  const res = await settle(getCircuitHistory(circuitId));
  if (!res.ok) return <ErrorState message={res.error} />;
  const { winners, fastestLaps } = res.value.data;
  if (winners.length === 0) return <EmptyState title="No Formula 1 World Championship races held here yet" />;

  const winCounts = new Map<string, { label: string; value: number; colour: string }>();
  for (const w of winners) {
    const e = winCounts.get(w.driver.id) ?? { label: w.driver.fullName, value: 0, colour: w.team.colour };
    e.value++;
    winCounts.set(w.driver.id, e);
  }
  const topWinners = [...winCounts.values()].sort((a, b) => b.value - a.value).slice(0, 8);
  const quickest = fastestLaps.length ? fastestLaps.reduce((best, f) => (f.ms < best.ms ? f : best)) : null;
  const recentFastest = fastestLaps[0];
  const first = winners.at(-1)!;

  return (
    <div className="space-y-10">
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="eyebrow">World Championship races</p>
          <p className="mt-1 font-display text-3xl font-bold tabular">{winners.length}</p>
          <p className="text-xs text-dim">First: {first.season} {first.raceName}</p>
        </Card>
        <Card className="p-4 sm:col-span-2">
          <p className="eyebrow flex items-center gap-1.5"><Timer className="size-3.5 text-fuchsia-300" /> Fastest race lap on record</p>
          {quickest ? (
            <>
              <p className="mt-1 font-display text-3xl font-bold tabular">{quickest.time}</p>
              <p className="text-sm text-mute">
                {quickest.driver.fullName} ({quickest.team.name}), {quickest.season}
              </p>
              <p className="mt-2 text-xs text-dim">
                Quickest race lap in Jolpica-F1 data (lap times recorded since 2004). Layout changes, car regulations and
                conditions differ between years, so this is not necessarily the official FIA lap record for the current
                layout.
                {recentFastest && recentFastest.season !== quickest.season && ` Most recent fastest lap: ${recentFastest.time} by ${recentFastest.driver.fullName} in ${recentFastest.season}.`}
              </p>
            </>
          ) : (
            <p className="mt-1 text-sm text-mute">No lap-time data recorded for races at this circuit (pre-2004 events only).</p>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="lg:col-span-3">
          <SectionHeader title="Previous winners" />
          <Card className="max-h-[32rem] overflow-y-auto p-2 sm:p-4">
            <table className="table-base">
              <thead className="sticky top-0 bg-ink-850">
                <tr>
                  <th>Season</th>
                  <th>Winner</th>
                  <th className="hidden sm:table-cell">Team</th>
                  <th className="hidden text-right md:table-cell">Race time</th>
                </tr>
              </thead>
              <tbody>
                {winners.map((w) => (
                  <tr key={`${w.season}-${w.round}`}>
                    <td>
                      <Link href={`/f1/results?season=${w.season}&round=${w.round}`} className="font-display font-bold hover:text-f1-soft">{w.season}</Link>
                    </td>
                    <td>
                      <Link href={`/f1/drivers/${w.driver.id}`} className="flex items-center gap-2 hover:text-f1-soft">
                        <DriverAvatar name={w.driver.fullName} src={w.driver.headshotUrl} colour={w.team.colour} size={26} />
                        <span className="font-semibold">{w.driver.fullName}</span>
                      </Link>
                    </td>
                    <td className="hidden text-mute sm:table-cell">{w.team.name}</td>
                    <td className="hidden text-right tabular text-mute md:table-cell">{w.time ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </section>
        <section className="lg:col-span-2">
          <SectionHeader title="Most wins here" />
          <Card className="p-4">
            <LeaderBarChart data={topWinners} valueLabel="Wins" />
          </Card>
        </section>
      </div>
      <DataSourceNote meta={res.value.meta} />
    </div>
  );
}

export default async function CircuitPage({ params }: { params: Params }) {
  const { circuitId } = await params;
  const [res, season] = await Promise.all([settle(getCircuit(circuitId)), getCurrentSeason()]);
  if (!res.ok) return <ErrorState message={res.error} />;
  const circuit = res.value.data;
  if (!circuit) notFound();

  const schedule = await settle(getSchedule(season));
  const thisSeason = schedule.ok ? schedule.value.data.races.find((r) => r.circuit.id === circuit.id) : undefined;
  const osm = `https://www.openstreetmap.org/?mlat=${circuit.lat}&mlon=${circuit.lng}#map=14/${circuit.lat}/${circuit.lng}`;

  return (
    <div className="space-y-10">
      <div className="animate-fade-up">
        <p className="eyebrow mb-2 text-f1-soft">Circuit guide</p>
        <h1 className="font-display text-3xl font-black tracking-tight sm:text-4xl">{circuit.name}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-mute">
          <a href={osm} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-white">
            <MapPin className="size-4" /> {circuit.locality}, {circuit.country}
            <span className="text-dim">({circuit.lat.toFixed(3)}, {circuit.lng.toFixed(3)})</span>
          </a>
          {thisSeason && (
            <span>
              {season}: Round {thisSeason.round} · {thisSeason.name} · {formatDate(thisSeason.startsAt)}
            </span>
          )}
          {circuit.wikiUrl && (
            <a href={circuit.wikiUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-white">
              Circuit history <ExternalLink className="size-3.5" />
            </a>
          )}
        </div>
        <DataSourceNote meta={mergeMeta(res.value.meta, schedule.ok ? schedule.value.meta : undefined)} />
      </div>

      <Suspense fallback={<div className="grid gap-4 lg:grid-cols-5"><Skeleton className="aspect-[4/3] lg:col-span-3" /><div className="space-y-3 lg:col-span-2"><Skeleton className="h-24" /><Skeleton className="h-24" /></div></div>}>
        <Layout circuitId={circuit.id} name={circuit.name} season={season} />
      </Suspense>

      <Suspense fallback={<SkeletonRows rows={10} />}>
        <History circuitId={circuit.id} />
      </Suspense>
    </div>
  );
}
