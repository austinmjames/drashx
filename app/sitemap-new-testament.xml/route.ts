import { sitemapResponse } from "@/lib/sitemap";

export function GET() {
  return sitemapResponse("/sitemap-new-testament.xml");
}
