"use server";

import { revalidatePath } from "next/cache";
import { parseProjectBadge } from "@/lib/project-badge";
import { currentUser } from "@/lib/supabase/server";

/** Save the owner's icon, or go back to the automatic one with null. */
export async function updateProjectBadge(slug: string, input: unknown): Promise<"saved" | "reset" | "invalid" | "error"> {
  const badge = input && typeof input === "object" ? parseProjectBadge(input as Record<string, unknown>) : null;
  if (input !== null && !badge) return "invalid";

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
    const { data, error } = await supabase.from("project_badges").delete().eq("project_id", project.id).select("project_id");
    if (error) return "error";
    if(!data?.length){
      // Explicit reset when already automatic: reconcile only the icon if an
      // older public snapshot still carries a custom badge.
      const {data:sync,error:syncError}=await supabase.rpc("sync_my_saved_project_identity",{p_project:project.id,p_field:"badge",p_expected:null});
      if(syncError&&syncError.code!=="PGRST202"&&syncError.code!=="42883"||!syncError&&sync!==true)return "error";
    }
  }
  revalidatePath(`/projects/${encodeURIComponent(slug)}`);
  revalidatePath("/projects");
  revalidatePath("/published-projects/[publicId]","page");
  revalidatePath("/", "layout");
  return badge ? "saved" : "reset";
}
