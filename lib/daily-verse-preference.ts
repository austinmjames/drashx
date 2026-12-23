import "server-only";
import { cache } from "react";
import { currentUser } from "@/lib/supabase/server";
import { dailyVerseReligion } from "@/lib/daily-verse";

/** Request-scoped only; RLS authorizes the caller's own draft even when their
 * public profile/religion is hidden. Missing/unset/error remains ineligible. */
export const loadDailyVerseReligion=cache(async ()=>{
 const {supabase,user}=await currentUser();
 if(!supabase||!user)return null;
 const {data,error}=await supabase.from("public_profile_drafts").select("religion").eq("user_id",user.id).maybeSingle();
 return error?null:dailyVerseReligion(data?.religion);
});
