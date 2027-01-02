import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/supabase/env";
import { decodePublishedWork,decodeWorkPreviews,decodeWorkSummaries,isPublicWorkId } from "./public-work-publication";
import {decodePublishedProject} from "./public-project-publication";
async function rpc(name:string,args:Record<string,unknown>={},maxWaitMs?:number){
 await connection();
 const {url,key,configured}=supabaseEnv();if(!configured)return null;
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:"no-store"})}});
 const query=db.rpc(name,args);
 const result=await (maxWaitMs?query.abortSignal(AbortSignal.timeout(maxWaitMs)).retry(false):query);return result.error?null:result.data;
}
export const readPublishedProjectIdentity=cache(async(id:string)=>isPublicWorkId(id)?decodePublishedProject(await rpc("read_published_project",{p_public_id:id},1800)):null);
export const readPublishedWork=cache(async(id:string)=>isPublicWorkId(id)?decodePublishedWork(await rpc("read_published_work",{p_public_id:id})):null);
export const listPublicProjectWorks=cache(async(id:string)=>isPublicWorkId(id)?decodeWorkSummaries(await rpc("list_public_project_works",{p_public_id:id})):[]);
/** From other public projects. Nothing, rather than a wait, when it is slow. */
export const listRelatedPublicWorks=cache(async(id:string)=>isPublicWorkId(id)?decodeWorkSummaries(await rpc("list_related_public_works",{p_public_id:id},1800)):[]);
export const listProjectPreviews=cache(async(id:string)=>isPublicWorkId(id)?decodeWorkPreviews(await rpc("list_project_previews",{p_public_id:id},1800)):[]);
export async function publicWorkSitemapCount(){const count=await rpc("public_work_sitemap_count");return Number.isSafeInteger(count)&&Number(count)>=0?Number(count):0;}
export async function publicWorkSitemap(page:number){
 const raw=await rpc("public_work_sitemap",{p_page:page});
 return Array.isArray(raw)?raw.flatMap(item=>isPublicWorkId(item.id)&&typeof item.published_at==="string"&&Number.isFinite(Date.parse(item.published_at))?[{path:"/published-works/"+item.id,lastmod:new Date(item.published_at).toISOString()}]:[]):[];
}

export const readLinkShare=cache(async(id:string)=>{const {decodeLinkShare}=await import("./link-share");return isPublicWorkId(id)?decodeLinkShare(await rpc("read_link_share",{p_id:id})):null;});
