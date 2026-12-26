import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

// Both controls must be enabled. An environment setting alone cannot turn
// on an unreviewed/missing database capability. Default and failure are off.
export function nestedRepliesEnabled() {
  return process.env.DRASHX_NESTED_REPLIES_ENABLED === "1";
}
export const nestedRepliesAvailable=cache(async(supabase:SupabaseClient)=>{
  if(!nestedRepliesEnabled())return false;
  const {data,error}=await supabase.rpc("reply_thread_capability");
  return !error&&data===true;
});

// Separate schema capability: a deployment with only the thread migration
// must continue using plain article notes.
export const articleMentionsAvailable=cache(async(supabase:SupabaseClient)=>{
  if(!await nestedRepliesAvailable(supabase))return false;
  const {data,error}=await supabase.rpc("article_mention_capability");
  return !error&&data===true;
});

export const reviewFiltersAvailable=cache(async(supabase:SupabaseClient)=>{
  if(!await nestedRepliesAvailable(supabase))return false;
  const {data,error}=await supabase.rpc("review_filter_capability");
  return !error&&data===true;
});
/** Both the deployed reply capability and independently gated branch-aware Review are required. */
export const replyBranchStatus=cache(async(supabase:SupabaseClient):Promise<"enabled"|"disabled"|"unavailable">=>{
  if(!nestedRepliesEnabled())return "disabled";
  const {data,error}=await supabase.rpc("reply_branch_capability");
  if(error)return ["PGRST202","42883"].includes(error.code)?"disabled":"unavailable";
  return data===true?"enabled":data===false?"disabled":"unavailable";
});
export const replyBranchesAvailable=cache(async(supabase:SupabaseClient)=>await replyBranchStatus(supabase)==="enabled");
/** How the database counts replies now. The notifications list follows this alone, so its badge must too: replies already
 * written stay listed and counted while `DRASHX_NESTED_REPLIES_ENABLED` is off, which only stops new nested ones. */
export const replyCountMode=cache(async(supabase:SupabaseClient):Promise<"branches"|"threads"|"flat"|"unavailable">=>{
  const [branches,threads]=await Promise.all([supabase.rpc("reply_branch_capability"),supabase.rpc("reply_thread_capability")]);
  if([branches,threads].some(({error})=>error&&!["PGRST202","42883"].includes(error.code)))return "unavailable";
  return branches.data===true?"branches":threads.data===true?"threads":"flat";
});
