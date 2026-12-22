"use server";

import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/supabase/server";

const handlePattern=/^[a-z][a-z0-9-]{2,29}$/;
const userPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

export async function setProfileBlock(handle:string,blocked:boolean):Promise<{blocked?:boolean;error?:string}>{
  if(!handlePattern.test(handle)||typeof blocked!=="boolean")return {error:"This profile is unavailable."};
  const {supabase,user}=await currentUser();
  if(!supabase||!user)return {error:"Sign in to manage blocked accounts."};
  const {data,error}=await supabase.rpc("set_profile_block",{p_handle:handle,p_blocked:blocked});
  if(error||typeof data!=="boolean"||data!==blocked)return {error:"The change could not be saved. Try again."};
  revalidatePath("/","layout");
  return {blocked:data};
}

export async function unblockProfileUser(id:string):Promise<{ok?:boolean;error?:string}>{
  if(!userPattern.test(id))return {error:"This account is unavailable."};
  const {supabase,user}=await currentUser();
  if(!supabase||!user)return {error:"Sign in to manage blocked accounts."};
  const {data,error}=await supabase.rpc("unblock_my_profile_user",{p_user:id});
  // A stale/already removed entry is not a false success; refresh the list.
  if(error||data!==true)return {error:"This block could not be removed. Refresh and try again."};
  revalidatePath("/","layout");
  return {ok:true};
}
