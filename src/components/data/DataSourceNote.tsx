import clsx from "clsx";
import { Clock, Database, History } from "lucide-react";
import { SOURCES, type DataMeta } from "@/lib/data/types";
import { formatDateTime } from "@/lib/format";

/**
 * Provenance footer for any data block: source names, last-updated time, and
 * a warning when the value is a cached fallback after an upstream failure.
 */
export function DataSourceNote({ meta, className, note }: { meta: DataMeta; className?: string; note?: string }) {
  const sources = meta.sources.map((s) => SOURCES[s]);
  return (
    <div className={clsx("mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-dim", className)}>
      {sources.length > 0 && (
        <span className="inline-flex items-center gap-1">
          <Database className="size-3" />
          {sources.map((s, i) => (
            <span key={s.id}>
              {i > 0 && ", "}
              {s.kind === "reference" ? (
                <span>{s.name}</span>
              ) : (
                <a href={s.url} target="_blank" rel="noreferrer" className="underline-offset-2 hover:text-mute hover:underline">
                  {s.name}
                </a>
              )}
            </span>
          ))}
        </span>
      )}
      <span className="inline-flex items-center gap-1">
        <Clock className="size-3" />
        Last updated {formatDateTime(meta.fetchedAt)}
      </span>
      {meta.stale && (
        <span className="inline-flex items-center gap-1 text-amber-400">
          <History className="size-3" />
          Cached copy — refreshing from the provider
        </span>
      )}
      {note && <span className="w-full text-dim/90 sm:w-auto">{note}</span>}
    </div>
  );
}

export function ReferenceDataTag() {
  return (
    <span
      title="Curated published specification, not fetched from a live API"
      className="ml-1.5 rounded border border-sky-500/30 bg-sky-500/10 px-1 py-px align-middle text-[9px] font-semibold uppercase tracking-wide text-sky-300"
    >
      Reference
    </span>
  );
}
