import "server-only";
import { cache } from "react";
import {connection} from "next/server";
import {createClient} from "@supabase/supabase-js";
import {supabaseEnv} from "./supabase/env";
import {decodePublishedResearch,researchIdPattern} from "./public-research";
async function db(){await connection();const {url,key,configured}=supabaseEnv();return configured?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:"no-store"})}}):null;}
export const readPublicResearch = cache(async function (id:string){
 if(process.env.DRASHX_PROJECT_RESEARCH_PUBLICATION_ENABLED!=="1"||!researchIdPattern.test(id))return null;
 const client=await db();if(!client)return null;
 const {data,error}=await client.rpc("read_published_research",{p_public_id:id});
 return error?null:decodePublishedResearch(data);
});
export async function listPublicResearch(id:string){
 if(process.env.DRASHX_PROJECT_RESEARCH_PUBLICATION_ENABLED!=="1"||!researchIdPattern.test(id))return [];
 const client=await db();if(!client)return [];
 const {data,error}=await client.rpc("list_published_research",{p_project_public_id:id});
 if(error||!Array.isArray(data))return [];
 // An outdated catalog or invalid evidence must not yield a broken public entry.
 const results=data.map(decodePublishedResearch);
 return results.flatMap(x=>x&&x.projectPublicId===id?[{publicId:x.publicId,title:x.snapshot.title,kind:x.snapshot.kind}]:[]);
}
