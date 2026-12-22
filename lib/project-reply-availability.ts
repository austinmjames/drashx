import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Null means legacy schema, not an empty eligible set. Database triggers
 * remain authoritative when a block or membership changes after page load. */
export async function projectReplyAvailability(supabase:SupabaseClient,project:number,authors:readonly (string|null|undefined)[]):Promise<string[]|null>{
  const ids=[...new Set(authors.filter((id):id is string=>typeof id==="string"&&id.length>0))];
  if(!ids.length)return [];
  const eligible:string[]=[];
  // Bound each RPC; project author IDs are taken only from authorized loaded rows.
  for(let i=0;i<ids.length;i+=1000){
    const {data,error}=await supabase.rpc("project_reply_members",{p_project:project,p_targets:ids.slice(i,i+1000)});
    if(error&&["PGRST202","42883"].includes(error.code))return null;
    if(error||!Array.isArray(data))return [];
    eligible.push(...data.flatMap(row=>typeof row?.user_id==="string"?[row.user_id]:[]));
  }
  return eligible;
}
