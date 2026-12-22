import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/public-seo";
import { crawlableNoindexPages, privateCrawlRules } from "@/lib/indexing-routes";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: ["/", ...crawlableNoindexPages.map(path => `${path}$`)], disallow: [...privateCrawlRules] }, sitemap: absoluteUrl("/sitemap.xml") };
}
