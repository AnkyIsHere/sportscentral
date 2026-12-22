"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { ChevronDown, Loader2 } from "lucide-react";

/** Dropdown bound to a URL search param, so selections are shareable and server-rendered. */
export function ParamSelect({
  options,
  value,
  param,
  label,
  resetParams = [],
}: {
  options: { value: string; label: string }[];
  value: string;
  param: string;
  label: string;
  /** Params removed when this value changes (e.g. `round` when the season changes). */
  resetParams?: string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  return (
    <label className="relative inline-flex items-center gap-2 text-sm">
      <span className="text-mute">{label}</span>
      <span className="relative">
        <select
          className="max-w-[16rem] appearance-none truncate rounded-lg border border-ink-600 bg-ink-800 py-1.5 pl-3 pr-8 font-semibold tabular text-white transition hover:border-ink-500 focus:border-f1"
          value={value}
          onChange={(e) => {
            const next = new URLSearchParams(params.toString());
            next.set(param, e.target.value);
            resetParams.forEach((p) => next.delete(p));
            startTransition(() => router.push(`${pathname}?${next.toString()}`, { scroll: false }));
          }}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {pending ? (
          <Loader2 className="pointer-events-none absolute right-2 top-1/2 size-4 -translate-y-1/2 animate-spin text-mute" />
        ) : (
          <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-4 -translate-y-1/2 text-mute" />
        )}
      </span>
    </label>
  );
}

export function SeasonSelect({
  seasons,
  value,
  param = "season",
  label = "Season",
  resetParams = [],
}: {
  seasons: number[];
  value: number;
  param?: string;
  label?: string;
  resetParams?: string[];
}) {
  return (
    <ParamSelect
      options={seasons.map((s) => ({ value: String(s), label: String(s) }))}
      value={String(value)}
      param={param}
      label={label}
      resetParams={resetParams}
    />
  );
}
