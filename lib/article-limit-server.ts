import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {decodeArticleLimit,LEGACY_ARTICLE_LIMIT} from "./article-length";
/** Missing/paused schema stays on the known 20k limit. Never trust form input. */
export async function loadArticleLimit(db:SupabaseClient,project:number):Promise<number>{
 const result=await db.rpc("my_article_character_limit",{p_project:project});
 return result.error?LEGACY_ARTICLE_LIMIT:decodeArticleLimit(result.data);
}
