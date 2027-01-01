import "server-only";
import {cache} from "react";
import {connection} from "next/server";
import {createClient} from "@supabase/supabase-js";
import {currentUser} from "@/lib/supabase/server";
import {supabaseEnv} from "@/lib/supabase/env";
import {isPublicWorkId} from "./public-work-publication";
import {decodePublishedBookCard,decodePublishedBookOwnerState,decodePublishedBookShowcase} from "./published-book-contract";

/** Off until AUS-284 is approved. The database has its own two switches and refuses on its own. */
export const publishedBooksEnabled=()=>process.env.DRASHX_PUBLISHED_BOOKS_ENABLED==="1";

/** Signed out and never cached: a withdrawn book is gone from the next page. A failure shows nothing. */
async function publicRead(name:string,args:Record<string,unknown>={}):Promise<unknown>{
 // The switch is read for each request, not once when the page is built.
 await connection();
 if(!publishedBooksEnabled())return null;
 const {url,key,configured}=supabaseEnv();if(!configured)return null;
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:"no-store"})}});
 const {data,error}=await db.rpc(name,args).abortSignal(AbortSignal.timeout(1800)).retry(false);
 return error?null:data;
}
export const readPublicProjectBook=cache(async(id:string)=>isPublicWorkId(id)?decodePublishedBookCard(await publicRead("read_public_project_book",{p_public_id:id})):null);
/** Null until three reviewed books are public. The page and its footer link both ask this. */
export const readPublishedBooks=cache(async()=>decodePublishedBookShowcase(await publicRead("list_public_published_books")));
/** The project owner's own listing. It can still be read, and removed, while everything is switched off. */
export const readMyPublishedBook=cache(async(projectId:number)=>{
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 const {data,error}=await supabase.rpc("my_published_book",{p_project:projectId}),state=error?null:decodePublishedBookOwnerState(data);
 return state&&{...state,enabled:state.enabled&&publishedBooksEnabled()};
});
