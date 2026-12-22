import Link from "next/link";
import { Timer } from "lucide-react";
import type { QualifyingRow, RaceResultRow } from "@/sports/f1/models";
import { formatPoints } from "@/lib/format";
import { DriverAvatar } from "./Media";

function DriverCell({ row }: { row: { driver: RaceResultRow["driver"]; team: RaceResultRow["team"] } }) {
  return (
    <Link href={`/f1/drivers/${row.driver.id}`} className="group flex items-center gap-3">
      <span className="h-6 w-1 rounded-full" style={{ background: row.team.colour }} aria-hidden />
      <DriverAvatar name={row.driver.fullName} src={row.driver.headshotUrl} colour={row.team.colour} size={30} />
      <span>
        <span className="block font-semibold group-hover:text-f1-soft">{row.driver.fullName}</span>
        <span className="block text-xs text-dim">{row.team.name}</span>
      </span>
    </Link>
  );
}

export function RaceResultsTable({ rows, showFastestLap = true }: { rows: RaceResultRow[]; showFastestLap?: boolean }) {
  const fastest = rows.find((r) => r.fastestLap?.rank === 1);
  return (
    <div className="overflow-x-auto">
      <table className="table-base">
        <caption className="sr-only">Classification</caption>
        <thead>
          <tr>
            <th className="w-12">Pos</th>
            <th className="w-12">No.</th>
            <th>Driver</th>
            <th className="hidden text-right sm:table-cell">Grid</th>
            <th className="hidden text-right md:table-cell">Laps</th>
            <th className="text-right">Time / Status</th>
            {showFastestLap && <th className="hidden text-right lg:table-cell">Fastest lap</th>}
            <th className="text-right">Pts</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const gained = r.grid && r.position ? r.grid - r.position : null;
            return (
              <tr key={r.driver.id}>
                <td className="font-display text-base font-bold tabular">{r.position ?? r.positionText}</td>
                <td className="tabular text-dim">{r.number}</td>
                <td><DriverCell row={r} /></td>
                <td className="hidden text-right tabular text-mute sm:table-cell">
                  {r.grid === 0 ? "Pit" : (r.grid ?? "–")}
                  {gained !== null && gained !== 0 && r.grid !== 0 && (
                    <span className={`ml-1.5 text-xs ${gained > 0 ? "text-up" : "text-down"}`}>
                      {gained > 0 ? `+${gained}` : gained}
                    </span>
                  )}
                </td>
                <td className="hidden text-right tabular text-mute md:table-cell">{r.laps ?? "–"}</td>
                <td className="text-right tabular">{r.time ?? <span className="text-mute">{r.status}</span>}</td>
                {showFastestLap && (
                  <td className="hidden text-right tabular lg:table-cell">
                    {r.fastestLap?.time ? (
                      <span className={r.fastestLap.rank === 1 ? "inline-flex items-center gap-1 font-semibold text-fuchsia-300" : "text-mute"}>
                        {r.fastestLap.rank === 1 && <Timer className="size-3.5" />}
                        {r.fastestLap.time}
                      </span>
                    ) : (
                      <span className="text-dim">–</span>
                    )}
                  </td>
                )}
                <td className="text-right font-display font-bold tabular">{r.points > 0 ? formatPoints(r.points) : <span className="text-dim">0</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {showFastestLap && fastest?.fastestLap?.time && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-mute">
          <Timer className="size-3.5 text-fuchsia-300" />
          Fastest lap: <span className="font-semibold text-white">{fastest.driver.fullName}</span> — {fastest.fastestLap.time}
          {fastest.fastestLap.lap ? ` on lap ${fastest.fastestLap.lap}` : ""}
        </p>
      )}
    </div>
  );
}

export function QualifyingTable({ rows }: { rows: QualifyingRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="table-base">
        <caption className="sr-only">Qualifying classification</caption>
        <thead>
          <tr>
            <th className="w-12">Pos</th>
            <th className="w-12">No.</th>
            <th>Driver</th>
            <th className="text-right">Q1</th>
            <th className="text-right">Q2</th>
            <th className="text-right">Q3</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.driver.id}>
              <td className="font-display text-base font-bold tabular">{r.position}</td>
              <td className="tabular text-dim">{r.number}</td>
              <td><DriverCell row={r} /></td>
              <td className="text-right tabular text-mute">{r.q1 ?? "–"}</td>
              <td className="text-right tabular text-mute">{r.q2 ?? "–"}</td>
              <td className={`text-right tabular ${r.position === 1 ? "font-semibold text-white" : "text-mute"}`}>{r.q3 ?? "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
