import {currentUser} from "@/lib/supabase/server";
import {decodeReferralSummary} from "@/lib/account-referrals";
import {ReferralCard} from "./referral-card";
export async function Referrals(){
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 const result=await supabase.rpc("my_account_referrals"),summary=result.error?null:decodeReferralSummary(result.data);
 return summary?<ReferralCard initial={summary}/>:null;
}
