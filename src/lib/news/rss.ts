import "server-only";
import { XMLParser } from "fast-xml-parser";
import { cachedFetch, TTL } from "@/lib/data/fetcher";
import { mergeMeta, settle, type DataMeta, type Fetched } from "@/lib/data/types";

/**
 * Sports news from publishers' public RSS feeds. Headlines link back to the
 * original article; nothing is rewritten or generated.
 */

export interface NewsFeed {
  id: string;
  publisher: string;
  url: string;
}

export interface NewsItem {
  id: string;
  title: string;
  summary: string | null;
  url: string;
  publishedAt: string | null;
  imageUrl: string | null;
  publisher: string;
}

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", cdataPropName: false });

const text = (v: unknown): string | null => {
  if (v === undefined || v === null) return null;
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  if (typeof v === "object" && "#text" in (v as Record<string, unknown>)) return String((v as Record<string, unknown>)["#text"]);
  return null;
};

const stripHtml = (s: string | null) => (s ? s.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim() || null : null);

function parseFeed(xml: string, feed: NewsFeed): NewsItem[] {
  const doc = parser.parse(xml);
  const raw = doc?.rss?.channel?.item ?? [];
  const items = Array.isArray(raw) ? raw : [raw];
  return items
    .map((it: Record<string, unknown>): NewsItem | null => {
      const title = stripHtml(text(it.title));
      const url = text(it.link);
      if (!title || !url) return null;
      const thumb = it["media:thumbnail"] as Record<string, string> | undefined;
      const enclosure = it.enclosure as Record<string, string> | undefined;
      const date = text(it.pubDate);
      return {
        id: text(it.guid) ?? url,
        title,
        summary: stripHtml(text(it.description)),
        url,
        publishedAt: date && !Number.isNaN(Date.parse(date)) ? new Date(date).toISOString() : null,
        imageUrl: thumb?.["@_url"] ?? (enclosure?.["@_type"]?.startsWith("image") ? enclosure["@_url"] : null) ?? null,
        publisher: feed.publisher,
      };
    })
    .filter((x: NewsItem | null): x is NewsItem => x !== null);
}

export async function getNews(feeds: NewsFeed[], limit = 8): Promise<Fetched<NewsItem[]>> {
  const results = await Promise.all(
    feeds.map((f) => settle(cachedFetch<string>(`feed/${f.id}`, f.url, { source: "rss", ttl: TTL.short, as: "text" }))),
  );
  const items: NewsItem[] = [];
  const metas: DataMeta[] = [];
  results.forEach((r, i) => {
    if (!r.ok) return;
    metas.push(r.value.meta);
    try {
      items.push(...parseFeed(r.value.data, feeds[i]));
    } catch {
      /* a malformed feed is skipped; others still render */
    }
  });
  if (metas.length === 0) throw new Error("No news feeds could be reached.");

  const seen = new Set<string>();
  const deduped = items
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""))
    .filter((it) => {
      const key = it.title.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  return { data: deduped.slice(0, limit), meta: mergeMeta(...metas) };
}
