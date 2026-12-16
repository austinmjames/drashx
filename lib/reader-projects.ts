import "server-only";
import { cache } from "react";
import { currentUser } from "@/lib/supabase/server";
import { parseVerseNumbering } from "./verse-numbering";
import { projectAccessFor } from "@/lib/project-access";
import { loadOwnProjectMemberships } from "@/lib/project-membership";
import type { ReaderProject } from "@/lib/project-passage";

/** Only the signed-in reader's visible project names and routes. Never seeds or accepts invites. */
export const currentReaderProjects = cache(async (): Promise<ReaderProject[]> => {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return [];
  const membership = await loadOwnProjectMemberships(supabase, user.id);
  if (!membership?.length) return [];
  const roles = new Map(membership.map(row => {
    const access = projectAccessFor(row);
    const canWrite = access.canEditProject || access.allows("add_commentary") || access.allows("edit_commentary") || access.allows("edit_translation");
    return [row.project_id, access.isOwner ? "owner" : canWrite ? "editor" : "viewer"];
  }));
  const { data: projects } = await supabase.from("projects").select("id,slug,title")
    .in("id", membership.map(({ project_id }) => project_id)).order("title").order("slug");
  const { data } = projects?.length
    ? await supabase.from("project_verse_numbering").select("project_id,numbering").in("project_id",projects.map(p=>p.id))
    : {data:[]};
  const numbering = new Map((data ?? []).map(row=>[row.project_id,parseVerseNumbering(row.numbering)]));
  return (projects ?? []).map(({ id, slug, title }) => ({ slug: String(slug), numbering: numbering.get(id) ?? "hebrew", title: String(title), role: String(roles.get(id) ?? "viewer") }));
});
