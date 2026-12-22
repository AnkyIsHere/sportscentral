import { ExternalLink, Newspaper } from "lucide-react";
import type { NewsItem } from "@/lib/news/rss";
import { formatRelative } from "@/lib/format";

/** Headlines from publisher RSS feeds. Every item links to the original article. */
export function NewsList({ items, featured = true }: { items: NewsItem[]; featured?: boolean }) {
  if (items.length === 0) return <p className="text-sm text-mute">No recent headlines.</p>;
  const [lead, ...rest] = items;
  return (
    <div className="grid gap-4 lg:grid-cols-5">
      {featured && lead && (
        <a href={lead.url} target="_blank" rel="noreferrer" className="card card-hover group overflow-hidden lg:col-span-2">
          <div className="relative aspect-[16/9] bg-ink-700">
            {lead.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={lead.imageUrl} alt="" loading="lazy" className="size-full object-cover opacity-90 transition group-hover:opacity-100" />
            ) : (
              <div className="grid size-full place-items-center text-dim"><Newspaper className="size-8" /></div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-ink-850 via-transparent" />
          </div>
          <div className="p-4">
            <p className="eyebrow">{lead.publisher}{lead.publishedAt && ` · ${formatRelative(lead.publishedAt)}`}</p>
            <h3 className="mt-1.5 font-display text-lg font-bold leading-snug group-hover:text-f1-soft">{lead.title}</h3>
            {lead.summary && <p className="mt-2 line-clamp-3 text-sm text-mute">{lead.summary}</p>}
          </div>
        </a>
      )}
      <ul className={featured ? "grid content-start gap-2 lg:col-span-3" : "grid gap-2 lg:col-span-5 sm:grid-cols-2"}>
        {(featured ? rest : items).map((n) => (
          <li key={n.id}>
            <a href={n.url} target="_blank" rel="noreferrer" className="group flex gap-3 rounded-xl border border-transparent p-2 transition hover:border-ink-600 hover:bg-ink-850">
              <div className="size-16 shrink-0 overflow-hidden rounded-lg bg-ink-700 sm:h-16 sm:w-24">
                {n.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={n.imageUrl} alt="" loading="lazy" className="size-full object-cover" />
                )}
              </div>
              <div className="min-w-0">
                <p className="line-clamp-2 text-sm font-semibold leading-snug group-hover:text-f1-soft">{n.title}</p>
                <p className="mt-1 flex items-center gap-1 text-[11px] text-dim">
                  {n.publisher}
                  {n.publishedAt && ` · ${formatRelative(n.publishedAt)}`}
                  <ExternalLink className="size-3" />
                </p>
              </div>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
