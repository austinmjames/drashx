import { bundledEditions } from "@/lib/bundled-translation-editions";
import { findCatalogBook } from "@/lib/scripture";

/** One chapter of a bundled public-domain edition, fetched only when a reader picks it. */
export async function GET(_request: Request, { params }: { params: Promise<{ book: string; chapter: string; edition: string }> }) {
  const { book: name, chapter, edition } = await params, book = findCatalogBook(name), number = Number(chapter);
  const found = book?.chapters.includes(number) ? bundledEditions(book).find(item => item.edition.slug === edition) : undefined;
  if (!book || !found) return Response.json({ error: "Not found" }, { status: 404 });
  const start = `${book.osis}.${number}.`;
  return Response.json(Object.fromEntries([...found.bodies].filter(([osis]) => osis.startsWith(start))), { headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" } });
}
