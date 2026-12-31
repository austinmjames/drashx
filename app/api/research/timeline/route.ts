import { readerNamings } from "@/lib/reader-names";
import { timelineSearchLimit } from "@/lib/timeline-client";
import { timelineDetail, timelineMatches } from "@/lib/timeline-server";

/** One event's text and sources, or the ids of events with some words (AUS-323). Published research only; cache fixed event details, not free-text search queries. */
export function GET(request: Request) {
  const query = new URL(request.url).searchParams, event = query.get("event"), words = query.get("q");
  if (event !== null && event.length > 160) return Response.json({ error: "Event is too long" }, { status: 400 });
  if (words !== null && words.length > timelineSearchLimit) return Response.json({ error: "Search is too long" }, { status: 400 });
  const naming = readerNamings.find(name => name === query.get("names")) ?? "neutral";
  const found = event !== null ? timelineDetail(event, naming) : words !== null ? timelineMatches(words) : null;
  return found
    ? Response.json(found, { headers: { "Cache-Control": event !== null ? "public, max-age=3600, stale-while-revalidate=86400" : "private, no-store" } })
    : Response.json({ error: "Not found" }, { status: 404 });
}
