"use client";
import {X} from "lucide-react";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {useEffect,useState} from "react";
import {actionButtonClass} from "@/app/components/action-button";
import {claimFeedbackPrompt,neverAskForFeedback,onWorkFinished} from "@/lib/feedback-prompt";

/** Asks once after finished work, at most every 45 days. It blocks nothing and takes no focus. */
export function FeedbackPromptCard({account}:{account:string}){
 const [open,setOpen]=useState(false),about=usePathname().endsWith("/export")?"export":"writing";
 useEffect(()=>{
  let timer=0;
  // After the message that the work is done.
  const stop=onWorkFinished(()=>{clearTimeout(timer);timer=window.setTimeout(()=>{if(claimFeedbackPrompt(account))setOpen(true);},4000);});
  return()=>{clearTimeout(timer);stop();};
 },[account]);
 if(!open)return null;
 return <aside aria-label="Feedback" onKeyDown={event=>{if(event.key==="Escape")setOpen(false);}} className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-25 mx-auto grid max-w-sm gap-1 rounded-2xl border border-border-control bg-md-dialog p-2 ps-4 text-fg-primary shadow-lg xl:start-auto xl:end-6 xl:bottom-6 xl:w-88 print:hidden">
  <div className="flex items-center justify-between gap-2"><p role="status" className="text-sm font-medium">How is DrashX working for you?</p>
   <button type="button" aria-label="Not now" title="Not now" className={actionButtonClass("quiet",true)} onClick={()=>setOpen(false)}><X aria-hidden="true" strokeWidth={1.5} className="size-4"/></button></div>
  <div className="flex items-center justify-between gap-2"><button type="button" className="min-h-11 text-sm text-fg-secondary hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring" onClick={()=>{neverAskForFeedback(account);setOpen(false);}}>Don’t ask again</button>
   <Link prefetch={false} href={`/settings/feedback?about=${about}`} className={actionButtonClass("tonal")} onClick={()=>setOpen(false)}>Send feedback</Link></div>
 </aside>;
}
