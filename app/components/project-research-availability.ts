"use server";

import { currentUser } from "@/lib/supabase/server";
import { currentReaderProjects } from "@/lib/reader-projects";

/** Resolve capability for the current workspace selection, not the previous reader position.
 * The slug comes from the browser; recheck membership and capability on every request. */
export async function activeProjectResearchAvailability(slug: string): Promise<{ slug: string; maps: boolean; timelines: boolean } | null> {
  if (typeof slug !== "string" || !/^[a-z0-9-]{1,64}$/.test(slug)) return null;
  if (process.env.DRASHX_PROJECT_MAPS_ENABLED !== "1" && process.env.DRASHX_PROJECT_TIMELINES_ENABLED !== "1") return null;
  const [{ supabase, user }, projects] = await Promise.all([currentUser(), currentReaderProjects()]);
  if (!supabase || !user || !projects.some(project => project.slug === slug)) return null;
  const { data, error } = await supabase.from("projects").select("id").eq("slug", slug).maybeSingle();
  if (error || !data) return null;
  const [maps, timelines] = await Promise.all([
    process.env.DRASHX_PROJECT_MAPS_ENABLED === "1" ? supabase.rpc("project_maps_available", { p_project: data.id }) : Promise.resolve({ data: false, error: null }),
    process.env.DRASHX_PROJECT_TIMELINES_ENABLED === "1" ? supabase.rpc("project_timelines_available") : Promise.resolve({ data: false, error: null }),
  ]);
  return { slug, maps: !maps.error && maps.data === true, timelines: !timelines.error && timelines.data === true };
}
