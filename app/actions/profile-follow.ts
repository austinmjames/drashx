"use server";

import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/supabase/server";
import { decodeProfileFollowState, type ProfileFollowState } from "@/lib/profile-follow";

const handlePattern=/^[a-z][a-z0-9-]{2,29}$/;
const userPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

export async function setProfileFollow(handle:string,following:boolean):Promise<{state?:ProfileFollowState;error?:string}>{
  if(!handlePattern.test(handle)||typeof following!=="boolean")return {error:"This profile is unavailable."};
  const {supabase,user}=await currentUser();
  if(!supabase||!user)return {error:"Sign in to manage your follows."};
  const {data,error}=await supabase.rpc("set_profile_follow",{p_handle:handle,p_following:following});
  const state=decodeProfileFollowState(data);
  if(error||!state||state.following!==following)return {error:"This follow is unavailable. Refresh and try again."};
  revalidatePath("/","layout");
  return {state};
}
export async function unfollowProfileUser(id:string):Promise<{ok?:boolean;error?:string}>{
  if(!userPattern.test(id))return {error:"This account is unavailable."};
  const {supabase,user}=await currentUser();
  if(!supabase||!user)return {error:"Sign in to manage your follows."};
  const {data,error}=await supabase.rpc("unfollow_my_profile_user",{p_user:id});
  if(error||data!==true)return {error:"The follow could not be removed. Refresh and try again."};
  revalidatePath("/","layout");
  return {ok:true};
}
