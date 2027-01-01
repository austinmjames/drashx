"use server";

import {currentUser} from "@/lib/supabase/server";
import {isPublicWorkId} from "@/lib/public-work-publication";
import {decodeWorkLikePreferences,decodeWorkLikeState,type WorkLikePreferences,type WorkLikeState} from "@/lib/work-likes";

export async function setWorkLike(id:string,liked:boolean):Promise<WorkLikeState|null>{
 if(!isPublicWorkId(id)||typeof liked!=="boolean")return null;
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 const {data,error}=await supabase.rpc("set_work_like",{p_public_id:id,p_liked:liked});
 return error?null:decodeWorkLikeState(data);
}
export async function saveWorkLikePreferences(works:boolean,profile:boolean):Promise<WorkLikePreferences|null>{
 if(typeof works!=="boolean"||typeof profile!=="boolean")return null;
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 const {data,error}=await supabase.rpc("set_my_work_like_preferences",{p_works:works,p_profile:profile});
 return error?null:decodeWorkLikePreferences(data);
}
