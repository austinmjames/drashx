"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { workspaceProjectCookieName } from "@/lib/project-passage";
import { projectResumeCookie } from "@/lib/project-resume";
import { currentUser } from "@/lib/supabase/server";
import type { LeaveResult } from "./leave-project";

/** The database refused the request, so nothing was saved. A lost connection or a restart says nothing either way. */
const refused = (code?: string) => !!code && /^(PGRST\d+|(?!08|57P)[0-9A-Z]{5})$/.test(code);

/** The database checks the membership again, refuses an owner, and has no option to remove work.
 * It takes the id, because someone who has already left can no longer look the project up by its address. */
export async function leaveProject(project: { id: number; slug: string }): Promise<LeaveResult> {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect("/login?next=/projects");
  const { error } = await supabase.rpc("leave_project", { p_project_id: project.id });
  if (error) {
    const member = await supabase.from("project_members").select("role").eq("project_id", project.id).eq("user_id", user.id).maybeSingle();
    if (member.error) return { state: "unknown" };
    if (member.data) return { state: refused(error.code) ? member.data.role === "owner" || error.message.startsWith("owners must") ? "owner" : "member" : "unknown" };
  }
  const jar = await cookies(), resume = projectResumeCookie(user.id);
  for (const name of [resume, workspaceProjectCookieName(resume)]) if (jar.get(name)?.value.split("~")[0] === project.slug) jar.delete(name);
  // The project is also in the navigation of every page.
  revalidatePath("/", "layout");
  return { state: error ? "gone" : "left" };
}
