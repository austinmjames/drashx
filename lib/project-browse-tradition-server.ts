import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseBrowseTradition } from "./project-browse-tradition";
import type { TraditionId } from "./tradition-browse";

/** Only authenticated project members can read these rows; the DB is authoritative. */
export async function projectBrowseTraditions(db: SupabaseClient, allowedSlugs: readonly string[]) {
  const result: Record<string,TraditionId> = Object.create(null);
  if (!allowedSlugs.length) return {};
  const { data, error } = await db.from("project_browse_traditions").select("tradition,projects!inner(slug)").in("projects.slug",allowedSlugs);
  if (error || !Array.isArray(data)) return {};
  for (const row of data) {
    const project = Array.isArray(row.projects) ? row.projects[0] : row.projects;
    const slug = project?.slug;
    const tradition = parseBrowseTradition(row.tradition);
    if (typeof slug === "string" && allowedSlugs.includes(slug) && tradition) result[slug] = tradition;
  }
  return { ...result };
}
export async function readProjectBrowseTradition(db: SupabaseClient, id: number) {
  const { data, error } = await db.from("project_browse_traditions").select("tradition").eq("project_id",id).maybeSingle();
  return { available: !error, value: error ? null : parseBrowseTradition(data?.tradition) };
}
