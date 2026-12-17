export const releaseFeedPath = "/changelog/rss.xml";
export const releaseFeedType = "application/rss+xml";

type ReleaseEntry = {
  version: string;
  date: string;
  publishedAt?: string;
  title: string;
  summary: string;
  highlights: readonly string[];
};

const channel = {
  title: "DrashX Changelog",
  description: "Release notes for the Scripture reader, writing projects, and commentary.",
};

function escapeXml(value: string): string {
  const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };
  return value
    .replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "")
    .replace(/[&<>"']/g, (character) => entities[character]);
}

export function renderReleaseFeed(releases: readonly ReleaseEntry[], origin: string): string {
  const changelog = new URL("/changelog", origin);
  const feed = new URL(releaseFeedPath, origin);
  const items = [...releases].sort((a, b) => b.date.localeCompare(a.date)).map((release) => {
    const link = new URL(changelog);
    link.hash = release.version;
    // RSS descriptions may be rendered as HTML. Keep reviewed copy as literal text.
    const description = [release.summary, ...release.highlights].map(escapeXml).join(" ");
    return `    <item>
      <title>${escapeXml(release.title)}</title>
      <link>${escapeXml(link.href)}</link>
      <guid isPermaLink="true">${escapeXml(link.href)}</guid>
      <pubDate>${new Date(release.publishedAt ?? `${release.date}T00:00:00Z`).toUTCString()}</pubDate>
      <description>${escapeXml(description)}</description>
    </item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${channel.title}</title>
    <link>${escapeXml(changelog.href)}</link>
    <description>${channel.description}</description>
    <language>en</language>
    <atom:link href="${escapeXml(feed.href)}" rel="self" type="${releaseFeedType}" />
${items.join("\n")}
  </channel>
</rss>
`;
}
