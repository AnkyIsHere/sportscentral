import Link from "next/link";
import { Suspense } from "react";
import { Star } from "lucide-react";
import { SPORTS } from "@/sports/registry";
import { Logo } from "./Logo";
import { DesktopNav, MobileNav, type NavSport } from "./NavLinks";
import { SearchBox } from "./SearchBox";

export function Navbar() {
  const sports: NavSport[] = SPORTS.map((s) => ({
    slug: s.slug,
    name: s.name,
    href: s.href,
    accent: s.accent,
    live: s.status === "live",
  }));

  return (
    <header className="sticky top-0 z-50 border-b border-ink-700/80 bg-ink-950/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        <Logo />
        <div className="mx-2 hidden h-6 w-px bg-ink-600 lg:block" />
        <DesktopNav sports={sports} />
        <div className="ml-auto flex items-center gap-2">
          <Suspense>
            <SearchBox className="hidden w-64 md:block xl:w-72" />
          </Suspense>
          <Link
            href="/favourites"
            className="hidden size-10 place-items-center rounded-lg border border-ink-600 text-mute transition hover:bg-ink-800 hover:text-white sm:grid"
            aria-label="My favourites"
            title="My favourites"
          >
            <Star className="size-4" />
          </Link>
          <MobileNav sports={sports} />
        </div>
      </div>
    </header>
  );
}
