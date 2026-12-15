import "server-only";
import { cache } from "react";
import { currentUser } from "@/lib/supabase/server";
import type { ReaderProject } from "@/lib/project-passage";

/** Only the signed-in reader's visible project names and routes. Never seeds or accepts invites. */
export const currentReaderProjects = cache(async (): Promise<ReaderProject[]> => {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return [];
  const { data: membership } = await supabase.from("project_members").select("project_id,role").eq("user_id", user.id);
  if (!membership?.length) return [];
  const roles = new Map(membership.map(({ project_id, role }) => [project_id, role]));
  const { data: projects } = await supabase.from("projects").select("id,slug,title")
    .in("id", membership.map(({ project_id }) => project_id)).order("title").order("slug");
  return (projects ?? []).map(({ id, slug, title }) => ({ slug: String(slug), title: String(title), role: String(roles.get(id) ?? "viewer") }));
});
