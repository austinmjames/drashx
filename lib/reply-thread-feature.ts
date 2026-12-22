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
