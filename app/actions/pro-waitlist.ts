"use server";
import {revalidatePath} from "next/cache";
import {currentUser} from "@/lib/supabase/server";
import {isWaitlistInterest} from "@/lib/pro-waitlist";
export async function setProWaitlist(join:boolean,interest:unknown):Promise<{ok?:true;error?:string}>{
 const failed={error:"That did not work. Please refresh and try again."};
 if(typeof join!=="boolean"||(interest!==null&&!isWaitlistInterest(interest))||(!join&&interest!==null))return failed;
 const {supabase,user}=await currentUser();
 if(!supabase||!user)return failed;
 const {data,error}=await supabase.rpc("set_my_pro_waitlist",{p_join:join,p_interest:interest});
 if(error||data!==true)return failed;
 revalidatePath("/pricing");revalidatePath("/admin");return {ok:true};
}
