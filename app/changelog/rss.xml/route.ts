import { publicReleases } from "@/data/public-releases";
import { releaseFeedType, renderReleaseFeed } from "@/lib/release-rss";
import { siteUrl } from "@/lib/site-url";

export function GET() {
  return new Response(renderReleaseFeed(publicReleases, siteUrl()), {
    headers: {
      "Content-Type": `${releaseFeedType}; charset=utf-8`,
      "Cache-Control": "public, max-age=300",
    },
  });
}
