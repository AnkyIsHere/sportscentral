"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

const LINKS = [
  { href: "/f1", label: "Overview", exact: true },
  { href: "/f1/drivers", label: "Drivers" },
  { href: "/f1/teams", label: "Teams" },
  { href: "/f1/standings", label: "Standings" },
  { href: "/f1/calendar", label: "Calendar" },
  { href: "/f1/results", label: "Results" },
  { href: "/f1/circuits", label: "Circuits" },
  { href: "/f1/records", label: "Records" },
];

export function F1SubNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Formula 1 sections" className="scrollbar-none -mb-px flex gap-1 overflow-x-auto">
      {LINKS.map((l) => {
        const active = l.exact ? pathname === l.href : pathname.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={clsx(
              "relative shrink-0 px-3 py-3 text-sm font-semibold transition",
              active ? "text-white" : "text-mute hover:text-white",
            )}
          >
            {l.label}
            <span
              className={clsx("absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-f1 transition-opacity", active ? "opacity-100" : "opacity-0")}
            />
          </Link>
        );
      })}
    </nav>
  );
}
