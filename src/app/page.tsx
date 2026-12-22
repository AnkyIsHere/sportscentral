import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, BarChart3, CalendarDays, Flag, History, MapPinned, Trophy, Users } from "lucide-react";
import { SPORTS } from "@/sports/registry";
import { Container, SectionHeader, Skeleton, SkeletonRows } from "@/components/ui/primitives";
import { SportCard } from "@/components/home/SportCard";
import { HeroStats, LatestNews, LiveAndUpcoming, RecentChampions, Trending } from "@/components/home/HomeSections";

export const dynamic = "force-dynamic";

const QUICK_LINKS = [
  { href: "/f1/standings", label: "F1 Standings", icon: Trophy, desc: "Drivers' & constructors' tables" },
  { href: "/f1/calendar", label: "F1 Calendar", icon: CalendarDays, desc: "Every round and session time" },
  { href: "/f1/results", label: "F1 Results", icon: Flag, desc: "Race, qualifying and sprint" },
  { href: "/f1/drivers", label: "F1 Drivers", icon: Users, desc: "Profiles and career stats" },
  { href: "/f1/circuits", label: "F1 Circuits", icon: MapPinned, desc: "Track maps and past winners" },
  { href: "/f1/records", label: "F1 Records", icon: History, desc: "Champions and all-time leaders" },
];

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-ink-700">
        <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" aria-hidden />
        <div className="absolute -top-40 left-1/2 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-f1/20 blur-[120px]" aria-hidden />
        <Container className="relative py-20 sm:py-28">
          <p className="eyebrow mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/80 animate-fade-up">
            <BarChart3 className="size-3.5 text-f1-soft" /> The universal sports data hub
          </p>
          <h1 className="max-w-4xl font-display text-5xl font-black leading-[0.95] tracking-tight sm:text-7xl animate-fade-up [animation-delay:80ms]">
            Every Sport. <span className="text-mute">Every Statistic.</span>{" "}
            <span className="bg-gradient-to-r from-f1 to-orange-400 bg-clip-text text-transparent">One Place.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-mute animate-fade-up [animation-delay:160ms]">
            Championship standings, results, schedules, athletes and decades of history — sourced from real data
            providers and clearly timestamped. Formula 1 is live today, with more sports on the way.
          </p>
          <div className="mt-8 flex flex-wrap gap-3 animate-fade-up [animation-delay:240ms]">
            <Link href="/f1" className="inline-flex items-center gap-2 rounded-xl bg-f1 px-5 py-3 font-semibold text-white shadow-lg shadow-f1/25 transition hover:bg-red-600">
              Open F1 dashboard <ArrowRight className="size-4" />
            </Link>
            <Link href="#sports" className="inline-flex items-center gap-2 rounded-xl border border-ink-500 px-5 py-3 font-semibold text-white transition hover:bg-ink-800">
              Browse sports
            </Link>
          </div>
          <Suspense fallback={<div className="mt-10 grid max-w-xl grid-cols-2 gap-3"><Skeleton className="h-24" /><Skeleton className="h-24" /></div>}>
            <HeroStats />
          </Suspense>
        </Container>
      </section>

      <Container className="space-y-16 py-14">
        <section id="sports" className="scroll-mt-24">
          <SectionHeader title="Choose your sport" eyebrow="Sports" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SPORTS.map((s, i) => (
              <SportCard key={s.slug} sport={s} index={i} />
            ))}
          </div>
        </section>

        <section>
          <SectionHeader title="Live & upcoming" eyebrow="Events" action={{ href: "/f1/calendar", label: "Full calendar" }} />
          <Suspense fallback={<SkeletonRows rows={5} />}>
            <LiveAndUpcoming />
          </Suspense>
        </section>

        <section>
          <SectionHeader title="Latest sports news" eyebrow="Headlines" />
          <Suspense fallback={<div className="grid gap-4 lg:grid-cols-5"><Skeleton className="h-80 lg:col-span-2" /><div className="space-y-2 lg:col-span-3"><SkeletonRows rows={6} /></div></div>}>
            <LatestNews />
          </Suspense>
        </section>

        <div className="grid gap-10 lg:grid-cols-2">
          <section>
            <SectionHeader title="In form" eyebrow="Trending athletes & teams" action={{ href: "/f1/standings", label: "Standings" }} />
            <Suspense fallback={<SkeletonRows rows={6} />}>
              <Trending />
            </Suspense>
          </section>
          <section>
            <SectionHeader title="Recent champions" eyebrow="Championship results" action={{ href: "/f1/records", label: "All champions" }} />
            <Suspense fallback={<SkeletonRows rows={5} />}>
              <RecentChampions />
            </Suspense>
          </section>
        </div>

        <section>
          <SectionHeader title="Quick access" eyebrow="Dashboards" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {QUICK_LINKS.map(({ href, label, icon: Icon, desc }) => (
              <Link key={href} href={href} className="card card-hover group flex items-center gap-4 p-4">
                <span className="grid size-10 place-items-center rounded-lg bg-f1/15 text-f1-soft">
                  <Icon className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{label}</span>
                  <span className="block truncate text-sm text-mute">{desc}</span>
                </span>
                <ArrowRight className="size-4 text-dim transition group-hover:translate-x-0.5 group-hover:text-white" />
              </Link>
            ))}
          </div>
        </section>
      </Container>
    </>
  );
}
