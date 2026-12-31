import { readerNamings } from "@/lib/reader-names";
import { timelineSearchLimit } from "@/lib/timeline-client";
import { timelineDetail, timelineMatches } from "@/lib/timeline-server";

/** One event's text and sources, or the ids of events with some words (AUS-323). Published research only: no account or project data, so any cache may keep it. */
export function GET(request: Request) {
  const query = new URL(request.url).searchParams, event = query.get("event"), words = query.get("q");
  if (words !== null && words.length > timelineSearchLimit) return Response.json({ error: "Search is too long" }, { status: 400 });
  const naming = readerNamings.find(name => name === query.get("names")) ?? "neutral";
  const found = event !== null ? timelineDetail(event, naming) : words !== null ? timelineMatches(words) : null;
  return found
    ? Response.json(found, { headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" } })
    : Response.json({ error: "Not found" }, { status: 404 });
}
