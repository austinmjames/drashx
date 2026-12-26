import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./supabase/env";
import { isShareHandle, profileShare } from "./public-identity-share";

export const readPublicProfileShare=cache(async(handle:string)=>{
  if(!isShareHandle(handle))return null;
  await connection();
  const {url,key,configured}=supabaseEnv();
  if(!configured)return null;
  // Never use caller auth/cookies. These public RPCs have deliberately scoped output.
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:"no-store"})}});
  const profile=await db.rpc("read_public_profile",{p_handle:handle}).abortSignal(AbortSignal.timeout(1800)).retry(false);
  if(profile.error||!profile.data)return null;
  // Check discoverability last: a direct-link projection alone is insufficient.
  const search=await db.rpc("search_public_profiles",{p_query:handle}).abortSignal(AbortSignal.timeout(1800)).retry(false);
  return search.error?null:profileShare(handle,profile.data,search.data);
});
