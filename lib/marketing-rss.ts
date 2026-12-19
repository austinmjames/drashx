import { releaseFeedType } from "./release-rss";

export const marketingFeedPath = "/feed.xml";

// Only explicitly reviewed, public routes belong in this map. Do not infer
// public visibility from submitted URLs, manuscript IDs or project membership.
const publicDestinations = { home: "/" } as const;

export type MarketingItem = {
  id: string;
  publishedAt: string;
  title: string;
  description: string;
  category: "Product";
  destination: keyof typeof publicDestinations;
};

const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };
function xml(value: string): string {
  return value
    .replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "")
    .replace(/[&<>"']/g, (character) => entities[character]);
}

export function renderMarketingFeed(entries: readonly MarketingItem[], origin: string): string {
  const site = new URL("/", origin);
  const feed = new URL(marketingFeedPath, site);
  const supported = Object.hasOwn.bind(Object, publicDestinations);
  const seen = new Set<string>();
  const dated = entries.flatMap((entry) => {
    const time = Date.parse(entry.publishedAt);
    if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(entry.id) || !Number.isFinite(time) ||
        !entry.title.trim() || !entry.description.trim() || !supported(entry.destination)) return [];
    return [{ entry, time }];
  }).sort((a, b) => b.time - a.time || a.entry.id.localeCompare(b.entry.id));
  const items = dated.flatMap(({ entry, time }) => {
    if (seen.has(entry.id)) return [];
    seen.add(entry.id);
    const link = new URL(publicDestinations[entry.destination], site);
    return [`    <item>
      <title>${xml(entry.title)}</title>
      <link>${xml(link.href)}</link>
      <guid isPermaLink="false">urn:drashx:marketing:${xml(entry.id)}</guid>
      <pubDate>${new Date(time).toUTCString()}</pubDate>
      <category>${xml(entry.category)}</category>
      <description>${xml(xml(entry.description))}</description>
    </item>`];
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>DrashX Marketing</title>
    <link>${xml(site.href)}</link>
    <description>Product updates from DrashX, a workspace for biblical authors and translators.</description>
    <language>en</language>
    <atom:link href="${xml(feed.href)}" rel="self" type="${releaseFeedType}" />
${items.join("\n")}
  </channel>
</rss>
`;
}
