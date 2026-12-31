"use client";
import {Check,Undo2} from "lucide-react";
import {useRouter} from "next/navigation";
import {useState,useTransition} from "react";
import {reviewPublishedBook,type PublishedBookResult} from "@/app/actions/published-books";
import {actionButtonClass} from "@/app/components/action-button";
import {showActionToast} from "@/app/components/action-toast";
import {Field,inputClass} from "@/app/components/form-field";
import {infoPillClass} from "@/app/components/neutral-pill";
import {StatusNotice} from "@/app/components/status-notice";
import {isPublishedBookWorkKey,suggestWorkKey,type PublishedBookReview} from "@/lib/published-book-contract";

const problems={changed:"This book changed or its project is no longer public. Refresh to see it.",failed:"That did not work. Refresh and try again."} as const;
/** The decision covers the exact revision on screen. A later change by the owner is reviewed again. */
export function BookReview({book}:{book:PublishedBookReview}){
 const router=useRouter(),[pending,start]=useTransition(),[key,setKey]=useState(book.workKey??suggestWorkKey(book.title,book.authorName)),[problem,setProblem]=useState<Exclude<PublishedBookResult,"ok">|null>(null);
 function decide(workKey:string|null,message:string){
  if(pending)return;setProblem(null);
  start(async()=>{const result=await reviewPublishedBook(book.projectId,book.revision,workKey).catch(()=>"failed" as const);if(result!=="ok"){setProblem(result);return;}showActionToast(message);router.refresh();});
 }
 return <div className="grid min-w-0 gap-2 px-4">
  {book.showcaseRequested&&<span className={infoPillClass+" w-fit"}>Published books page</span>}
  {book.workKey?<div className="flex min-w-0 items-center gap-2 text-sm"><span dir="ltr" className="min-w-0 flex-1 text-fg-secondary wrap-anywhere">{book.workKey}</span><button type="button" disabled={pending} aria-busy={pending} aria-label={`Take back approval of ${book.title}`} title="Take back approval" className={actionButtonClass("quiet",true)} onClick={()=>decide(null,"Back in review.")}><Undo2 aria-hidden="true" strokeWidth={1.5} className="size-5"/></button></div>
   :<form className="flex min-w-0 items-end gap-2" onSubmit={event=>{event.preventDefault();if(isPublishedBookWorkKey(key))decide(key,"Book approved.");}}>
    <div className="min-w-0 flex-1"><Field label="Work key" helpId={`key-${book.projectId}`} help="Use one key for every edition of the same book."><input dir="ltr" autoComplete="off" autoCapitalize="none" spellCheck={false} required maxLength={120} pattern="[a-z0-9]+(-[a-z0-9]+)*" aria-describedby={`key-${book.projectId}`} className={inputClass} value={key} disabled={pending} onChange={event=>setKey(event.target.value)}/></Field></div>
    <button type="submit" disabled={pending||!isPublishedBookWorkKey(key)} aria-busy={pending} aria-label={`Approve ${book.title}`} title="Approve" className={actionButtonClass("primary",true)+" mb-6"}><Check aria-hidden="true" strokeWidth={1.5} className="size-5"/></button>
   </form>}
  {problem&&<StatusNotice tone="error">{problems[problem]}</StatusNotice>}
 </div>;
}
