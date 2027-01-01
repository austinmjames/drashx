"use client";
import {Check,Pin,PinOff,Undo2} from "lucide-react";
import {useRouter} from "next/navigation";
import {useState,useTransition} from "react";
import {moderateFeedback} from "@/app/actions/feedback";
import {actionButtonClass} from "@/app/components/action-button";
import {showActionToast} from "@/app/components/action-toast";
import {SelectMenu} from "@/app/components/select-menu";
import {StatusNotice} from "@/app/components/status-notice";
import {feedbackReasons,type AdminFeedback,type FeedbackReason,type FeedbackStatus} from "@/lib/voluntary-feedback";

const reasons:Record<FeedbackReason,string>={spam:"Spam",privacy:"Private details","off-topic":"Off topic",incentivized:"Paid or rewarded",other:"Another reason"};
const problems={changed:"This feedback changed since the page loaded. Refresh to see it.",limit:"Four are pinned already. Unpin one first.",failed:"That did not work. Refresh and try again."} as const;
/** Checks privacy, spam and paid reviews only. A low rating is not a reason to hide. */
export function FeedbackReview({row}:{row:AdminFeedback}){
 const router=useRouter(),[pending,start]=useTransition(),[problem,setProblem]=useState<keyof typeof problems|null>(null);
 function set(status:FeedbackStatus,reason:FeedbackReason|null,featured:boolean,message:string){
  if(pending)return;setProblem(null);
  start(async()=>{const result=await moderateFeedback(row.id,row.revision,status,reason,featured).catch(()=>"failed" as const);if(result!=="ok"){setProblem(result);return;}showActionToast(message);router.refresh();});
 }
 const icon="size-5",approved=row.moderationStatus==="approved";
 return <>
  <div className="ms-auto flex items-center">
   {row.moderationStatus==="pending"&&!row.internal&&<button type="button" aria-label="Approve" title="Approve" disabled={pending} className={actionButtonClass("quiet",true)} onClick={()=>set("approved",null,false,"Feedback is public.")}><Check aria-hidden="true" strokeWidth={1.5} className={icon}/></button>}
   {approved&&<button type="button" aria-label={row.featured?"Unpin":"Pin to homepage"} title={row.featured?"Unpin":"Pin to homepage"} disabled={pending} className={actionButtonClass("quiet",true)} onClick={()=>set("approved",null,!row.featured,row.featured?"Unpinned.":"Pinned.")}>{row.featured?<PinOff aria-hidden="true" strokeWidth={1.5} className={icon}/>:<Pin aria-hidden="true" strokeWidth={1.5} className={icon}/>}</button>}
   {row.moderationStatus==="hidden"?<><span>{row.moderationReason&&reasons[row.moderationReason]}</span><button type="button" aria-label="Review again" title="Review again" disabled={pending} className={actionButtonClass("quiet",true)} onClick={()=>set("pending",null,false,"Back in review.")}><Undo2 aria-hidden="true" strokeWidth={1.5} className={icon}/></button></>
    :<SelectMenu<FeedbackReason|""> quiet label="Hide because" value="" placeholder="Hide" disabled={pending} options={feedbackReasons.map(value=>({value,label:reasons[value]}))} onChange={reason=>{if(reason)set("hidden",reason,false,"Feedback hidden.");}}/>}
  </div>
  {problem&&<div className="basis-full"><StatusNotice tone="error">{problems[problem]}</StatusNotice></div>}
 </>;
}
