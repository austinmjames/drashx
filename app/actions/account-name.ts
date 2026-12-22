"use server";

import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/supabase/server";
import { parseAccountName, validAccountNameSnapshot, type AccountNameSnapshot, type AccountNameResult } from "@/lib/account-name";

type Database = NonNullable<Awaited<ReturnType<typeof currentUser>>["supabase"]>;

async function readSnapshot(db: Database, id: string): Promise<AccountNameSnapshot | null> {
  const result = await db.from("profiles").select("full_name,updated_at").eq("id", id).maybeSingle();
  if (result.error) return null;
  if (!result.data) return {name:null,revision:null};
  return {name:result.data.full_name,revision:result.data.updated_at};
}

export async function accountNameEditor() {
  const {user,supabase}=await currentUser();
  if (!user||!supabase) return null;
  const snapshot=await readSnapshot(supabase,user.id);
  if (!snapshot) return null;
  return {id:user.id,snapshot};
}

export async function savePrivateAccountName(accountId:string, expected:AccountNameSnapshot, value:string|null, undo=false):Promise<AccountNameResult>{
  const {user,supabase}=await currentUser();
  if (!user||!supabase||user.id!==accountId) return {ok:false,kind:"account",message:"Your account changed. Reload before editing your name."};
  if (!validAccountNameSnapshot(expected)) return {ok:false,kind:"invalid",message:"Reload your account information before editing."};
  const parsed=parseAccountName(value,undo===true);
  if ("error" in parsed) return {ok:false,kind:"invalid",message:parsed.error};
  const unavailable:AccountNameResult={ok:false,kind:"unavailable",message:"Your full name could not be saved. Try again."};
  try {
    const current=await readSnapshot(supabase,user.id);
    if (!current) return unavailable;
    const conflict=(snapshot:AccountNameSnapshot):AccountNameResult=>({ok:false,kind:"conflict",message:"Your full name changed elsewhere. Review the current value before trying again.",snapshot});
    if(current.revision!==expected.revision||current.name!==expected.name)return conflict(current);
    if(current.name===parsed.name)return {ok:true,snapshot:current};
    // Existing profile: revision AND value are checked in the write itself,
    // not just in the preceding read. A missing row uses insert, never upsert.
    const result = current.revision===null
      ? await supabase.from("profiles").insert({id:user.id,full_name:parsed.name,details_prompted_at:new Date().toISOString()}).select("full_name,updated_at").maybeSingle()
      : await (current.name===null
          ? supabase.from("profiles").update({full_name:parsed.name}).eq("id",user.id).eq("updated_at",current.revision).is("full_name",null)
          : supabase.from("profiles").update({full_name:parsed.name}).eq("id",user.id).eq("updated_at",current.revision).eq("full_name",current.name)
        ).select("full_name,updated_at").maybeSingle();
    if(result.error && result.error.code!=="23505")return unavailable;
    if(!result.data){
      const latest=await readSnapshot(supabase,user.id);
      return latest?conflict(latest):unavailable;
    }
    // The private profiles row is authoritative for the account shell. Avoid
    // a second independent auth metadata write that could race the CAS.
    try{revalidatePath("/settings");}catch{/* the confirmed row write remains authoritative */}
    return {ok:true,snapshot:{name:result.data.full_name,revision:result.data.updated_at}};
  }catch{return unavailable;}
}
