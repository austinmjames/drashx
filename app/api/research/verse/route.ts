import { parseRelatedCollection } from "@/lib/related-passage-collection";
import { verseResearch } from "@/lib/verse-research-server";

/** Published people, places, events and related passages for one verse. No account or project data. */
export function GET(request: Request) {
  const query = new URL(request.url).searchParams, number = (name: string) => /^[1-9]\d{0,2}$/.test(query.get(name) ?? "") ? Number(query.get(name)) : 0;
  const found = verseResearch(query.get("book") ?? "", number("chapter"), number("verse"), parseRelatedCollection(query.get("collection")));
  return found
    ? Response.json(found, { headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" } })
    : Response.json({ error: "Not found" }, { status: 404 });
}
