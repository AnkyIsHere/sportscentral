import type { Metadata } from "next";
import { Container, PageHeader } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "How we source data" };

const SECTIONS = [
  {
    title: "Jolpica-F1",
    body: "The community-maintained successor to the Ergast API. Source of race schedules, results, qualifying, sprints, championship standings, drivers, constructors and circuits from 1950 to today. Rate-limited to roughly 4 requests per second and 500 per hour, so SportsCentral caches every response server-side: finished seasons for 30 days, the current season for one hour.",
  },
  {
    title: "OpenF1",
    body: "Session-level data from 2023 onwards. Used for driver headshots, official team colours, Grand Prix meeting details and to detect whether a session is running right now. No timing data is shown unless it comes from this source.",
  },
  {
    title: "MultiViewer circuit data",
    body: "Track outlines and numbered corners, linked from OpenF1 meetings. Used to draw circuit maps and count corners for layouts raced since 2023.",
  },
  {
    title: "Publisher RSS feeds",
    body: "Headlines from BBC Sport and Motorsport.com. We show the title, summary and image the publisher includes in its public feed and always link to the original article.",
  },
  {
    title: "Reference data",
    body: "A small set of published facts that no free API provides, such as official track lengths. These are labelled “Reference” wherever they appear. Values we can't verify are left blank instead of estimated.",
  },
  {
    title: "What we never do",
    body: "We never invent or simulate scores, statistics or live data. If a provider is unreachable, the page either shows the last cached copy, clearly marked with its timestamp, or explains that the data is unavailable. Sports without a verified data provider show a Coming Soon page.",
  },
  {
    title: "Known limitations",
    body: "Pole positions are counted as races started from grid P1, because qualifying records only begin in 1994. Grid penalties mean this can differ slightly from official pole counts for some modern drivers. Fastest-lap times are available from 2004. Points totals use each era's scoring system and are not normalised.",
  },
];

export default function DataSourcesPage() {
  return (
    <Container className="max-w-3xl py-12">
      <PageHeader eyebrow="Transparency" title="How we source data" description="Every number on SportsCentral can be traced to a named provider and a last-updated time." />
      <div className="space-y-4">
        {SECTIONS.map((s) => (
          <section key={s.title} className="card p-5">
            <h2 className="font-display text-lg font-bold">{s.title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-mute">{s.body}</p>
          </section>
        ))}
      </div>
    </Container>
  );
}
