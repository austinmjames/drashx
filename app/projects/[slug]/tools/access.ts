import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { currentUser } from "@/lib/supabase/server";
import { loadProjectMembership } from "@/lib/project-membership";
import { projectAccessFor } from "@/lib/project-access";
import { projectToolsAvailable } from "@/lib/project-tools-server";

export const requireProjectTools = cache(async (slug: string) => {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect(`/login?next=${encodeURIComponent(`/projects/${slug}/tools`)}`);
  const { data: project } = await supabase.from("projects").select("id,title").eq("slug", slug).maybeSingle();
  if (!project) notFound();
  const { membership } = await loadProjectMembership(supabase, project.id, user.id);
  if (!membership || !await projectToolsAvailable(supabase, project.id)) notFound();
  return { supabase, project: project as { id: number; title: string }, canEdit: projectAccessFor(membership).canEditProject };
});
