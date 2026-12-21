import "server-only";
import { cache } from "react";
import { currentUser } from "@/lib/supabase/server";
import type { ReviewSummary } from "./personal-review";
function count(value:unknown):number|null{const n=typeof value==="number"?value:typeof value==="string"&&/^\d+$/.test(value)?Number(value):NaN;return Number.isSafeInteger(n)&&n>=0?n:null;}
export function decodeReviewSummary(value:unknown):ReviewSummary|null{
 const row=Array.isArray(value)?value[0]:value;if(!row||typeof row!=="object")return null;
 const r=row as Record<string,unknown>;const unresolved=count(r.unresolved),mentions=count(r.mentions),unread=count(r.unread),attention=count(r.attention);
 return unresolved===null||mentions===null||unread===null||attention===null?null:{unresolved,mentions,unread,attention};
}
/** No placeholder entry on legacy installations or if the private RPC is unavailable. */
export const currentReviewSummary=cache(async():Promise<ReviewSummary|null>=>{
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 const {data,error}=await supabase.rpc("personal_review_summary");return error?null:decodeReviewSummary(data);
});
export const reviewProjectCounts=cache(async():Promise<Record<string,number>>=>{
 const {supabase,user}=await currentUser();if(!supabase||!user)return {};
 const {data,error}=await supabase.rpc("personal_review_project_counts");
 if(error||!Array.isArray(data))return {};
 return Object.fromEntries(data.flatMap((row:{project_slug?:unknown;attention?:unknown})=>{
  const attention=typeof row.attention==="number"?row.attention:typeof row.attention==="string"&&/^\d+$/.test(row.attention)?Number(row.attention):NaN;
  return typeof row.project_slug==="string"&&Number.isSafeInteger(attention)&&attention>0?[[row.project_slug,attention]]:[];
 }));
});
