import Link from "next/link";
import clsx from "clsx";
import { MapPin } from "lucide-react";
import type { F1Race } from "@/sports/f1/models";
import { formatDate, formatSession } from "@/lib/format";
import { Badge, LiveDot } from "@/components/ui/primitives";

export function RaceStatusBadge({ status }: { status: F1Race["status"] }) {
  if (status === "live")
    return (
      <Badge tone="live">
        <LiveDot /> Race weekend
      </Badge>
    );
  if (status === "completed") return <Badge tone="neutral">Completed</Badge>;
  return <Badge tone="info">Upcoming</Badge>;
}

/** Calendar card. Links to results when the race has been run. */
export function RaceCard({ race, highlight = false, showSessions = false }: { race: F1Race; highlight?: boolean; showSessions?: boolean }) {
  const href = race.status === "completed" ? `/f1/results?season=${race.season}&round=${race.round}` : `/f1/circuits/${race.circuit.id}`;
  return (
    <Link
      href={href}
      className={clsx(
        "card card-hover group relative flex flex-col overflow-hidden p-4",
        highlight && "border-f1/50 bg-gradient-to-br from-f1/10 to-transparent",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Round {race.round}{race.hasSprint && " · Sprint"}</p>
          <h3 className="mt-1 font-display text-lg font-bold leading-tight group-hover:text-f1-soft">{race.name}</h3>
        </div>
        <RaceStatusBadge status={race.status} />
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-sm text-mute">
        <MapPin className="size-3.5 shrink-0" />
        <span className="truncate">{race.circuit.name}</span>
      </p>
      <p className="mt-0.5 pl-5 text-xs text-dim">{race.circuit.locality}, {race.circuit.country}</p>
      <p className="mt-3 font-display text-sm font-semibold tabular">{formatDate(race.startsAt)}</p>
      {showSessions && (
        <ul className="mt-3 space-y-1 border-t border-ink-700 pt-3 text-xs">
          {race.sessions.map((s) => (
            <li key={s.name} className="flex justify-between gap-2">
              <span className="text-mute">{s.name}</span>
              <span className="tabular text-white/80">{formatSession(s.startsAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </Link>
  );
}
