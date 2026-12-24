import "server-only";
import { nestedRepliesAvailable,replyBranchStatus } from "./reply-thread-feature";
import {parseSectionTarget,sectionProjectHref} from "./project-section-translation";
import { cache } from "react";
import { currentUser } from "@/lib/supabase/server";
import { parseVerseNumbering } from "./verse-numbering";
import { projectAccessFor } from "@/lib/project-access";
import { loadOwnProjectMemberships } from "@/lib/project-membership";
import { parseProjectBadge, type ProjectBadgeStyle } from "./project-badge";
import type { ReaderProject } from "@/lib/project-passage";

/** Only the signed-in reader's visible project names and routes. Never seeds or accepts invites. */
export const currentReaderProjectDirectory = cache(async (): Promise<{ projects: ReaderProject[]; badgesReady: boolean; richIconsReady?: boolean }> => {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return { projects: [], badgesReady: false };
  const membership = await loadOwnProjectMemberships(supabase, user.id);
  if (!membership?.length) return { projects: [], badgesReady: false };
  const roles = new Map(membership.map(row => {
    const access = projectAccessFor(row);
    const canWrite = access.canEditProject || access.allows("add_commentary") || access.allows("edit_commentary") || access.allows("edit_translation");
    return [row.project_id, access.isOwner ? "owner" : canWrite ? "editor" : "viewer"];
  }));
  const canTranslate=new Map(membership.map(row=>[row.project_id,projectAccessFor(row).allows("edit_translation")]));
  const { data: projects } = await supabase.from("projects").select("id,slug,title")
    .in("id", membership.map(({ project_id }) => project_id)).order("title").order("slug");
  const ids = projects?.map(p => p.id) ?? [];
  const reviewCounts=async()=>{
    if(await nestedRepliesAvailable(supabase)){const branch=await replyBranchStatus(supabase);if(branch==="unavailable")return {data:null,error:{code:"BRANCH_STATUS_UNAVAILABLE"}};const result=await supabase.rpc(branch==="enabled"?"review_branch_project_attention":"review_activity_project_attention");if(branch==="enabled")return result;if(!result.error||!["PGRST202","42883"].includes(result.error.code))return result;}
    return supabase.rpc("personal_review_project_attention");
  };
  const readBadges=async()=>{
    const rich=await supabase.from("project_badges").select("project_id,shape,fill,symbol,ink,letter,icon_config").in("project_id",ids);
    if(!rich.error)return {data:rich.data,error:rich.error};
    if(rich.error.code!=="42703"&&rich.error.code!=="PGRST204")return rich;
    return await supabase.from("project_badges").select("project_id,shape,fill,symbol,ink,letter").in("project_id",ids);
  };
  const [{ data }, badges, attention, starts, iconCapability] = ids.length ? await Promise.all([
    supabase.from("project_verse_numbering").select("project_id,numbering").in("project_id", ids),
    readBadges(),
    reviewCounts(),
    supabase.rpc("my_project_section_starts"),
    supabase.rpc("project_icon_builder_available"),
  ]) : [{ data: [] }, { data: [], error: null }, { data: [], error: null }, {data:[],error:null},{data:false,error:null}];
  const sectionStarts=new Map<number,{work:string;segments:string[]}>();
  if(!starts.error&&Array.isArray(starts.data))for(const row of starts.data){
    const id=Number(row.project_id),target=Array.isArray(row.segments)?parseSectionTarget(row.work_slug,row.segments.join("/")):null;
    if(ids.includes(id)&&target)sectionStarts.set(id,target);
  }
  const counts = new Map<number,number>();
  if (!attention.error && Array.isArray(attention.data)) for (const row of attention.data) {
    const id=Number(row.project_id),n=Number(row.attention);
    if(ids.includes(id)&&Number.isSafeInteger(n)&&n>=0)counts.set(id,n);
  }
  const numbering = new Map((data ?? []).map(row => [row.project_id, parseVerseNumbering(row.numbering)]));
  const appearance = new Map<number, ProjectBadgeStyle>();
  for (const row of badges.data ?? []) {
    const badge = parseProjectBadge(row);
    if (badge) appearance.set(row.project_id, badge);
  }
  return {
    projects: (projects ?? []).map(({ id, slug, title }) => ({
      slug: String(slug), numbering: numbering.get(id) ?? "hebrew", title: String(title),
      role: String(roles.get(id) ?? "viewer"), badge: appearance.get(id),canTranslate:canTranslate.get(id)===true,
      sectionStartHref:sectionStarts.has(id)?sectionProjectHref(String(slug),sectionStarts.get(id)!.work,sectionStarts.get(id)!.segments):undefined,
      reviewAttention: attention.error ? undefined : counts.get(id) ?? 0,
    })),
    badgesReady: ids.length > 0 && !badges.error,
    richIconsReady: !iconCapability.error&&iconCapability.data===true,
  };
});

export async function currentReaderProjects() {
  return (await currentReaderProjectDirectory()).projects;
}
