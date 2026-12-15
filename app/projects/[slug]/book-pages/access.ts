import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";

export async function bookPageAccess(slug: string) {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect(`/login?next=${encodeURIComponent(`/projects/${slug}/book-pages`)}`);
  const { data: project } = await supabase.from("projects").select("id,title").eq("slug", slug).maybeSingle();
  if (!project) notFound();
  const { data: member } = await supabase.from("project_members").select("role")
    .eq("project_id", project.id).eq("user_id", user.id).maybeSingle();
  if (!member) notFound();
  return { supabase, user, project, canEdit: member.role === "editor" || member.role === "owner" };
}
