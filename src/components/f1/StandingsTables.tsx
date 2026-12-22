import Link from "next/link";
import clsx from "clsx";
import type { ConstructorStandingRow, DriverStandingRow } from "@/sports/f1/models";
import { formatPoints } from "@/lib/format";
import { DriverAvatar, TeamBadge } from "./Media";
import { PositionChange } from "./PositionChange";

function PosCell({ position, text }: { position: number | null; text: string }) {
  return (
    <span
      className={clsx(
        "inline-grid size-7 place-items-center rounded-md font-display text-sm font-bold tabular",
        position === 1 && "bg-amber-400/15 text-amber-300",
        position === 2 && "bg-zinc-300/10 text-zinc-200",
        position === 3 && "bg-orange-700/20 text-orange-300",
        (!position || position > 3) && "text-mute",
      )}
    >
      {position ?? text}
    </span>
  );
}

export function DriverStandingsTable({ rows, limit, compact = false }: { rows: DriverStandingRow[]; limit?: number; compact?: boolean }) {
  const list = limit ? rows.slice(0, limit) : rows;
  const leader = rows[0]?.points ?? 0;
  return (
    <div className="overflow-x-auto">
      <table className="table-base">
        <caption className="sr-only">Drivers' championship standings</caption>
        <thead>
          <tr>
            <th className="w-12">Pos</th>
            {!compact && <th className="w-10" aria-label="Change since previous round" />}
            <th>Driver</th>
            {!compact && <th className="hidden md:table-cell">Team</th>}
            <th className="text-right">Wins</th>
            {!compact && <th className="hidden text-right sm:table-cell">Gap</th>}
            <th className="text-right">Pts</th>
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.driver.id}>
              <td><PosCell position={r.position} text={r.positionText} /></td>
              {!compact && <td><PositionChange change={r.change} /></td>}
              <td>
                <Link href={`/f1/drivers/${r.driver.id}`} className="group flex items-center gap-3">
                  <span className="h-6 w-1 rounded-full" style={{ background: r.team?.colour }} aria-hidden />
                  <DriverAvatar name={r.driver.fullName} src={r.driver.headshotUrl} colour={r.team?.colour} size={compact ? 28 : 34} />
                  <span className="min-w-0">
                    <span className="block font-semibold group-hover:text-f1-soft">
                      <span className="hidden text-mute sm:inline">{r.driver.firstName} </span>
                      {r.driver.lastName}
                    </span>
                    {compact && <span className="block text-xs text-dim">{r.team?.name}</span>}
                  </span>
                </Link>
              </td>
              {!compact && (
                <td className="hidden text-mute md:table-cell">
                  {r.teams.map((t) => t.name).join(" / ")}
                </td>
              )}
              <td className="text-right tabular text-mute">{r.wins}</td>
              {!compact && (
                <td className="hidden text-right tabular text-dim sm:table-cell">
                  {r.position === 1 ? "—" : `-${formatPoints(leader - r.points)}`}
                </td>
              )}
              <td className="text-right font-display text-base font-bold tabular">{formatPoints(r.points)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ConstructorStandingsTable({ rows, limit, compact = false }: { rows: ConstructorStandingRow[]; limit?: number; compact?: boolean }) {
  const list = limit ? rows.slice(0, limit) : rows;
  const max = Math.max(1, ...rows.map((r) => r.points));
  return (
    <div className="overflow-x-auto">
      <table className="table-base">
        <caption className="sr-only">Constructors' championship standings</caption>
        <thead>
          <tr>
            <th className="w-12">Pos</th>
            {!compact && <th className="w-10" aria-label="Change since previous round" />}
            <th>Team</th>
            {!compact && <th className="hidden w-1/3 md:table-cell" aria-label="Points share" />}
            <th className="text-right">Wins</th>
            <th className="text-right">Pts</th>
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.team.id}>
              <td><PosCell position={r.position} text={r.positionText} /></td>
              {!compact && <td><PositionChange change={r.change} /></td>}
              <td>
                <Link href={`/f1/teams/${r.team.id}`} className="group flex items-center gap-3">
                  <TeamBadge name={r.team.name} logoUrl={r.team.logoUrl} colour={r.team.colour} size={compact ? 26 : 32} />
                  <span className="font-semibold group-hover:text-f1-soft">{r.team.name}</span>
                </Link>
              </td>
              {!compact && (
                <td className="hidden md:table-cell">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-700">
                    <div className="h-full rounded-full" style={{ width: `${(r.points / max) * 100}%`, background: r.team.colour }} />
                  </div>
                </td>
              )}
              <td className="text-right tabular text-mute">{r.wins}</td>
              <td className="text-right font-display text-base font-bold tabular">{formatPoints(r.points)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
