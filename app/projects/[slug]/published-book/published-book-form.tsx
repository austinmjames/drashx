"use client";
import {Pencil,Trash2} from "lucide-react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {useState,useTransition} from "react";
import {setPublishedBook,type PublishedBookResult} from "@/app/actions/published-books";
import {useActionConfirmation} from "@/app/components/action-confirmation";
import {actionButtonClass} from "@/app/components/action-button";
import {showActionToast} from "@/app/components/action-toast";
import {ButtonProgress} from "@/app/components/button-progress";
import {Field,inputClass} from "@/app/components/form-field";
import {FormLock} from "@/app/components/form-lock";
import {infoPillClass} from "@/app/components/neutral-pill";
import {StatusNotice} from "@/app/components/status-notice";
import {normalizePublishedBookUrl,PUBLISHED_BOOK_URL_MAX,sameBook,validatePublishedBookInput,type PublishedBookInput,type PublishedBookOwnerState} from "@/lib/published-book-contract";

const empty=(title:string):PublishedBookInput=>({url:"",title,authorName:"",blurb:"",showcase:false});
/** One book per project. Each save is a fresh choice to show these exact details, and is reviewed before anyone sees it. */
export function PublishedBookForm({projectId,path,projectTitle,state}:{projectId:number;path:string;projectTitle:string;state:PublishedBookOwnerState}){
 const router=useRouter(),[pending,start]=useTransition(),{confirm,confirmationDialog}=useActionConfirmation();
 const [draft,setDraft]=useState<PublishedBookInput|null>(null),[left,setLeft]=useState(false),[result,setResult]=useState<Exclude<PublishedBookResult,"ok">|null>(null);
 const listed=state.url!==null,form=state.enabled&&state.published?draft??(listed?null:empty(projectTitle)):null;
 const input=form&&validatePublishedBookInput(form),link=form&&normalizePublishedBookUrl(form.url.trim()),unchanged=!!input&&sameBook(state,input)&&state.declinedReason===null,badLink=left&&!!form?.url.trim()&&!link;
 const change=(part:Partial<PublishedBookInput>)=>{if(form)setDraft({...form,...part});};
 function run(book:PublishedBookInput|null,message:string){
  if(pending)return;setResult(null);
  start(async()=>{
   const outcome=await setPublishedBook(projectId,state.revision,book).catch(()=>"failed" as const);
   if(outcome!=="ok"){setResult(outcome);if(outcome==="changed")router.refresh();return;}
   setDraft(null);showActionToast(message);router.refresh();
  });
 }
 async function send(){
  if(!input||unchanged||pending||!(await confirm({title:"Show this book?",description:`After review, anyone can see the title, author and description on your public project page${input.showcase?" and on the Published books page":""}, with a link to ${input.url}.`,action:"Send for review"})))return;
  run(input,"Book sent for review.");
 }
 async function remove(){
  if(pending||!(await confirm({title:"Remove this book?",description:"It disappears from public pages at once. You can add it again later.",action:"Remove book",destructive:true})))return;
  run(null,"Book removed.");
 }
 return <>
  {result==="changed"?<StatusNotice tone="error">This book changed since you opened the page. The saved version is up to date here now. Check your details, then send them again.</StatusNotice>:result&&<StatusNotice tone="error">That did not work. Your details are still here. Try again.</StatusNotice>}
  {listed&&<section aria-label="Saved book" className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-4">
   <div className="flex min-w-0 items-start gap-2"><div className="min-w-0 flex-1"><h2 className="text-base font-semibold wrap-anywhere"><bdi>{state.title}</bdi></h2><p className="text-sm text-fg-secondary wrap-anywhere"><bdi>{state.authorName}</bdi></p></div>
    <div className="-me-2 -mt-2 flex shrink-0">{state.enabled&&!form&&<button type="button" aria-label="Edit book" title="Edit book" disabled={pending} className={actionButtonClass("quiet",true)} onClick={()=>{setResult(null);setDraft({url:state.url!,title:state.title!,authorName:state.authorName!,blurb:state.blurb!,showcase:state.showcaseRequested});}}><Pencil aria-hidden="true" strokeWidth={1.5} className="size-5"/></button>}
     <button type="button" aria-label="Remove book" title="Remove book" disabled={pending} className={actionButtonClass("quiet",true)} onClick={()=>void remove()}><Trash2 aria-hidden="true" strokeWidth={1.5} className="size-5"/></button></div></div>
   {state.blurb&&<p dir="auto" className="text-sm leading-relaxed wrap-anywhere">{state.blurb}</p>}
   <p dir="ltr" className="text-sm wrap-anywhere">{state.url}</p>
   <div className="flex flex-wrap gap-2"><span className={infoPillClass}>{!state.enabled?"Paused, not shown":state.reviewed?"Public":state.declinedReason?"Changes requested":"In review"}</span>{state.showcaseRequested&&<span className={infoPillClass}>Published books page</span>}</div>
   {state.declinedReason&&<StatusNotice tone="error"><span>Review feedback: {state.declinedReason}</span></StatusNotice>}
  </section>}
  {state.enabled&&!state.published&&<p className="rounded-2xl bg-md-surface-container p-4 text-sm">Your project needs a public page before you can add its book. <Link href={`${path}#project-publication`} className="text-md-primary underline underline-offset-4">Open project visibility</Link></p>}
  {form&&<form className="grid min-w-0 gap-4" onSubmit={event=>{event.preventDefault();void send();}}><FormLock pending={pending}>
   <Field label="Amazon link" helpId="book-link" help={link?`Readers will open ${link}`:"The book’s page on amazon.com"} error={badLink?"Use a full link to the book’s page on amazon.com. Short links and other stores do not work.":undefined}><input type="url" inputMode="url" dir="ltr" autoComplete="off" required maxLength={PUBLISHED_BOOK_URL_MAX} aria-invalid={badLink||undefined} aria-describedby="book-link" className={inputClass} value={form.url} onBlur={()=>setLeft(true)} onChange={event=>{setLeft(false);change({url:event.target.value});}}/></Field>
   <Field label="Title"><input dir="auto" autoComplete="off" required maxLength={200} className={inputClass} value={form.title} onChange={event=>change({title:event.target.value})}/></Field>
   <Field label="Author name"><input dir="auto" autoComplete="off" required maxLength={160} className={inputClass} value={form.authorName} onChange={event=>change({authorName:event.target.value})}/></Field>
   <Field label="Description (optional)"><textarea dir="auto" rows={4} maxLength={600} className={inputClass+" resize-y rounded-xl"} value={form.blurb} onChange={event=>change({blurb:event.target.value})}/></Field>
   <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm"><input type="checkbox" className="size-5 shrink-0" checked={form.showcase} onChange={event=>change({showcase:event.target.checked})}/><span>Also show it on the Published books page</span></label>
   {state.reviewed&&<p className="text-[13px] leading-5 text-fg-secondary">Sending changes takes the public version down until they are reviewed.</p>}
   <div className="flex flex-wrap justify-end gap-2">{listed&&<button type="button" className={actionButtonClass("quiet")} onClick={()=>{setDraft(null);setResult(null);}}>Cancel</button>}<button type="submit" className={actionButtonClass("primary")} disabled={!input||unchanged} aria-busy={pending}><ButtonProgress pending={pending}>Send for review</ButtonProgress></button></div>
  </FormLock></form>}
  {confirmationDialog}
 </>;
}
