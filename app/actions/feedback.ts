"use server";
import {revalidatePath} from "next/cache";
import {currentUser} from "@/lib/supabase/server";
import {feedbackEnabled} from "@/lib/feedback-server";
import {feedbackStatuses,validateFeedbackSave} from "@/lib/voluntary-feedback";

/** `changed`: another tab or a reviewer was first. Nothing here is written to a log or to analytics. */
export type FeedbackResult="ok"|"changed"|"failed";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const revision=(value:unknown)=>typeof value==="number"&&Number.isSafeInteger(value)&&value>=0;
const outcome=(error:{code?:string}|null):FeedbackResult=>!error?"ok":error.code==="40001"?"changed":"failed";

export async function saveFeedback(value:unknown):Promise<FeedbackResult>{
 const input=validateFeedbackSave(value);
 if(!input||!feedbackEnabled())return "failed";
 const {supabase,user}=await currentUser();
 if(!supabase||!user)return "failed";
 const {error}=await supabase.rpc("save_my_feedback",input);
 return outcome(error);
}
/** Stops sharing it, or erases it. */
export async function removeFeedback(at:number,request:string,erase:boolean):Promise<FeedbackResult>{
 // Privacy withdrawal and deletion must work even when the entire feature is paused.
 if(!revision(at)||typeof request!=="string"||!uuid.test(request)||typeof erase!=="boolean")return "failed";
 const {supabase,user}=await currentUser();
 if(!supabase||!user)return "failed";
 const {error}=await supabase.rpc("remove_my_feedback",{p_revision:at,p_request:request,p_delete:erase});
 return outcome(error);
}
/** The database refuses anyone who is not a site administrator. */
export async function moderateFeedback(id:number,at:number,status:string,reason:string|null,featured:boolean):Promise<FeedbackResult|"limit">{
 if(!revision(id)||!revision(at)||!(feedbackStatuses as readonly string[]).includes(status)||reason!==null&&typeof reason!=="string"||typeof featured!=="boolean")return "failed";
 const {supabase,user}=await currentUser();
 if(!supabase||!user)return "failed";
 const {error}=await supabase.rpc("admin_moderate_feedback",{p_id:id,p_revision:at,p_status:status,p_reason:reason,p_featured:featured});
 if(error)return featured&&error.code==="22023"?"limit":outcome(error);
 revalidatePath("/admin");
 return "ok";
}
