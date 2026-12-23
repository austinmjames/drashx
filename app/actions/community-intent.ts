"use server";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {currentUser} from "@/lib/supabase/server";
import {loadAcceptanceGate} from "@/lib/legal-gate";
import {discussionUuid} from "@/lib/project-announcement-discussion";
import {parseCommunityIntent,communityIntentTarget} from "@/lib/community-intent";
import {followProject} from "./project-community";
import {setAnnouncementLike} from "./project-announcement-discussion";
const cookieName=process.env.NODE_ENV==="production"?"__Host-dx-community-intent":"dx-community-intent";
const cookieOptions={httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax" as const,path:"/"};
export async function beginCommunityIntent(form:FormData){
 const intent=parseCommunityIntent({nonce:crypto.randomUUID(),publicId:form.get("project"),action:form.get("intent"),post:form.get("post")||null,parent:form.get("parent")||null});
 if(!intent)redirect("/projects");
 const {supabase,user}=await currentUser();
 if(!supabase)redirect(communityIntentTarget(intent,true));
 // Only public valid projects/posts may initiate an authentication intent.
 const {data,error}=await supabase.rpc("read_project_community",{p_public_id:intent.publicId});
 if(error||!data||!Array.isArray(data.announcements)||intent.post&&!data.announcements.some((a:{id:unknown})=>a.id===intent.post))redirect(communityIntentTarget(intent,true));
 const store=await cookies();
 store.set(cookieName,JSON.stringify(intent),{...cookieOptions,maxAge:60*60*24});
 const next="/community-intent?"+new URLSearchParams({nonce:intent.nonce,project:intent.publicId});
 if(user)redirect(next);
 redirect("/register?next="+encodeURIComponent(next));
}
export async function resumeCommunityIntent(nonce:string,project:string){
 if(!discussionUuid(nonce)||!discussionUuid(project))redirect("/projects");
 const next="/community-intent?"+new URLSearchParams({nonce,project});
 const {supabase,user}=await currentUser();
 if(!supabase||!user)redirect("/login?next="+encodeURIComponent(next));
 const gate=await loadAcceptanceGate(supabase,user.id);
 if(gate.state!=="current")redirect("/legal/accept?next="+encodeURIComponent(next));
 const store=await cookies();let intent=null;
 try{intent=parseCommunityIntent(JSON.parse(store.get(cookieName)?.value??"null"));}catch{}
 if(!intent||intent.nonce!==nonce||intent.publicId!==project)redirect("/published-projects/"+project+"?interaction=expired");
 // Consume before mutating. Follow/like are idempotent true, never toggles.
 store.set(cookieName,"",{...cookieOptions,maxAge:0});
 let success=true;
 if(intent.action==="follow")success=await followProject(intent.publicId,true);
 if(intent.action==="like"&&intent.post)success=!!await setAnnouncementLike(intent.publicId,intent.post,true);
 redirect(communityIntentTarget(intent,!success));
}
