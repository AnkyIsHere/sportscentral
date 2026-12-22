import Link from "next/link";
import clsx from "clsx";
import { AlertTriangle, ArrowRight, Inbox } from "lucide-react";
import type { ReactNode } from "react";
import { AutoRefresh } from "./AutoRefresh";

export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={clsx("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8", className)}>{children}</div>;
}

export function SectionHeader({
  title,
  eyebrow,
  action,
  accent = "var(--color-f1)",
}: {
  title: string;
  eyebrow?: string;
  action?: { href: string; label: string };
  accent?: string;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h2 className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight sm:text-2xl">
          <span className="h-5 w-1 rounded-full" style={{ background: accent }} aria-hidden />
          {title}
        </h2>
      </div>
      {action && (
        <Link
          href={action.href}
          className="group inline-flex shrink-0 items-center gap-1 text-sm font-medium text-mute transition hover:text-white"
        >
          {action.label}
          <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

export function Card({ children, className, as: Tag = "div" }: { children: ReactNode; className?: string; as?: "div" | "section" | "article" }) {
  return <Tag className={clsx("card", className)}>{children}</Tag>;
}

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: "neutral" | "live" | "success" | "warning" | "accent" | "info";
  className?: string;
}) {
  const tones = {
    neutral: "bg-ink-700 text-mute border-ink-600",
    live: "bg-live/15 text-red-300 border-live/40",
    success: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
    warning: "bg-amber-500/10 text-amber-300 border-amber-500/30",
    accent: "bg-f1/15 text-red-200 border-f1/40",
    info: "bg-sky-500/10 text-sky-300 border-sky-500/30",
  } as const;
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function LiveDot() {
  return <span className="inline-block size-2 animate-pulse-dot rounded-full bg-live" aria-hidden />;
}

export function StatTile({ label, value, hint, accent }: { label: string; value: ReactNode; hint?: string; accent?: string }) {
  return (
    <div className="card relative overflow-hidden p-4">
      {accent && <div className="absolute inset-x-0 top-0 h-0.5" style={{ background: accent }} aria-hidden />}
      <p className="eyebrow">{label}</p>
      <p className="mt-1.5 font-display text-2xl font-bold tabular sm:text-3xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-dim">{hint}</p>}
    </div>
  );
}

export function EmptyState({ title, message, icon }: { title: string; message?: string; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-ink-600 px-6 py-10 text-center">
      <div className="text-dim">{icon ?? <Inbox className="size-6" />}</div>
      <p className="font-semibold">{title}</p>
      {message && <p className="max-w-md text-sm text-mute">{message}</p>}
    </div>
  );
}

export function ErrorState({ title, message }: { title?: string; message?: string }) {
  const pending = message?.includes("still being downloaded") ?? false;
  return (
    <div role="alert" className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
      <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-400" />
      <div>
        <p className="font-semibold text-amber-200">{title ?? (pending ? "Loading from the data provider" : "Data temporarily unavailable")}</p>
        <p className="mt-0.5 text-mute">
          {message ?? "The data provider could not be reached. No substitute figures are shown."}{" "}
          {pending ? "This section will refresh automatically." : "Try again shortly."}
        </p>
      </div>
      {pending && <AutoRefresh seconds={30} />}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("animate-pulse rounded-lg bg-ink-700/70", className)} aria-hidden />;
}

export function SkeletonRows({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, children }: { eyebrow?: string; title: string; description?: string; children?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="animate-fade-up">
        {eyebrow && <p className="eyebrow mb-2 text-f1-soft">{eyebrow}</p>}
        <h1 className="font-display text-3xl font-black tracking-tight sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-mute">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
