import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/public-seo";
import { nonIndexableRoutes } from "@/lib/indexing-routes";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: [...nonIndexableRoutes] }, sitemap: absoluteUrl("/sitemap.xml") };
}
