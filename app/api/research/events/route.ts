import { parseRelatedCollection } from "@/lib/related-passage-collection";
import { eventsAround } from "@/lib/verse-research-server";

/** Published timeline events around one event. No account or project data. */
export function GET(request: Request) {
  const query = new URL(request.url).searchParams, side = query.get("side");
  const found = eventsAround(query.get("event") ?? "", side === "before" || side === "after" ? side : "both", parseRelatedCollection(query.get("collection")));
  return found
    ? Response.json(found, { headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" } })
    : Response.json({ error: "Not found" }, { status: 404 });
}
