import {mapCatalog} from "@/lib/research-map-catalog";

/** Every public map place, for the Maps page once it is open. No account or project data. */
export function GET() {
  return Response.json(mapCatalog(), { headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" } });
}
