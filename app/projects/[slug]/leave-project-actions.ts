"use server";

import { revalidatePath } from "next/cache";
import { publicationContext } from "./publication/context";

/** The database checks the membership again, refuses an owner, and has no option to remove work. */
export async function leaveProject(slug: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, user, project } = await publicationContext(slug);
  if (project.owner_id === user.id) return { ok: false, error: "An owner can’t leave their own project." };
  const { error } = await supabase.rpc("leave_project", { p_project_id: project.id });
  if (error) return { ok: false, error: "You’re still in this project. Try again." };
  revalidatePath("/projects");
  revalidatePath(`/projects/${project.slug}`);
  return { ok: true };
}
