import { Bike, Dribbble, Flag, Goal, Trophy } from "lucide-react";
import type { SportSlug } from "@/lib/domain/types";

function CricketIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m3 21 3-3" />
      <path d="M6 18 17.5 6.5a2.1 2.1 0 0 0-3-3L3 15l3 3Z" />
      <circle cx="18" cy="18" r="2.5" />
    </svg>
  );
}

function TennisIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M5.6 5.6a9 9 0 0 1 0 12.8M18.4 5.6a9 9 0 0 0 0 12.8" />
    </svg>
  );
}

export function SportIcon({ slug, className }: { slug: SportSlug; className?: string }) {
  switch (slug) {
    case "f1":
      return <Flag className={className} aria-hidden />;
    case "cricket":
      return <CricketIcon className={className} />;
    case "football":
      return <Goal className={className} aria-hidden />;
    case "basketball":
      return <Dribbble className={className} aria-hidden />;
    case "tennis":
      return <TennisIcon className={className} />;
    case "motogp":
      return <Bike className={className} aria-hidden />;
    default:
      return <Trophy className={className} aria-hidden />;
  }
}
