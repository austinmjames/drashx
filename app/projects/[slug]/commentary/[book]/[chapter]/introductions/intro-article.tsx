"use client";
import { PageBackLink, pageBackTitleRowClass } from "@/app/components/page-back-link";

import { useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { MessageSquarePlus, Pencil, Trash2 } from "lucide-react";
import { accountButtonClass, accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { StatusNotice } from "@/app/components/status-notice";
import { showActionToast } from "@/app/components/action-toast";
import { confirmWorkspaceNavigation } from "@/app/components/guarded-workspace-link";
import { IntroEditor } from "./intro-editor";
import type { Article, Note } from "./data";

type Result = {error?:string;href?:string};
type Save = (data:FormData)=>Promise<Result>;
function NoteForm({save, parent, quote, done}: {save:Save; parent?:number; quote?:string; done?:()=>void}) {
  const router=useRouter();
  const [error,setError]=useState("");
  const [pending, start]=useTransition();
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setError("");
    const form=event.currentTarget;
    const values=new FormData(form);
    start(async()=>{
      try {
        const result=await save(values);
        if(result.error) setError(result.error);
        else {form.reset();done?.();showActionToast(parent?"Reply posted.":"Note added.");router.refresh();}
      } catch {setError("The note could not be saved.");}
    });
  }
  return <form onSubmit={submit} className="grid gap-2">
    {parent && <input type="hidden" name="parent" value={parent}/>}
    {quote && <><blockquote className="border-s-2 border-border-control ps-3 text-sm">{quote}</blockquote><input type="hidden" name="quote" value={quote}/></>}
    <label className="grid gap-1 text-sm">{parent ? "Reply" : "Private note"}
      <textarea className={accountControlClass} name="body" rows={3} maxLength={4000} required/>
    </label>
    <button className={`${accountSecondaryButtonClass} w-fit disabled:cursor-wait disabled:opacity-45`} disabled={pending} aria-busy={pending || undefined}>{parent?"Post reply":"Add note"}</button>
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
  </form>;
}

export function IntroArticle({article, children, notes, me, save, remove, addNote, initialEdit=false, backHref, manager=false}: {
  initialEdit?:boolean; backHref?:string; manager?:boolean; article: Article; children:ReactNode; notes:Note[]; me:string; save?:Save; remove?:()=>Promise<Result>; addNote?:Save;
}) {
  const router=useRouter();
  const [edit,setEdit]=useState(initialEdit);
  const [error,setError]=useState("");
  const [pending,start]=useTransition();
  const [quote,setQuote]=useState("");
  const content=useRef<HTMLElement>(null);
  const pointerQuote=useRef<string | null>(null);
  const [writing,setWriting]=useState(false);
  const notePane=useRef<HTMLElement>(null);
  function selectedQuote() {
    const selection=window.getSelection();
    return selection?.anchorNode && selection.focusNode && content.current?.contains(selection.anchorNode)
      && content.current.contains(selection.focusNode) ? selection.toString().trim().slice(0,400) : "";
  }
  function startNote() {
    setQuote(pointerQuote.current ?? selectedQuote());
    pointerQuote.current=null;
    setWriting(true);
    requestAnimationFrame(()=>notePane.current?.scrollIntoView({block:"nearest"}));
  }
  function erase() {
    if(!remove || !window.confirm("Delete this article and its private notes?"))return;
    start(async()=>{
      try{
        const result=await remove();
        if(result.href){showActionToast("Article deleted.");router.push(result.href);router.refresh();}
        else setError(result.error??"The article could not be deleted.");
      }catch{setError("The article could not be deleted.");}
    });
  }
  if(edit && save)return <>{backHref && <div className={pageBackTitleRowClass}>
    <PageBackLink href={backHref} label="Back to articles" guarded={manager}/><h1 className="text-3xl font-semibold">Edit article</h1>
  </div>}<IntroEditor title={article.title??""} hideTitle={article.hide_title} document={article.body_doc??undefined} save={save} onSaved={()=>setEdit(false)} onCancel={()=>{if(manager&&backHref){if(confirmWorkspaceNavigation())router.push(backHref);}else setEdit(false);}}/></>;
  const roots=notes.filter(n=>n.parent_id===null);
  return <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,0.55fr)]">
    <div className="grid min-w-0 content-start gap-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className={backHref ? pageBackTitleRowClass : "min-w-0"}>
          {backHref && <PageBackLink href={backHref} label="Back to articles" />}
          <h1 className="min-w-0 break-words text-3xl font-semibold">{article.title || "Untitled article"}</h1>
        </div>
        <div className="flex gap-1">
          {save && <button type="button" className={accountSecondaryButtonClass} title="Edit article" aria-label="Edit article" onClick={()=>setEdit(true)}><Pencil aria-hidden="true" className="size-4"/></button>}
          {remove && <button type="button" className={`${accountSecondaryButtonClass} disabled:cursor-wait disabled:opacity-45`} title="Delete article" aria-label="Delete article" disabled={pending} aria-busy={pending || undefined} onClick={erase}><Trash2 aria-hidden="true" className="size-4"/></button>}
        </div>
      </header>
      {error && <StatusNotice tone="error">{error}</StatusNotice>}
      <article ref={content} className="space-y-3 leading-relaxed [overflow-wrap:anywhere]">{children}</article>
    </div>
    <aside ref={notePane} aria-label="Private notes" className="grid min-w-0 content-start gap-4 rounded-2xl bg-md-surface-container p-4">
      <h2 className="font-semibold">Private notes</h2>
      <p className="text-sm text-fg-secondary-elevated">{addNote && "Select a passage to attach it to a note. "}Only project members can see notes and replies.</p>
      {addNote && <button type="button" className={`${accountButtonClass} w-fit`} onPointerDown={()=>{pointerQuote.current=selectedQuote();}} onMouseDown={e=>e.preventDefault()} onClick={startNote}><MessageSquarePlus aria-hidden="true" className="size-4"/> New note</button>}
      {addNote && writing && <NoteForm save={addNote} quote={quote} done={()=>setWriting(false)}/>}
      {roots.map(note=><section key={note.id} className="grid gap-3 rounded-xl bg-canvas p-3">
        {note.quote && <blockquote className="border-s-2 border-border-control ps-3 text-sm">{note.quote}</blockquote>}
        <p className="whitespace-pre-wrap break-words text-sm"><span className="block font-medium">{note.author_id===me?"You":"Project member"}</span>{note.body}</p>
        {notes.filter(n=>n.parent_id===note.id).map(reply=><p key={reply.id} className="whitespace-pre-wrap break-words border-s border-border-control ps-3 text-sm"><span className="block font-medium">{reply.author_id===me?"You":"Project member"}</span>{reply.body}</p>)}
        {addNote && <details><summary className="min-h-11 cursor-pointer py-2 text-sm">Reply to note</summary><NoteForm save={addNote} parent={note.id}/></details>}
      </section>)}
    </aside>
  </div>;
}
