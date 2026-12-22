"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { Menu, Star, X } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { SearchBox } from "./SearchBox";

export interface NavSport {
  slug: string;
  name: string;
  href: string;
  accent: string;
  live: boolean;
}

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

export function DesktopNav({ sports }: { sports: NavSport[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Sports" className="hidden items-center gap-0.5 lg:flex">
      {sports.map((s) => (
        <Link
          key={s.slug}
          href={s.href}
          className={clsx(
            "relative rounded-md px-3 py-2 text-sm font-medium transition",
            isActive(pathname, s.href) ? "text-white" : "text-mute hover:text-white",
          )}
        >
          {s.name}
          {!s.live && <span className="ml-1 align-super text-[9px] font-semibold uppercase text-dim">soon</span>}
          {isActive(pathname, s.href) && (
            <span className="absolute inset-x-3 -bottom-[13px] h-0.5 rounded-full" style={{ background: s.accent }} />
          )}
        </Link>
      ))}
    </nav>
  );
}

export function MobileNav({ sports }: { sports: NavSport[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? "Close menu" : "Open menu"}
        className="grid size-10 place-items-center rounded-lg border border-ink-600 text-white transition hover:bg-ink-800"
      >
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </button>
      {open && createPortal(
        // Portalled: the header's backdrop-filter would otherwise become the containing block.
        <div id="mobile-menu" className="fixed inset-x-0 bottom-0 top-16 z-40 overflow-y-auto border-t border-ink-700 bg-ink-950 p-4 lg:hidden">
          <Suspense>
            <SearchBox className="mb-4" />
          </Suspense>
          <p className="eyebrow mb-2">Sports</p>
          <ul className="grid gap-1">
            {sports.map((s) => (
              <li key={s.slug}>
                <Link
                  href={s.href}
                  className={clsx(
                    "flex items-center justify-between rounded-lg px-3 py-3 text-base font-medium transition",
                    isActive(pathname, s.href) ? "bg-ink-800 text-white" : "text-mute hover:bg-ink-850 hover:text-white",
                  )}
                >
                  <span className="flex items-center gap-3">
                    <span className="size-2 rounded-full" style={{ background: s.accent }} />
                    {s.name}
                  </span>
                  {!s.live && <span className="text-xs uppercase text-dim">Coming soon</span>}
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/favourites" className="mt-4 flex items-center gap-2 rounded-lg px-3 py-3 text-mute hover:bg-ink-850 hover:text-white">
            <Star className="size-4" /> My favourites
          </Link>
        </div>,
        document.body,
      )}
    </div>
  );
}
