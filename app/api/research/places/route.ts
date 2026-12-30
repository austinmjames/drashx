import { chapterPlaces } from "@/lib/verse-research-server";

/** The published places one chapter names, with their map points. No account or project data. */
export function GET(request: Request) {
  const query = new URL(request.url).searchParams, chapter = query.get("chapter") ?? "";
  const found = /^[1-9]\d{0,2}$/.test(chapter) ? chapterPlaces(query.get("book") ?? "", Number(chapter)) : null;
  return found
    ? Response.json(found, { headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" } })
    : Response.json({ error: "Not found" }, { status: 404 });
}
