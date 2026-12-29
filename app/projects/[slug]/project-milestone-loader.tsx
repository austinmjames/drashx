import {currentUser} from "@/lib/supabase/server";
import {decodeDueMilestones,projectMilestone,projectAgeDays} from "@/lib/project-milestones";
import {decodeProjectSupportState} from "@/lib/project-support";
import {linkShareReviewPath} from "@/lib/link-share";
import {workReviewPath} from "@/lib/public-work-publication";
import {ProjectMilestoneReminder} from "./project-milestone-reminder";

export async function ProjectMilestoneLoader({projectId,slug,createdAt,isOwner,isAdmin,memberCount,progress,canPublish,isPublic,workEnabled,linkEnabled,hasSharedWork}:{
 projectId:number;slug:string;createdAt:string;isOwner:boolean;isAdmin:boolean;memberCount:number|null;
 progress:unknown;canPublish:boolean;isPublic:boolean;workEnabled:boolean;linkEnabled:boolean;hasSharedWork:boolean;
}){
 if(!isAdmin||!progress||typeof progress!=="object")return null;
 const p=progress as Record<string,unknown>,count=(v:unknown)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0?v:0;
 const commentaries=count(p.commentaries),articles=count(p.articleCount);
 const translated=Array.isArray(p.books)?p.books.reduce((n,b)=>n+count(b?.translated),0):0;
 const ageDays=projectAgeDays(createdAt);
 if(!Number.isFinite(ageDays)||ageDays<0||(commentaries<10&&(ageDays<7||commentaries+articles+translated<3)))return null;
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 const pref=await supabase.rpc("my_project_due_milestones",{p_project:projectId});
 const due=pref.error?null:decodeDueMilestones(pref.data);if(!due?.length)return null;
 const support=commentaries>=30&&isPublic&&due.includes("support")?await supabase.rpc("my_project_support",{p_project:projectId}):null;
 const supportState=support&&!support.error?decodeProjectSupportState(support.data):null;
 const input={isOwner,isAdmin,ageDays,commentaries,articles,translated,memberCount,canPublish,isPublic,supportMissing:supportState?.url===""&&supportState.published,canShare:false,due};
 let milestone=projectMilestone(input),shareHref:string|null=null;
 if(!milestone&&isOwner&&commentaries>=10&&due.includes("share")&&!hasSharedWork&&(linkEnabled||workEnabled&&isPublic)){
   // Only a real retained note authored by this owner. Existing review routes
   // recheck all permissions and require explicit publication/share confirmation.
   const source=await supabase.from("commentaries").select("id").eq("project_id",projectId).eq("author_id",user.id).order("id",{ascending:false}).limit(1).maybeSingle();
   if(!source.error&&Number.isSafeInteger(source.data?.id)&&source.data!.id>0){
     shareHref=workEnabled&&isPublic?workReviewPath(slug,"commentary",source.data!.id):linkShareReviewPath(slug,"commentary",source.data!.id);
     milestone=projectMilestone({...input,canShare:!!shareHref});
   }
 }
 return milestone?<ProjectMilestoneReminder key={projectId+":"+milestone.kind} projectId={projectId} slug={slug} milestone={milestone} shareHref={shareHref}/>:null;
}
