import "server-only";
import {cache} from "react";
import type {SupabaseClient} from "@supabase/supabase-js";

export const translationDraftAvailable=cache(async(db:SupabaseClient)=>{
  if(process.env.DRASHX_TRANSLATION_DRAFT_RECOVERY_ENABLED!=="1")return false;
  const {data,error}=await db.rpc("translation_draft_recovery_available");
  return !error&&data===true;
});
