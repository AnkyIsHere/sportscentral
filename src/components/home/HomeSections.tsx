import Link from "next/link";
import { CalendarDays, Crown, Radio, TrendingUp, Trophy } from "lucide-react";
import { settle, mergeMeta } from "@/lib/data/types";
import { formatDate, formatPoints, formatRelative, formatSession } from "@/lib/format";
import { getNews } from "@/lib/news/rss";
import { GENERAL_NEWS_FEEDS, getSport } from "@/sports/registry";
import {
  getConstructorChampion,
  getInForm,
  getLastCompletedSeason,
  getLatestRaceResult,
  getLiveSession,
  getSchedule,
  getSeasonChampion,
  seasonRange,
} from "@/sports/f1/service";
import { Badge, Card, EmptyState, ErrorState, LiveDot } from "@/components/ui/primitives";
import { DataSourceNote } from "@/components/data/DataSourceNote";
import { NewsList } from "@/components/news/NewsList";
import { DriverAvatar } from "@/components/f1/Media";

/** Live strip under the hero: real season facts only. */
export async function HeroStats() {
  const schedule = await settle(getSchedule());
  if (!schedule.ok) return null;
  const { season, races } = schedule.value.data;
  const done = races.filter((r) => r.status === "completed").length;
  const next = races.find((r) => r.status !== "completed");
  const items = [
    { label: `F1 ${season}`, value: `${done}/${races.length}`, hint: "Grands Prix completed" },
    next
      ? { label: "Next Grand Prix", value: next.name.replace(" Grand Prix", " GP"), hint: formatDate(next.startsAt) }
      : { label: "Season status", value: "Complete", hint: "Next calendar not yet published" },
  ];
  return (
    <dl className="mt-10 grid max-w-xl grid-cols-2 gap-3">
      {items.map((i) => (
        <div key={i.label} className="rounded-xl border border-white/10 bg-white/[0.03] p-4 backdrop-blur">
          <dt className="eyebrow">{i.label}</dt>
          <dd className="mt-1 font-display text-xl font-bold tabular sm:text-2xl">{i.value}</dd>
          <dd className="text-xs text-dim">{i.hint}</dd>
        </div>
      ))}
    </dl>
  );
}

