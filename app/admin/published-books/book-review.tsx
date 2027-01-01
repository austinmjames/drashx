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
import {PUBLISHED_BOOK_REVIEW_CHECKS,suggestWorkKey,validatePublishedBookDecision,type PublishedBookDecision,type PublishedBookReview} from "@/lib/published-book-contract";

const problems={changed:"This book changed or its project is no longer public. Refresh to see it.",failed:"That did not work. Refresh and try again."} as const;
/** Record evidence only for the exact review. Nothing is published without each check. */
export function BookReview({book,approvalEnabled}:{book:PublishedBookReview;approvalEnabled:boolean}){
 const router=useRouter(),[pending,start]=useTransition(),[key,setKey]=useState(book.workKey??suggestWorkKey(book.title,book.authorName)),[problem,setProblem]=useState<Exclude<PublishedBookResult,"ok">|null>(null);
 const [checked,setChecked]=useState<Record<string,boolean>>({}),[note,setNote]=useState(""),[reason,setReason]=useState("");
 const approve=validatePublishedBookDecision({action:"approve",workKey:key,evidence:{...Object.fromEntries(PUBLISHED_BOOK_REVIEW_CHECKS.map(({key})=>[key,checked[key]===true])),note}});
 const decline=validatePublishedBookDecision({action:"decline",reason});
 function decide(decision:PublishedBookDecision|null,message:string){
  if(pending||!decision||decision.action==="approve"&&!approvalEnabled)return;setProblem(null);
  start(async()=>{const result=await reviewPublishedBook(book.projectId,book.revision,decision).catch(()=>"failed" as const);if(result!=="ok"){setProblem(result);return;}showActionToast(message);router.refresh();});
 }
 return <div className="grid min-w-0 gap-3 px-4">
  {book.showcaseRequested&&<span className={infoPillClass+" w-fit"}>Published books page</span>}
  {book.workKey||book.declinedReason?<div className="grid min-w-0 gap-2 text-sm">
    {book.workKey&&<span dir="ltr" className="text-fg-secondary wrap-anywhere">{book.workKey}</span>}
    {book.reviewEvidence&&<p className="wrap-anywhere">Review evidence: {book.reviewEvidence.note}</p>}
    {book.declinedReason&&<p className="wrap-anywhere">Owner feedback: {book.declinedReason}</p>}
    <button type="button" disabled={pending} aria-busy={pending} aria-label={book.workKey?`Take back approval of ${book.title}`:`Reopen review of ${book.title}`} className={actionButtonClass("quiet")+" justify-self-start"} onClick={()=>decide({action:"reopen"},"Back in review.")}><Undo2 aria-hidden="true" strokeWidth={1.5} className="size-5"/>Back to review</button>
   </div>
   :<>{!approvalEnabled&&<StatusNotice tone="warning">Approval is paused. You can still save decline feedback.</StatusNotice>}<form className="grid min-w-0 gap-3" onSubmit={event=>{event.preventDefault();decide(approve,"Book approved.");}}>
    <Field label="Work key" helpId={`key-${book.projectId}`} help="Use one key for every edition of the same book."><input dir="ltr" autoComplete="off" autoCapitalize="none" spellCheck={false} required maxLength={120} pattern="[a-z0-9]+(-[a-z0-9]+)*" aria-describedby={`key-${book.projectId}`} className={inputClass} value={key} disabled={pending} onChange={event=>setKey(event.target.value)}/></Field>
    <fieldset className="grid gap-1"><legend className="font-medium text-sm">Independent review checks</legend>{PUBLISHED_BOOK_REVIEW_CHECKS.map(check=><label key={check.key} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm"><input type="checkbox" checked={checked[check.key]===true} disabled={pending} onChange={event=>setChecked(previous=>({...previous,[check.key]:event.target.checked}))} className="size-5 shrink-0"/><span>{check.label}</span></label>)}</fieldset>
    <Field label="Review evidence" helpId={`evidence-${book.projectId}`} help="Internal note: how you independently checked these facts. No private contact details or credentials."><textarea dir="auto" rows={3} maxLength={500} required minLength={10} aria-describedby={`evidence-${book.projectId}`} className={inputClass+" resize-y rounded-xl"} value={note} disabled={pending} onChange={event=>setNote(event.target.value)}/></Field>
    <button type="submit" disabled={pending||!approve||!approvalEnabled} aria-busy={pending} aria-label={`Approve ${book.title}`} className={actionButtonClass("primary")+" justify-self-end"}><Check aria-hidden="true" strokeWidth={1.5} className="size-5"/>Approve</button>
   </form><form className="grid min-w-0 gap-2" onSubmit={event=>{event.preventDefault();decide(decline,"Feedback saved for the owner.");}}>
    <Field label="Reason for declining" helpId={`reason-${book.projectId}`} help="Visible only to the project owner and site administrators."><textarea dir="auto" rows={2} required maxLength={300} aria-describedby={`reason-${book.projectId}`} className={inputClass+" resize-y rounded-xl"} value={reason} disabled={pending} onChange={event=>setReason(event.target.value)}/></Field>
    <button type="submit" disabled={pending||!decline} aria-busy={pending} aria-label={`Decline ${book.title}`} className={actionButtonClass("quiet")+" justify-self-end"}>Decline</button>
   </form></>}
  {problem&&<StatusNotice tone="error">{problems[problem]}</StatusNotice>}
 </div>;
}
