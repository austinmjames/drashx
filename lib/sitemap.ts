import { guidePath, guides } from "@/lib/guides";
import { indexableResearchPaths } from "@/lib/indexable-research";
import { LEGAL_DOCUMENTS } from "@/lib/legal";
import { absoluteUrl, publicSitemapPaths } from "@/lib/public-seo";
import { publicBooks } from "@/lib/scripture";

const namespace = "http://www.sitemaps.org/schemas/sitemap/0.9";
const urlLimit = 1_000;
type Entry = { path: string; lastmod: string };

export const sitemapFiles = [
  "/sitemap-pages.xml", "/sitemap-tanakh.xml", "/sitemap-new-testament.xml", "/sitemap-book-of-mormon.xml", "/sitemap-quran.xml", "/sitemap-additional-texts.xml", "/sitemap-research.xml",
] as const;
type SitemapFile = (typeof sitemapFiles)[number];

// Only significant page, catalog, or library changes should move these dates.
// Legal dates come from each document version, not from the time of a request.
const pageDates = {
  "/": "2026-12-27",
  "/features": "2026-12-27",
  "/pricing": "2026-12-15",
  "/for/authors": "2026-12-30",
  "/for/translators": "2026-12-30",
  "/for/readers": "2026-12-30",
  "/guides": "2026-12-30",
  "/changelog": "2026-12-15",
  "/help/user-guide": "2026-12-15",
  "/help/keyboard-shortcuts": "2026-12-15",
  "/read/sections": "2026-12-15",
} as const;
const browseLastmod = "2026-12-15";
const chapterLastmod = "2026-12-15";
const researchLastmod = "2026-12-30";

export function sitemapEntries(file: SitemapFile): Entry[] {
  if (file === "/sitemap-pages.xml") {
    const staticPages = Object.entries(pageDates).map(([path, lastmod]) => ({ path, lastmod }));
    const legal = LEGAL_DOCUMENTS.map(doc => ({ path: `/legal/${doc.slug}`, lastmod: doc.publishedAt }));
    const browse = publicSitemapPaths().filter(path => path === "/browse" || path.startsWith("/browse/"))
      .map(path => ({ path, lastmod: browseLastmod }));
    const writing = guides.map(guide => ({ path: guidePath(guide.slug), lastmod: guide.published }));
    return [...staticPages, ...writing, ...legal, ...browse];
  }
  if (file === "/sitemap-research.xml") return indexableResearchPaths.map(path => ({ path, lastmod: researchLastmod }));
  if (file === "/sitemap-additional-texts.xml") {
    const core=new Set(["tanakh","nt","quran","book-of-mormon"]);
    return publicBooks().filter(book=>!core.has(book.work)).flatMap(book=>book.chapters.map(chapter=>({path:`/read/${book.slug}/${chapter}`,lastmod:"2026-12-28"})));
  }
  const work = file === "/sitemap-tanakh.xml" ? "tanakh" : file === "/sitemap-new-testament.xml" ? "nt" : file === "/sitemap-quran.xml" ? "quran" : "book-of-mormon";
  return publicBooks().filter(book => book.work === work).flatMap(book => book.chapters.map(chapter => ({
    path: `/read/${book.slug}/${chapter}`,
    lastmod: chapterLastmod,
  })));
}

function xml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function xmlResponse(body: string) {
  return new Response('<?xml version="1.0" encoding="UTF-8"?>\n' + body, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}

export function sitemapIndexResponse(extraFiles:string[]=[]) {
  return xmlResponse(`<sitemapindex xmlns="${namespace}">\n${[...sitemapFiles,...extraFiles].map(file =>
    `  <sitemap><loc>${xml(absoluteUrl(file))}</loc></sitemap>`).join("\n")}\n</sitemapindex>\n`);
}

export function entrySitemapResponse(entries:Entry[],file:string) {
  if (entries.length > urlLimit) {
    throw new Error(`Split ${file} before adding more public URLs (limit ${urlLimit}).`);
  }
  return xmlResponse(`<urlset xmlns="${namespace}">\n${entries.map(({ path, lastmod }) =>
    `  <url><loc>${xml(absoluteUrl(path))}</loc><lastmod>${xml(lastmod)}</lastmod></url>`).join("\n")}\n</urlset>\n`);
}

export function sitemapResponse(file:SitemapFile){return entrySitemapResponse(sitemapEntries(file),file);}
