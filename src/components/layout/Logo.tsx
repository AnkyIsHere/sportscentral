import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="group flex items-center gap-2" aria-label="SportsCentral home">
      <span className="relative grid size-8 place-items-center overflow-hidden rounded-lg bg-gradient-to-br from-f1 to-red-800 shadow-lg shadow-f1/20">
        <svg viewBox="0 0 24 24" className="size-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
          <path d="M4 15c3-6 6-9 16-9" />
          <path d="M4 19c4-4 8-6 16-6" opacity=".55" />
        </svg>
      </span>
      <span className="font-display text-lg font-black tracking-tight">
        SPORTS<span className="text-f1">CENTRAL</span>
      </span>
    </Link>
  );
}
