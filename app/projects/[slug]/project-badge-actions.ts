"use server";

import { revalidatePath } from "next/cache";
import { legacyBadgeForIcon } from "@/lib/project-icon-compat";
import { automaticProjectBadge, parseProjectBadge } from "@/lib/project-badge";
import { currentUser } from "@/lib/supabase/server";

export async function updateProjectBadge(slug: string, form: FormData): Promise<"saved" | "reset" | "invalid" | "error"> {
  const mode = form.get("mode");
  let badge = mode === "save" ? parseProjectBadge(Object.fromEntries(form)) : null;
  if (mode !== "reset" && mode !== "rich" && !badge) return "invalid";

  const { supabase, user } = await currentUser();
  if (!supabase || !user) return "error";
  const { data: project } = await supabase.from("projects").select("id,title").eq("slug", slug).eq("owner_id", user.id).maybeSingle();
  if (!project) return "error";
  if(mode==="rich"){
    const {data:enabled,error:gateError}=await supabase.rpc("project_icon_builder_available");
    if(gateError||enabled!==true)return "error";
    const input=form.get("icon_config");if(typeof input!=="string"||input.length>4096)return "invalid";
    const {data:previous,error}=await supabase.from("project_badges").select("shape,fill,symbol,ink,letter").eq("project_id",project.id).maybeSingle();
    if(error)return "error";
    try{badge=legacyBadgeForIcon(JSON.parse(input),previous?parseProjectBadge(previous)??automaticProjectBadge(project.title):automaticProjectBadge(project.title));}catch{return "invalid";}
    if(!badge)return "invalid";
  }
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
