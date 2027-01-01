import "server-only";
import {cookies,headers} from "next/headers";
import {after,connection} from "next/server";
import {choiceCookie,decodeChoice} from "./analytics-choice";
import {mayCountUse,type FeatureArea} from "./feature-use";
import {supabaseEnv} from "./supabase/env";

/**
 * Adds one to today's total for a broad area of the site (#812). Call it from the request-time part of a page.
 * Off unless this is the production deployment, DRASHX_FEATURE_USE_KEY is set and the database switch is on. Sends the area name only, after the
 * page has gone out, and never the session, so a slow or failed count cannot affect the reader.
 */
export async function countFeatureUse(area:FeatureArea){
 const key=process.env.DRASHX_FEATURE_USE_KEY;
 if(!key||process.env.VERCEL_ENV!=="production")return; // A preview given the key by mistake still counts nothing.
 await connection(); // Never continues while Next only prepares a page in advance.
 const [request,jar]=await Promise.all([headers(),cookies()]);
 if(!mayCountUse({key,choice:decodeChoice(jar.get(choiceCookie)?.value)?.choice??null,header:name=>request.get(name)}))return;
 const {url,key:publishable,configured}=supabaseEnv();
 if(!configured)return;
 after(async()=>{
  try{await fetch(`${url}/rest/v1/rpc/count_feature_use`,{method:"POST",headers:{apikey:publishable,"content-type":"application/json"},body:JSON.stringify({p_area:area,p_key:key}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(3000)});}
  catch{/* A missed count is fine. */}
 });
}
