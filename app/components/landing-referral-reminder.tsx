import {currentUser} from "@/lib/supabase/server";
import {decodeReferralSummary,type ReferralReminderLanding} from "@/lib/account-referrals";
import {ReferralReminder} from "./referral-reminder";

/** Mount only in stable landing pages. Guest/disabled program renders nothing. */
export async function LandingReferralReminder({landing}:{landing:Exclude<ReferralReminderLanding,"/settings">}){
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 const result=await supabase.rpc("my_account_referrals"),summary=result.error?null:decodeReferralSummary(result.data);
 return summary?.promptEnabled?<ReferralReminder enabled landing={landing}/>:null;
}
