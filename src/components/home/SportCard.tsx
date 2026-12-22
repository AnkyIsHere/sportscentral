import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { SportDefinition } from "@/sports/registry";
import { Badge, LiveDot } from "@/components/ui/primitives";
import { SportIcon } from "./SportIcon";

export function SportCard({ sport, index }: { sport: SportDefinition; index: number }) {
  const live = sport.status === "live";
  return (
    <Link
      href={sport.href}
      className="card card-hover group relative flex min-h-48 flex-col overflow-hidden p-5 animate-fade-up"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <div
        className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full opacity-20 blur-3xl transition-opacity group-hover:opacity-40"
        style={{ background: sport.accent }}
        aria-hidden
      />
      <div className="flex items-start justify-between">
        <span className="grid size-11 place-items-center rounded-xl border border-white/10" style={{ background: `${sport.accent}22`, color: sport.accent }}>
          <SportIcon slug={sport.slug} className="size-6" />
        </span>
        {live ? (
          <Badge tone="success"><LiveDot /> Live data</Badge>
        ) : (
          <Badge tone="neutral">Coming soon</Badge>
        )}
      </div>
      <h3 className="mt-5 font-display text-xl font-bold">{sport.name}</h3>
      <p className="mt-1 text-sm text-mute">{sport.tagline}</p>
      <div className="mt-auto flex items-center justify-between pt-4">
        <p className="truncate text-xs text-dim">{sport.competitions.join(" · ")}</p>
        <ArrowUpRight className="size-4 shrink-0 text-dim transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
      </div>
      <span className="absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0 transition-transform duration-300 group-hover:scale-x-100" style={{ background: sport.accent }} />
    </Link>
  );
}
