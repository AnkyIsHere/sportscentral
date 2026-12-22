import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Construction } from "lucide-react";
import { settle } from "@/lib/data/types";
import { getNews } from "@/lib/news/rss";
import { getSport } from "@/sports/registry";
import { Container, ErrorState, SectionHeader, SkeletonRows } from "@/components/ui/primitives";
import { DataSourceNote } from "@/components/data/DataSourceNote";
import { NewsList } from "@/components/news/NewsList";
import { SportIcon } from "@/components/home/SportIcon";

type Params = Promise<{ sport: string }>;

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const sport = getSport((await params).sport);
  return { title: sport ? `${sport.name} — Coming soon` : "Sport" };
}

async function SportNews({ slug }: { slug: string }) {
  const sport = getSport(slug)!;
  const res = await settle(getNews(sport.newsFeeds, 8));
  if (!res.ok) return <ErrorState title="Headlines unavailable" message={res.error} />;
  return (
    <>
      <NewsList items={res.value.data} featured={false} />
      <DataSourceNote meta={res.value.meta} note="Headlines link to the original publisher." />
    </>
  );
}

export default async function ComingSoonPage({ params }: { params: Params }) {
  const { sport: slug } = await params;
  const sport = getSport(slug);
  if (!sport) notFound();
  if (sport.status === "live") redirect(sport.href);

  return (
    <>
      <section className="relative overflow-hidden border-b border-ink-700">
        <div className="absolute -top-32 left-1/2 h-96 w-[800px] -translate-x-1/2 rounded-full opacity-25 blur-[120px]" style={{ background: sport.accent }} aria-hidden />
        <Container className="relative py-20 text-center">
          <span className="mx-auto grid size-16 place-items-center rounded-2xl border border-white/10" style={{ background: `${sport.accent}22`, color: sport.accent }}>
            <SportIcon slug={sport.slug} className="size-8" />
          </span>
          <p className="eyebrow mt-6 inline-flex items-center gap-2"><Construction className="size-3.5" /> Coming soon</p>
          <h1 className="mt-3 font-display text-4xl font-black tracking-tight sm:text-6xl">{sport.name}</h1>
          <p className="mx-auto mt-4 max-w-xl text-lg text-mute">
            The {sport.name.toLowerCase()} dashboard is in development. We only publish statistics from verified data
            providers, so scores, tables and player stats will appear here once the integration is complete.
          </p>
          <div className="mx-auto mt-8 grid max-w-2xl gap-3 text-left sm:grid-cols-2">
            <div className="card p-4">
              <p className="eyebrow mb-2">Planned coverage</p>
              <ul className="space-y-1 text-sm">{sport.competitions.map((c) => <li key={c}>{c}</li>)}</ul>
            </div>
            <div className="card p-4">
              <p className="eyebrow mb-2">Data providers under evaluation</p>
              <ul className="space-y-1 text-sm">{sport.plannedSources.map((c) => <li key={c}>{c}</li>)}</ul>
            </div>
          </div>
          <Link href="/" className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-mute hover:text-white">
            <ArrowLeft className="size-4" /> Back to all sports
          </Link>
        </Container>
      </section>
      <Container className="py-14">
        <SectionHeader title={`Latest ${sport.name.toLowerCase()} headlines`} eyebrow="From around the web" accent={sport.accent} />
        <Suspense fallback={<SkeletonRows rows={6} />}>
          <SportNews slug={sport.slug} />
        </Suspense>
      </Container>
    </>
  );
}
