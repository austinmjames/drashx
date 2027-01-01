import {readMyFeedback} from "@/lib/feedback-server";
import {FeedbackPromptCard} from "./feedback-prompt-card";

/** Waits on a page where work gets finished. Nothing is rendered for someone who has answered or cannot. */
export async function FeedbackPrompt(){
 const mine=await readMyFeedback();
 return mine?.feedback.canSubmit&&mine.feedback.revision===0?<FeedbackPromptCard key={mine.account} account={mine.account}/>:null;
}
