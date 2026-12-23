import type { SupabaseClient } from "@supabase/supabase-js";
import { decodeCreditCatalog,parsePublicationCredit } from "./publication-credits";

export async function loadPublicationCredit(db:SupabaseClient){
 const result=await db.rpc("my_publication_credit");
 return result.error?null:parsePublicationCredit(result.data);
}
export async function loadProjectCredits(db:SupabaseClient,project:number){
 const result=await db.rpc("project_credit_candidates",{p_project:project});
 if(result.error&&["PGRST202","42883"].includes(result.error.code))return null;
 return !result.error&&decodeCreditCatalog(result.data)||{enabled:true,candidates:[],unknownArticles:0,overflow:0,unavailable:true as const};
}

import { decodeInviteCreditOptions,decodeProjectCreditSettings } from "./project-credit-choices";
export async function loadProjectCreditSettings(db:SupabaseClient){
 const result=await db.rpc("my_project_credit_choices");
 return result.error?null:decodeProjectCreditSettings(result.data);
}
export async function loadInviteCreditOptions(db:SupabaseClient){
 const result=await db.rpc("invite_credit_options");
 return result.error?null:decodeInviteCreditOptions(result.data);
}
