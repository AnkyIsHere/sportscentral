import { getCurrentSeason, getSchedule } from "@/sports/f1/service";
import { parseSeason } from "@/sports/f1/params";

/**
 * iCalendar (.ics) export of every session in a season, so users can get
 * reminders for upcoming races in their own calendar app.
 */

const SESSION_MINUTES: Record<string, number> = {
  Race: 120,
  Sprint: 60,
  Qualifying: 60,
  "Sprint Qualifying": 45,
};

const icsDate = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const escape = (s: string) => s.replace(/\\/g, "\\\\").replace(/[,;]/g, (m) => `\\${m}`).replace(/\n/g, "\\n");

export async function GET(request: Request) {
  const current = await getCurrentSeason();
  const season = parseSeason(new URL(request.url).searchParams.get("season") ?? undefined, current);

  let races;
  try {
    races = (await getSchedule(season)).data.races;
  } catch {
    return new Response("Calendar data is temporarily unavailable.", { status: 503 });
  }

  const stamp = icsDate(new Date());
  const events = races.flatMap((race) =>
    race.sessions.map((s) => {
      const start = new Date(s.startsAt);
      const end = new Date(start.getTime() + (SESSION_MINUTES[s.name] ?? 60) * 60_000);
      return [
        "BEGIN:VEVENT",
        `UID:f1-${race.season}-${race.round}-${s.name.replace(/\s+/g, "-").toLowerCase()}@sportscentral`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${icsDate(start)}`,
        `DTEND:${icsDate(end)}`,
        `SUMMARY:${escape(`F1 ${race.name} — ${s.name}`)}`,
        `LOCATION:${escape(`${race.circuit.name}, ${race.circuit.locality}, ${race.circuit.country}`)}`,
        "BEGIN:VALARM",
        "TRIGGER:-PT30M",
        "ACTION:DISPLAY",
        `DESCRIPTION:${escape(`${s.name} starts in 30 minutes`)}`,
        "END:VALARM",
        "END:VEVENT",
      ].join("\r\n");
    }),
  );

  const body = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SportsCentral//F1 Calendar//EN", "CALSCALE:GREGORIAN", `X-WR-CALNAME:F1 ${season}`, ...events, "END:VCALENDAR"].join("\r\n");

  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="f1-${season}.ics"`,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
