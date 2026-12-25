import { chapterLinks } from "@/lib/related-passages-server";
import { findCatalogBook, publicReferenceVerse } from "@/lib/scripture";

/** Verses of one public chapter that have a listed match in another book. No account or project data. */
export function GET(request: Request) {
  const query = new URL(request.url).searchParams, chapter = Number(query.get("chapter"));
  const from = findCatalogBook(query.get("from") ?? ""), to = findCatalogBook(query.get("to") ?? "");
  if (!from || !to || !from.chapters.includes(chapter)) return Response.json({ error: "Not found" }, { status: 404 });
  const verses: number[] = [];
  for (let number = 1; number <= 200; number++) if (publicReferenceVerse(from, chapter, number)) verses.push(number);
  return Response.json(from.osis === to.osis ? {} : chapterLinks({ osis: from.osis, chapter, verses }, to.osis), { headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" } });
}
