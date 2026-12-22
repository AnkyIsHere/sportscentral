"use client";

import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

export function SearchBox({ className, autoFocus }: { className?: string; autoFocus?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");

  return (
    <form
      role="search"
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const query = q.trim();
        if (query.length >= 2) router.push(`/search?q=${encodeURIComponent(query)}`);
      }}
    >
      <label className="relative block">
        <span className="sr-only">Search drivers, teams and circuits</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-dim" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoFocus={autoFocus}
          placeholder="Search drivers, teams, circuits…"
          minLength={2}
          className="w-full rounded-lg border border-ink-600 bg-ink-800/80 py-2 pl-9 pr-3 text-sm text-white placeholder:text-dim transition focus:border-f1 focus:bg-ink-800 focus:outline-none"
        />
      </label>
    </form>
  );
}
