import type { Metadata } from "next";
import Link from "next/link";
import { MapPin, Ruler } from "lucide-react";
import { settle } from "@/lib/data/types";
import { formatDate } from "@/lib/format";
import { FIRST_SEASON, getCurrentSeason, getSchedule, seasonRange } from "@/sports/f1/service";
import { CIRCUIT_LENGTH_KM } from "@/sports/f1/reference";
import { parseSeason, type SearchParams } from "@/sports/f1/params";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/primitives";
import { SeasonSelect } from "@/components/ui/SeasonSelect";
import { DataSourceNote, ReferenceDataTag } from "@/components/data/DataSourceNote";
import { RaceStatusBadge } from "@/components/f1/RaceCard";

export const metadata: Metadata = { title: "F1 Circuits" };

export default async function CircuitsPage({ searchParams }: { searchParams: SearchParams }) {
  const current = await getCurrentSeason();
  const season = parseSeason((await searchParams).season, current);
  const res = await settle(getSchedule(season));

  return (
    <div>
      <PageHeader eyebrow={`${season} season`} title="Circuits" description="Every venue on the calendar. Open a circuit for its track map, lap record context and past winners.">
        <SeasonSelect seasons={seasonRange(FIRST_SEASON, current)} value={season} />
      </PageHeader>

      {!res.ok ? (
        <ErrorState message={res.error} />
      ) : res.value.data.races.length === 0 ? (
        <EmptyState title="No circuits for this season yet" />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {res.value.data.races.map((race) => {
              const length = season >= 2023 ? CIRCUIT_LENGTH_KM[race.circuit.id] : undefined;
              return (
                <Link key={race.round} href={`/f1/circuits/${race.circuit.id}`} className="card card-hover group relative overflow-hidden p-5">
                  <span className="pointer-events-none absolute -right-3 -top-6 font-display text-8xl font-black text-white/[0.04] tabular">{String(race.round).padStart(2, "0")}</span>
                  <div className="relative flex items-start justify-between gap-3">
                    <p className="eyebrow">Round {race.round}</p>
                    <RaceStatusBadge status={race.status} />
                  </div>
                  <h2 className="relative mt-2 font-display text-xl font-bold leading-tight group-hover:text-f1-soft">{race.circuit.name}</h2>
                  <p className="relative mt-1 flex items-center gap-1.5 text-sm text-mute">
                    <MapPin className="size-3.5" /> {race.circuit.locality}, {race.circuit.country}
                  </p>
                  <div className="relative mt-4 flex items-center justify-between border-t border-ink-700 pt-3 text-sm">
                    <span className="text-mute">{race.name.replace(" Grand Prix", " GP")} · {formatDate(race.startsAt)}</span>
                    {length && (
                      <span className="flex items-center gap-1 font-semibold tabular">
                        <Ruler className="size-3.5 text-dim" /> {length.toFixed(3)} km
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
          <DataSourceNote meta={res.value.meta} note="Track lengths are published specifications for current layouts." />
          <p className="mt-1 text-[11px] text-dim">
            Lengths marked <ReferenceDataTag /> on circuit pages come from curated reference data, not a live API.
          </p>
        </>
      )}
    </div>
  );
}
