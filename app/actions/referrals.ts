"use server";
import {currentUser} from "@/lib/supabase/server";
import {referralCode,decodeReferralPrompt} from "@/lib/account-referrals";
export async function createReferralCode(){
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 const {data,error}=await supabase.rpc("create_my_referral_code");
 return error?null:referralCode(data);
}

export async function claimReferralPrompt(){
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 const {data,error}=await supabase.rpc("claim_my_referral_prompt");return error?null:decodeReferralPrompt(data);
}
export async function dismissReferralPrompt(claim:string){
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(claim))return;
 const {supabase,user}=await currentUser();if(supabase&&user)await supabase.rpc("dismiss_my_referral_prompt",{p_claim:claim});
}
