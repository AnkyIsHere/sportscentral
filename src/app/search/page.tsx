import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Flag, MapPin, SearchX, Users } from "lucide-react";
import type { SearchHit } from "@/lib/domain/types";
import { searchAllSports } from "@/sports/search";
import { getSport } from "@/sports/registry";
import { Container, EmptyState, ErrorState, PageHeader, SkeletonRows } from "@/components/ui/primitives";
import { SearchBox } from "@/components/layout/SearchBox";
import { DriverAvatar } from "@/components/f1/Media";
import type { SearchParams } from "@/sports/f1/params";

export const metadata: Metadata = { title: "Search" };
export const dynamic = "force-dynamic";

const GROUPS: { kind: SearchHit["kind"]; label: string; icon: typeof Users }[] = [
  { kind: "athlete", label: "Athletes", icon: Users },
  { kind: "team", label: "Teams", icon: Flag },
  { kind: "venue", label: "Venues", icon: MapPin },
];

async function Results({ q }: { q: string }) {
  const { hits, failed } = await searchAllSports(q);
  return (
    <div className="space-y-8">
      {failed.length > 0 && <ErrorState message={`Search for ${failed.map((s) => getSport(s)?.name).join(", ")} is temporarily unavailable.`} />}
      {hits.length === 0 && failed.length === 0 && (
        <EmptyState icon={<SearchX className="size-6" />} title={`No results for “${q}”`} message="Try a surname, team or circuit name. Formula 1 is searchable today; other sports will be added as they launch." />
      )}
      {GROUPS.map(({ kind, label, icon: Icon }) => {
        const list = hits.filter((h) => h.kind === kind);
        if (list.length === 0) return null;
        return (
          <section key={kind}>
            <h2 className="eyebrow mb-3 flex items-center gap-2"><Icon className="size-3.5" /> {label} ({list.length})</h2>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((h) => (
                <li key={`${h.sport}-${h.kind}-${h.id}`}>
                  <Link href={h.href} className="card card-hover flex items-center gap-3 p-3">
                    {kind === "athlete" ? (
                      <DriverAvatar name={h.title} src={h.imageUrl ?? null} colour={h.colour} size={40} />
                    ) : (
                      <span className="grid size-10 place-items-center rounded-lg bg-ink-700 text-mute"><Icon className="size-4" /></span>
                    )}
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{h.title}</span>
                      <span className="block truncate text-xs text-dim">{getSport(h.sport)?.name} · {h.subtitle}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";

  return (
    <Container className="py-10">
      <PageHeader title={q ? `Results for “${q}”` : "Search"} description="Search drivers, teams and circuits across every Formula 1 season since 1950." />
      <Suspense>
        <SearchBox className="mb-8 max-w-xl" autoFocus={!q} />
      </Suspense>
      {q.length >= 2 ? (
        <Suspense key={q} fallback={<SkeletonRows rows={6} />}>
          <Results q={q} />
        </Suspense>
      ) : (
        <p className="text-sm text-mute">Enter at least two characters.</p>
      )}
    </Container>
  );
}
