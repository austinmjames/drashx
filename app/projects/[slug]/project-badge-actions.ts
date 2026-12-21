"use server";

import { revalidatePath } from "next/cache";
import { parseProjectBadge } from "@/lib/project-badge";
import { currentUser } from "@/lib/supabase/server";

export async function updateProjectBadge(slug: string, form: FormData): Promise<"saved" | "reset" | "invalid" | "error"> {
  const mode = form.get("mode");
  const badge = mode === "save" ? parseProjectBadge(Object.fromEntries(form)) : null;
  if (mode !== "reset" && !badge) return "invalid";

  const { supabase, user } = await currentUser();
  if (!supabase || !user) return "error";
  const { data: project } = await supabase.from("projects").select("id").eq("slug", slug).eq("owner_id", user.id).maybeSingle();
  if (!project) return "error";
  // Both operations are backed by owner-only row policies, independently of this UI check.
  if (badge) {
    const { data, error } = await supabase.from("project_badges")
      .upsert({ project_id: project.id, ...badge }, { onConflict: "project_id" }).select("project_id").single();
    if (error || !data) return "error";
  } else {
    const { error } = await supabase.from("project_badges").delete().eq("project_id", project.id);
    if (error) return "error";
  }
  revalidatePath(`/projects/${encodeURIComponent(slug)}`);
  revalidatePath("/projects");
  return badge ? "saved" : "reset";
}
