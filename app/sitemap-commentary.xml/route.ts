import { loadPublishedCommentarySitemap } from "@/lib/load-published-commentary";
import { absoluteUrl } from "@/lib/public-seo";

const namespace = "http://www.sitemaps.org/schemas/sitemap/0.9";

function xml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

export async function GET() {
  const entries = await loadPublishedCommentarySitemap();
  if (entries.length > 1000) {
    return new Response("Split the commentary sitemap before adding more public URLs.", { status: 500 });
  }
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="${namespace}">\n${entries.map(({ path, lastmod }) =>
    `  <url><loc>${xml(absoluteUrl(path))}</loc><lastmod>${xml(lastmod)}</lastmod></url>`).join("\n")}\n</urlset>\n`;
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
