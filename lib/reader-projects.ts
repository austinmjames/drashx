import "server-only";
import { cache } from "react";
import { currentUser } from "@/lib/supabase/server";
import { parseVerseNumbering } from "./verse-numbering";
import { projectAccessFor } from "@/lib/project-access";
import { loadOwnProjectMemberships } from "@/lib/project-membership";
import { parseProjectBadge, type ProjectBadgeStyle } from "./project-badge";
import type { ReaderProject } from "@/lib/project-passage";

/** Only the signed-in reader's visible project names and routes. Never seeds or accepts invites. */
export const currentReaderProjectDirectory = cache(async (): Promise<{ projects: ReaderProject[]; badgesReady: boolean }> => {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return { projects: [], badgesReady: false };
  const membership = await loadOwnProjectMemberships(supabase, user.id);
  if (!membership?.length) return { projects: [], badgesReady: false };
  const roles = new Map(membership.map(row => {
    const access = projectAccessFor(row);
    const canWrite = access.canEditProject || access.allows("add_commentary") || access.allows("edit_commentary") || access.allows("edit_translation");
    return [row.project_id, access.isOwner ? "owner" : canWrite ? "editor" : "viewer"];
  }));
  const { data: projects } = await supabase.from("projects").select("id,slug,title")
    .in("id", membership.map(({ project_id }) => project_id)).order("title").order("slug");
  const ids = projects?.map(p => p.id) ?? [];
  const [{ data }, badges] = ids.length ? await Promise.all([
    supabase.from("project_verse_numbering").select("project_id,numbering").in("project_id", ids),
    supabase.from("project_badges").select("project_id,shape,fill,symbol,ink,letter").in("project_id", ids),
  ]) : [{ data: [] }, { data: [], error: null }];
  const numbering = new Map((data ?? []).map(row => [row.project_id, parseVerseNumbering(row.numbering)]));
  const appearance = new Map<number, ProjectBadgeStyle>();
  for (const row of badges.data ?? []) {
    const badge = parseProjectBadge(row);
    if (badge) appearance.set(row.project_id, badge);
  }
  return {
    projects: (projects ?? []).map(({ id, slug, title }) => ({
      slug: String(slug), numbering: numbering.get(id) ?? "hebrew", title: String(title),
      role: String(roles.get(id) ?? "viewer"), badge: appearance.get(id),
    })),
    badgesReady: ids.length > 0 && !badges.error,
  };
});

export async function currentReaderProjects() {
  return (await currentReaderProjectDirectory()).projects;
}
