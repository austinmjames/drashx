import "server-only";
import {connection} from "next/server";
import {cache} from "react";
import {currentUser} from "@/lib/supabase/server";
import {decodeFeedbackOwner,decodePublicFeedback} from "./voluntary-feedback";

/** Both are off until AUS-278 is approved. The database has its own two switches and refuses on its own. */
export const feedbackEnabled=()=>process.env.DRASHX_FEEDBACK_ENABLED==="1";
export const publicReviewsEnabled=()=>feedbackEnabled()&&process.env.DRASHX_PUBLIC_REVIEWS_ENABLED==="1";

/** This account's own feedback, with its id for the choice kept on this device. */
export const readMyFeedback=cache(async()=>{
 if(!feedbackEnabled())return null;
 const {supabase,user}=await currentUser();
 if(!supabase||!user||user.is_anonymous)return null;
 const {data,error}=await supabase.rpc("my_feedback");
 const feedback=error?null:decodeFeedbackOwner(data);
 return feedback&&{account:user.id,feedback};
});
/** Never cached: a withdrawn review is gone from the next page. Null hides the reviews. */
export async function readPublicReviews(offset:number,limit:number){
 // The switch is read for each request, not once when the page is built.
 await connection();
 if(!publicReviewsEnabled())return null;
 const {supabase}=await currentUser();
 if(!supabase)return null;
 const {data,error}=await supabase.rpc("read_public_feedback",{p_offset:offset,p_limit:limit});
 const page=error?null:decodePublicFeedback(data);
 return page?.visible?page:null;
}
