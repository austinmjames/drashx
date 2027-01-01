"use client";
import {EyeOff,Trash2} from "lucide-react";
import {useRouter} from "next/navigation";
import {useRef,useState,useTransition} from "react";
import {removeFeedback,saveFeedback,type FeedbackResult} from "@/app/actions/feedback";
import {useActionConfirmation} from "@/app/components/action-confirmation";
import {actionButtonClass} from "@/app/components/action-button";
import {showActionToast} from "@/app/components/action-toast";
import {ButtonProgress} from "@/app/components/button-progress";
import {Field,inputClass} from "@/app/components/form-field";
import {SelectMenu} from "@/app/components/select-menu";
import {StarRating} from "@/app/components/star-rating";
import {StatusNotice} from "@/app/components/status-notice";
import {feedbackAbout,feedbackSurfaces,validateFeedbackSave,type FeedbackOwner,type FeedbackSurface} from "@/lib/voluntary-feedback";

const shared={pending:"Waiting to be reviewed. Nobody else can see it yet.",approved:"Public, with the name you chose.",hidden:"Not shown to others."} as const;
/** The one piece of feedback an account can leave, change, stop sharing or erase. */
export function FeedbackForm({feedback,about}:{feedback:FeedbackOwner;about:FeedbackSurface}){
 const router=useRouter(),[pending,start]=useTransition(),{confirm,confirmationDialog}=useActionConfirmation();
 const [rating,setRating]=useState(feedback.rating),[comment,setComment]=useState(feedback.comment??""),[surface,setSurface]=useState(feedback.surface??about);
 // Sharing is asked again on every save, never carried over from the last one.
 const [open,setOpen]=useState(false),[name,setName]=useState(feedback.displayName??""),[result,setResult]=useState<Exclude<FeedbackResult,"ok">|null>(null);
 // One id for one set of answers, so pressing Save again after a lost reply cannot count twice.
 const sent=useRef({answers:"",id:""}),existing=feedback.rating!==null;
 const answers={p_revision:feedback.revision,p_rating:rating,p_comment:comment.trim()||null,p_public:open,p_name:open?name.trim():null,p_surface:surface};
 const ready=validateFeedbackSave({...answers,p_request:"00000000-0000-4000-8000-000000000000"})!==null;
 function request(what:unknown){const key=JSON.stringify(what);if(sent.current.answers!==key)sent.current={answers:key,id:crypto.randomUUID()};return sent.current.id;}
 function run(work:()=>Promise<FeedbackResult>,message:string){
  if(pending)return;setResult(null);
  start(async()=>{const outcome=await work().catch(()=>"failed" as const);if(outcome!=="ok"){setResult(outcome);return;}showActionToast(message);router.refresh();});
 }
 async function erase(){
  if(pending||!(await confirm({title:"Delete your feedback?",description:"Your rating and comment are erased. This cannot be undone.",action:"Delete feedback",destructive:true})))return;
  run(()=>removeFeedback(feedback.revision,request([feedback.revision,"erase"]),true),"Feedback deleted.");
 }
 return <>
  {result==="changed"?<StatusNotice tone="error" retry={()=>router.refresh()}>Your feedback has changed since you opened this page. Load it again before you save.</StatusNotice>:result&&<StatusNotice tone="error">That did not work. What you wrote is still here. Try again.</StatusNotice>}
  {existing&&<div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-2xl bg-md-surface-container p-3 ps-4"><p className="min-w-0 flex-1 text-sm">{feedback.publicOptIn&&feedback.moderationStatus?shared[feedback.moderationStatus]:"Private. Only DrashX can read it."}</p>
   <div className="flex">{feedback.publicOptIn&&<button type="button" className={actionButtonClass("quiet",true)} aria-label="Stop sharing" title="Stop sharing" disabled={pending} onClick={()=>run(()=>removeFeedback(feedback.revision,request([feedback.revision,"private"]),false),"Your feedback is private.")}><EyeOff aria-hidden="true" strokeWidth={1.5} className="size-5"/></button>}
   <button type="button" className={actionButtonClass("quiet",true)} aria-label="Delete feedback" title="Delete feedback" disabled={pending} onClick={()=>void erase()}><Trash2 aria-hidden="true" strokeWidth={1.5} className="size-5"/></button></div></div>}
  {!feedback.canSubmit?<div className="grid gap-2"><p className="text-sm text-fg-secondary">{existing?"Changes are closed for now.":"Feedback is closed for now, or your email address is not confirmed yet."}</p>
   {existing&&<section aria-label="Your submitted feedback" className="grid min-w-0 gap-2 rounded-xl bg-md-surface-container p-3 text-sm"><p className="font-medium">{feedback.rating} out of 5</p>{feedback.comment&&<p dir="auto" className="whitespace-pre-wrap wrap-anywhere">{feedback.comment}</p>}{feedback.surface&&<p className="text-fg-secondary">About: {feedbackAbout[feedback.surface]}</p>}</section>}</div>
  :<form className="grid min-w-0 gap-4" onSubmit={event=>{event.preventDefault();if(ready)run(()=>saveFeedback({...answers,p_request:request(answers)}),existing?"Feedback saved.":"Thank you. Feedback sent.");}}>
   <StarRating value={rating} onChange={setRating} disabled={pending}/>
   <Field label="Comment (optional)"><textarea dir="auto" rows={5} maxLength={1000} className={inputClass+" resize-y rounded-xl"} value={comment} disabled={pending} onChange={event=>setComment(event.target.value)}/></Field>
   <div className="grid min-w-0 gap-1 text-sm font-medium"><span aria-hidden="true">About</span><div className="font-normal"><SelectMenu label="About" fullWidth value={surface} disabled={pending} options={feedbackSurfaces.map(value=>({value,label:feedbackAbout[value]}))} onChange={setSurface}/></div></div>
   <div className="grid min-w-0 gap-1">
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm"><input type="checkbox" className="size-5 shrink-0" checked={open} disabled={pending} onChange={event=>setOpen(event.target.checked)}/><span>Make this comment public with my chosen display name</span></label>
    {open&&<Field label="Display name" helpId="feedback-name" help="After review, anyone can see this name, your rating and your comment. Leave out private details. Your email is never shown."><input dir="auto" autoComplete="off" maxLength={99} aria-describedby="feedback-name" className={inputClass} value={name} disabled={pending} onChange={event=>setName(event.target.value)}/></Field>}
    {existing&&feedback.publicOptIn&&<p className="text-[13px] leading-5 text-fg-secondary">Saving takes the public version down. Tick the box to send this one for review.</p>}
   </div>
   <button type="submit" className={actionButtonClass("primary")+" justify-self-end"} disabled={pending||!ready} aria-busy={pending}><ButtonProgress pending={pending}>{existing?"Save feedback":"Send feedback"}</ButtonProgress></button>
  </form>}
  {confirmationDialog}
 </>;
}