export async function LiveAndUpcoming() {
  const [live, schedule, last] = await Promise.all([settle(getLiveSession()), settle(getSchedule()), settle(getLatestRaceResult())]);
  if (!schedule.ok) return <ErrorState message={schedule.error} />;

  const { races, season } = schedule.value.data;
  const upcoming = races.filter((r) => r.status !== "completed").slice(0, 3);
  const liveSession = live.ok ? live.value.data : null;
  const lastRace = last.ok ? last.value.data : null;
  const f1 = getSport("f1")!;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="p-5 lg:col-span-2">
        <div className="mb-4 flex items-center justify-between">
          <p className="flex items-center gap-2 font-semibold">
            <span className="size-2 rounded-full" style={{ background: f1.accent }} /> Formula 1
          </p>
          {liveSession ? (
            <Badge tone="live"><LiveDot /> Live now</Badge>
          ) : (
            <Badge tone="neutral"><Radio className="size-3" /> No session live</Badge>
          )}
        </div>

        {liveSession && (
          <Link href="/f1" className="mb-4 flex items-center justify-between rounded-xl border border-live/40 bg-live/10 p-4 transition hover:bg-live/15">
            <div>
              <p className="eyebrow text-red-300">On track now</p>
              <p className="mt-1 font-display text-lg font-bold">{liveSession.session_name} · {liveSession.circuit_short_name}</p>
              <p className="text-sm text-mute">{liveSession.country_name} — started {formatRelative(liveSession.date_start)}</p>
            </div>
          </Link>
        )}

        {upcoming.length > 0 ? (
          <ul className="divide-y divide-ink-700">
            {upcoming.map((r) => {
              const nextSession = r.sessions.find((s) => new Date(s.startsAt).getTime() > Date.now());
              return (
                <li key={r.round} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{r.name}</p>
                    <p className="truncate text-sm text-mute">{r.circuit.name}, {r.circuit.country}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-display font-semibold tabular">{formatDate(r.startsAt)}</p>
                    {nextSession && <p className="text-xs text-dim">{nextSession.name}: {formatSession(nextSession.startsAt)}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState
            icon={<CalendarDays className="size-6" />}
            title={`The ${season} season is complete`}
            message="The next calendar will appear here as soon as it is published by the data provider."
          />
        )}

        {lastRace && lastRace.results.length >= 3 && (
          <div className="mt-5 rounded-xl border border-ink-700 bg-ink-900/60 p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="eyebrow">Latest result · {lastRace.name}</p>
              <Link href={`/f1/results?season=${lastRace.season}&round=${lastRace.round}`} className="text-xs font-semibold text-mute hover:text-white">
                Full classification →
              </Link>
            </div>
            <ol className="grid gap-2 sm:grid-cols-3">
              {lastRace.results.slice(0, 3).map((r) => (
                <li key={r.driver.id} className="flex items-center gap-3">
                  <span className="font-display text-xl font-black text-dim">P{r.position}</span>
                  <DriverAvatar name={r.driver.fullName} src={r.driver.headshotUrl} colour={r.team.colour} size={34} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{r.driver.lastName}</span>
                    <span className="block truncate text-xs text-dim">{r.team.name}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}
        <DataSourceNote meta={mergeMeta(schedule.value.meta, live.ok ? live.value.meta : undefined, last.ok ? last.value.meta : undefined)} />
      </Card>

      <Card className="p-5">
        <p className="mb-3 font-semibold">Other sports</p>
        <p className="text-sm text-mute">
          Live scores and fixtures for cricket, football, basketball, tennis and MotoGP will appear here once each
          module is connected to a licensed data provider. Until then we show no scores rather than placeholders.
        </p>
        <ul className="mt-4 grid gap-2">
          {["cricket", "football", "basketball", "tennis", "motogp"].map((slug) => {
            const s = getSport(slug)!;
            return (
              <li key={slug}>
                <Link href={s.href} className="flex items-center justify-between rounded-lg border border-ink-700 px-3 py-2 text-sm transition hover:border-ink-500 hover:bg-ink-800">
                  <span className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: s.accent }} />{s.name}</span>
                  <span className="text-xs text-dim">Coming soon</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

export async function LatestNews() {
  const feeds = [...GENERAL_NEWS_FEEDS, ...getSport("f1")!.newsFeeds];
  const news = await settle(getNews(feeds, 9));
  if (!news.ok) return <ErrorState title="News feeds unavailable" message={news.error} />;
  return (
    <>
      <NewsList items={news.value.data} />
      <DataSourceNote meta={news.value.meta} note="Headlines link to the original publisher." />
    </>
  );
}

export async function Trending() {
  const form = await settle(getInForm(3));
  if (!form.ok) return <ErrorState message={form.error} />;
  const { drivers, teams, rounds, season } = form.value.data;
  if (drivers.length === 0) return <EmptyState title="No completed rounds yet this season" />;
  const max = Math.max(1, ...drivers.map((d) => d.points));

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center gap-2">
        <TrendingUp className="size-4 text-f1-soft" />
        <p className="text-sm text-mute">
          Points scored over the last {rounds.length} Grands Prix of {season} ({rounds.map((r) => r.short).join(", ")})
        </p>
      </div>
      <div className="grid gap-6 md:grid-cols-5">
        <ol className="space-y-3 md:col-span-3">
          {drivers.map((d, i) => (
            <li key={d.id}>
              <Link href={`/f1/drivers/${d.id}`} className="group flex items-center gap-3">
                <span className="w-5 font-display font-bold text-dim">{i + 1}</span>
                <span className="w-28 truncate font-semibold group-hover:text-f1-soft sm:w-40">{d.name}</span>
                <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-ink-700">
                  <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(d.points / max) * 100}%`, background: d.colour }} />
                </span>
                <span className="w-12 text-right font-display font-bold tabular">{formatPoints(d.points)}</span>
              </Link>
            </li>
          ))}
        </ol>
        <div className="md:col-span-2">
          <p className="eyebrow mb-3">Teams in form</p>
          <ul className="space-y-2">
            {teams.map((t) => (
              <li key={t.id}>
                <Link href={`/f1/teams/${t.id}`} className="flex items-center justify-between rounded-lg border border-ink-700 px-3 py-2 transition hover:border-ink-500">
                  <span className="flex items-center gap-2 font-semibold"><span className="h-4 w-1 rounded-full" style={{ background: t.colour }} />{t.name}</span>
                  <span className="font-display font-bold tabular">{formatPoints(t.points)} pts</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <DataSourceNote meta={form.value.meta} note="Includes sprint points." />
    </Card>
  );
}

export async function RecentChampions() {
  const last = await getLastCompletedSeason();
  const seasons = seasonRange(last - 4, last);
  const rows = await Promise.all(
    seasons.map(async (s) => {
      const [d, c] = await Promise.all([settle(getSeasonChampion(s)), settle(getConstructorChampion(s))]);
      return { season: s, driver: d.ok ? d.value : null, team: c.ok ? c.value : null };
    }),
  );
  const metas = rows.flatMap((r) => [r.driver?.meta, r.team?.meta]);
  if (rows.every((r) => !r.driver)) return <ErrorState />;

  return (
    <Card className="overflow-hidden">
      <ul className="divide-y divide-ink-700">
        {rows.map(({ season, driver, team }) => (
          <li key={season} className="grid grid-cols-[3.5rem_1fr] items-center gap-3 px-4 py-3 sm:grid-cols-[4rem_1fr_1fr]">
            <span className="font-display text-lg font-black text-f1-soft">{season}</span>
            <div className="flex items-center gap-2">
              <Crown className="size-4 shrink-0 text-amber-400" />
              {driver?.data ? (
                <Link href={`/f1/drivers/${driver.data.id}`} className="min-w-0 hover:text-f1-soft">
                  <span className="block truncate font-semibold">{driver.data.name}</span>
                  <span className="block text-xs text-dim">Drivers' champion · {formatPoints(driver.data.points)} pts</span>
                </Link>
              ) : (
                <span className="text-dim">Unavailable</span>
              )}
            </div>
            <div className="col-start-2 flex items-center gap-2 sm:col-start-auto">
              <Trophy className="size-4 shrink-0 text-mute" />
              {team?.data ? (
                <Link href={`/f1/teams/${team.data.id}`} className="min-w-0 hover:text-f1-soft">
                  <span className="block truncate font-semibold">{team.data.name}</span>
                  <span className="block text-xs text-dim">Constructors' champion</span>
                </Link>
              ) : (
                <span className="text-dim">Unavailable</span>
              )}
            </div>
          </li>
        ))}
      </ul>
      <div className="px-4 pb-4">
        <DataSourceNote meta={mergeMeta(...metas)} />
      </div>
    </Card>
  );
}
