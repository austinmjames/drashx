import { publicMarketing } from "@/data/public-marketing";
import { renderMarketingFeed } from "@/lib/marketing-rss";
import { releaseFeedType } from "@/lib/release-rss";
import { siteUrl } from "@/lib/site-url";

export function GET() {
  return new Response(renderMarketingFeed(publicMarketing, siteUrl()), {
    headers: {
      "Content-Type": `${releaseFeedType}; charset=utf-8`,
      "Cache-Control": "public, max-age=300",
    },
  });
}
