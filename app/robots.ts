import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/public-seo";
import { crawlableNoindexPages, nonIndexableRoutes } from "@/lib/indexing-routes";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: ["/", ...crawlableNoindexPages.map(path => `${path}$`)], disallow: [...nonIndexableRoutes] }, sitemap: absoluteUrl("/sitemap.xml") };
}
