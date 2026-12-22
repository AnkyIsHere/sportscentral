import Link from "next/link";
import clsx from "clsx";

/** URL-driven tabs (server-rendered, shareable, no client JS). */
export function LinkTabs({ tabs, active }: { tabs: { id: string; label: string; href: string; disabled?: boolean }[]; active: string }) {
  return (
    <div role="tablist" className="inline-flex rounded-xl border border-ink-600 bg-ink-850 p-1">
      {tabs.map((t) =>
        t.disabled ? (
          <span key={t.id} className="cursor-not-allowed rounded-lg px-3 py-1.5 text-sm font-medium text-ink-500" title="Not available for this event">
            {t.label}
          </span>
        ) : (
          <Link
            key={t.id}
            href={t.href}
            role="tab"
            aria-selected={active === t.id}
            scroll={false}
            className={clsx(
              "rounded-lg px-3 py-1.5 text-sm font-medium transition",
              active === t.id ? "bg-f1 text-white shadow" : "text-mute hover:bg-ink-700 hover:text-white",
            )}
          >
            {t.label}
          </Link>
        ),
      )}
    </div>
  );
}
