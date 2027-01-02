"use client";

import { WritingScopeNotice } from "@/app/components/writing-scope-notice";
import { ReplyContext, ReplySections, ResolvedPill, revealReply, unresolveConfirmation } from "@/app/components/reply-sections";
import { pageTitleClass } from "@/app/components/page-header";
import { AddAction } from "@/app/components/action-button";
import {IdentityCardTrigger,IdentityMentionText} from "@/app/components/identity-card-provider";
import {ProfileAvatar} from "@/app/components/profile-avatar";
import { PageBackLink, pageBackTitleRowClass } from "@/app/components/page-back-link";

import { useEffect, useId, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check,MessageSquarePlus, Pencil, PencilLine, Reply, Trash2, X } from "lucide-react";
import { accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { StatusNotice } from "@/app/components/status-notice";
import { showActionToast } from "@/app/components/action-toast";
import { ReplyFormHome, ReplySlot } from "@/app/components/reply-slot";
import { MentionTextarea } from "../mention-textarea";
import {articleCharacterCount,LEGACY_ARTICLE_LIMIT} from "@/lib/article-length";
import { IntroEditor, type SearchArticles } from "./intro-editor";
import type { ProjectSources } from "@/app/components/citation-insert";
import { partitionReplyResolution } from "@/lib/reply-branch-resolution";
import {parseMentionTargets,type MentionTarget} from "@/lib/personal-review";
import type { Article, Note } from "./data";
import type { IntroNode } from "@/lib/chapter-intro-document";

type Result = {error?:string;href?:string;sent?:true};
type Save = (data:FormData)=>Promise<Result>;
function NoteForm({save, parent, quote, done, targetLabel, onCancelTarget, onPendingChange,candidates,scopeId}: {save:Save; parent?:number; quote?:string; done?:()=>void;targetLabel?:string;onCancelTarget?:()=>void;onPendingChange?:(pending:boolean)=>void;candidates?:readonly MentionTarget[];scopeId:string}) {
  const router=useRouter();
  const [error,setError]=useState("");
  const [pending, start]=useTransition();
  useEffect(()=>onPendingChange?.(pending),[pending,onPendingChange]);
  useEffect(()=>()=>onPendingChange?.(false),[onPendingChange]);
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
  return <form onSubmit={submit} className="grid scroll-mt-20 scroll-mb-20 gap-2">
    {parent && <input type="hidden" name="parent" value={parent}/>}
    {targetLabel&&<div className="flex min-w-0 items-center gap-2 rounded-xl bg-md-surface-container px-2">
      <Reply aria-hidden="true" className="size-4 shrink-0 text-fg-secondary"/><p role="status" className="min-w-0 flex-1 wrap-anywhere text-xs text-fg-secondary">Replying to {targetLabel}</p>
      <button type="button" aria-label="Cancel article reply target" title="Cancel reply target" disabled={pending} onClick={onCancelTarget} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-focus-ring"><X aria-hidden="true" className="size-4"/></button>
    </div>}
    {quote && <><blockquote className="border-s-2 border-border-control ps-3 text-sm">{quote}</blockquote><input type="hidden" name="quote" value={quote}/></>}
    {candidates?<MentionTextarea label={parent?"Reply":"Discussion note"} name="body" rows={3} candidates={candidates} disabled={pending} allowMentions={!!parent} descriptionId={scopeId}/>:<label className="grid gap-1 text-sm">{parent ? "Reply" : "Discussion note"}
      <textarea className={accountControlClass} name="body" rows={3} maxLength={4000} required disabled={pending} aria-describedby={scopeId}/>
    </label>}
    <button className={`${accountSecondaryButtonClass} w-fit disabled:cursor-wait`} disabled={pending} aria-busy={pending || undefined}>{parent?"Post reply":"Add note"}</button>
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
  </form>;
}

export function IntroArticle({article, projectId, children, notes, me, save, remove, addNote, initialEdit=false, backHref,backLabel="Back to articles",focusNote, manager=false,threaded=false,resolveNote,canResolveAny=false,canResolveOwn=false,articleMentions=false,replyAvailability=null,mentionAliases=[],planLimit=LEGACY_ARTICLE_LIMIT,sources,searchArticles,suggest,suggestions}: {
  /** For a member who cannot change the article: the same editor, sent to its editors as a suggestion. */
  suggest?:{title:string;document:IntroNode;save:Save};suggestions?:ReactNode;
  sources?:ProjectSources;searchArticles?:SearchArticles; projectId:number; planLimit?:number; initialEdit?:boolean; backHref?:string;backLabel?:string;focusNote?:number; manager?:boolean; threaded?:boolean;resolveNote?:Save;canResolveAny?:boolean;canResolveOwn?:boolean;articleMentions?:boolean;replyAvailability?:readonly string[]|null;mentionAliases?:readonly MentionTarget[];article: Article; children:ReactNode; notes:Note[]; me:string; save?:Save; remove?:()=>Promise<Result>; addNote?:Save;

}) {
  const router=useRouter();
  const [edit,setEdit]=useState(initialEdit);
  const [suggesting,setSuggesting]=useState<typeof suggest>();
  const suggestTrigger=useRef<HTMLButtonElement>(null);
  function closeSuggestion(){setSuggesting(undefined);requestAnimationFrame(()=>suggestTrigger.current?.focus({preventScroll:true}));}
  const [error,setError]=useState("");
  const [pending,start]=useTransition();
  const [quote,setQuote]=useState("");
  const content=useRef<HTMLElement>(null);
  const pointerQuote=useRef<string | null>(null);
  const [writing,setWriting]=useState(false);
  const [replyTarget,setReplyTarget]=useState<{id:number;label:string}|null>(null);
  const scopeId=useId();
  const [notePending,setNotePending]=useState(false);
  const notePane=useRef<HTMLElement>(null);
  const formHome=useRef<HTMLDivElement>(null),formPlace=useRef<HTMLDivElement>(null),replyTrigger=useRef<HTMLElement|null>(null);
  const {confirm,confirmationDialog}=useActionConfirmation();
  const deleting=useRef(false);
  useEffect(()=>{
    if(!focusNote||edit)return;
    let frame=0,tries=0;const show=()=>{const target=document.getElementById(`article-note-${focusNote}`);if(target&&!revealReply(target)&&tries++<60){frame=requestAnimationFrame(show);return;}target?.focus({preventScroll:true});target?.scrollIntoView({block:"center",behavior:"instant"});};
    frame=requestAnimationFrame(show);
    return ()=>cancelAnimationFrame(frame);
  },[focusNote,edit]);
  function selectedQuote() {
    const selection=window.getSelection();
    return selection?.anchorNode && selection.focusNode && content.current?.contains(selection.anchorNode)
      && content.current.contains(selection.focusNode) ? selection.toString().trim().slice(0,400) : "";
  }
  function startNote() {
    if(notePending)return;
    setReplyTarget(null);
    setQuote(pointerQuote.current ?? selectedQuote());
    pointerQuote.current=null;
    setWriting(true);
    requestAnimationFrame(()=>notePane.current?.scrollIntoView({block:"nearest"}));
  }
  async function erase(trigger:HTMLElement) {
    if(!remove||pending||notePending||deleting.current)return;
    deleting.current=true;
    const accepted=await confirm({title:"Delete this article?",description:"This permanently deletes the article and its project discussion notes. You cannot undo this action.",action:"Delete article",destructive:true},trigger);
    if(!accepted){deleting.current=false;return;}
    start(async()=>{
      try{
        const result=await remove();
        if(result.href){showActionToast("Article deleted.");router.push(result.href);router.refresh();}
        else setError(result.error??"The article could not be deleted.");
      }catch{setError("The article could not be deleted.");}
      finally{deleting.current=false;}
    });
  }
  if(edit && save)return <>{backHref && <div className={pageBackTitleRowClass}>
    <PageBackLink href={backHref} label={backLabel} guarded={manager}/><h1 className={pageTitleClass}>Edit article</h1>
  </div>}<IntroEditor sources={sources} searchArticles={searchArticles} draftScope={{accountId:me,projectId,entryId:article.id,newTarget:null}} title={article.title??""} hideTitle={article.hide_title} document={article.body_doc??undefined} planLimit={planLimit} savedCount={articleCharacterCount(article.body)} revision={article.updated_at} entry={article.id} save={save} onSaved={()=>setEdit(false)} onCancel={()=>{if(manager&&backHref)router.push(backHref);else setEdit(false);}}/></>;
  if(suggesting)return <><h1 className={pageTitleClass}>Suggest an edit</h1>
    <IntroEditor suggestion draftScope={{accountId:me,projectId,entryId:article.id,newTarget:null}} title={suggesting.title} document={suggesting.document} planLimit={planLimit} savedCount={articleCharacterCount(article.body)} revision={article.updated_at} entry={article.id} save={suggesting.save} onSaved={closeSuggestion} onCancel={closeSuggestion}/></>;
  const rows=notes.map(note=>({...note,discussionId:article.id,parentId:note.parent_id,rootId:note.thread_root_id??note.parent_id,createdAt:note.created_at,resolvedAt:note.resolved_at??null}));
  const {unresolved:groups,resolved}=partitionReplyResolution(article.id,rows);
  const settled=resolved.reduce((total,branch)=>total+1+branch.replies.length,0);
  const byId=new Map(notes.map(note=>[note.id,note]));
  const replyAllowed=(note:Note)=>!note.author_id||replyAvailability===null||replyAvailability.includes(note.author_id);
  const alias=(note:Note)=>mentionAliases.find(x=>x.user_id===note.author_id)?.label??"Project member";
  const author=(note:Note)=>mentionAliases.find(x=>x.user_id===note.author_id)?.display_name??(note.author_id===me?"You":alias(note));
  const style=(note:Note)=>mentionAliases.find(x=>x.user_id===note.author_id)?.avatar_look;
  function focusNoteComposer(){requestAnimationFrame(()=>{const input=notePane.current?.querySelector<HTMLTextAreaElement>("textarea[name=body]");input?.focus({preventScroll:true});input?.form?.scrollIntoView({block:"nearest",behavior:"instant"});});}
  function startReply(note:Note,trigger:HTMLElement){
    if(notePending||!replyAllowed(note))return;
    replyTrigger.current=trigger;setReplyTarget({id:note.id,label:alias(note)});setQuote("");setWriting(true);focusNoteComposer();
  }
  function focusReplyTrigger(){requestAnimationFrame(()=>{if(replyTrigger.current?.isConnected)replyTrigger.current.focus({preventScroll:true});});}
  function cancelTarget(){setReplyTarget(null);focusReplyTrigger();}
  function closeComposer(){if(replyTarget)focusReplyTrigger();setNotePending(false);setReplyTarget(null);setQuote("");setWriting(false);}
  function updateResolution(note:Note){if(!resolveNote||pending||notePending)return;const form=new FormData();form.set("note",String(note.id));form.set("resolution",note.resolved_at?"reopen":"resolve");setError("");start(async()=>{try{const result=await resolveNote(form);if(result.error)setError(result.error);else{showActionToast(note.resolved_at?"Marked as unresolved.":"Marked as resolved.");router.refresh();}}catch{setError("The resolution could not be saved.");}});}
  async function unresolve(note:Note,trigger:HTMLElement){if(await confirm(unresolveConfirmation,trigger))updateResolution(note);}
  const renderThreadNote=(note:Note,nested=false,inherited=false)=>{
    const parent=note.parent_id===null?null:byId.get(note.parent_id);
    const root=byId.get(note.thread_root_id??note.id);
    const canResolve=resolveNote&&!inherited&&(canResolveAny||(canResolveOwn&&root?.author_id===me));
    const effectivelyResolved=Boolean(note.resolved_at)||inherited;
    return <div key={note.id} id={`article-note-${note.id}`} data-article-note={note.id} data-nested-note={nested?"true":undefined} tabIndex={-1} className={`grid min-w-0 gap-1 ${nested?"ms-4 border-s border-border-subtle ps-3":""}`}>
      {note.quote&&<blockquote className="border-s-2 border-border-control ps-3 text-sm">{note.quote}</blockquote>}
      <div className="flex min-w-0 items-center justify-between gap-2"><span className="min-w-0 wrap-anywhere text-xs font-medium text-fg-secondary"><ProfileAvatar style={style(note)} className="inline-flex size-6 me-2"/><IdentityCardTrigger username={alias(note)}>{author(note)}</IdentityCardTrigger></span>
        <div className="flex shrink-0 items-center">

        {addNote&&!effectivelyResolved&&(threaded||note.parent_id===null)&&replyAllowed(note)&&<button type="button" aria-label={`Reply to ${alias(note)}`} title={`Reply to ${alias(note)}`} disabled={notePending} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring" onClick={event=>startReply(note,event.currentTarget)}><Reply aria-hidden="true" className="size-4"/></button>}
        {note.resolved_at&&!inherited?<ResolvedPill button={Boolean(canResolve)} type="button" disabled={pending||notePending} onClick={event=>void unresolve(note,event.currentTarget)}/>
          :canResolve?<button type="button" aria-label="Resolve reply" title="Resolve reply" disabled={pending||notePending} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring" onClick={()=>updateResolution(note)}><Check aria-hidden="true" className="size-4"/></button>:null}
        </div>
      </div>
      {nested&&<p className="text-xs wrap-anywhere text-fg-secondary">Reply to {parent?<IdentityCardTrigger inline username={alias(parent)}>{alias(parent)}</IdentityCardTrigger>:"unavailable reply"}</p>}
      <p className="whitespace-pre-wrap wrap-anywhere text-sm"><IdentityMentionText body={note.body} candidates={mentionAliases} stored={parseMentionTargets(note.mention_targets)??[]}/></p>
      <ReplySlot home={formHome} form={formPlace} active={replyTarget?.id===note.id} className={nested?"":"ms-4 border-s border-border-subtle ps-3"}/>
    </div>;
  };
  return <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,0.55fr)]">
    <div className="grid min-w-0 content-start gap-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className={backHref ? pageBackTitleRowClass : "min-w-0"}>
          {backHref && <PageBackLink href={backHref} label={backLabel} />}
          <h1 className={pageTitleClass}>{article.title || "Untitled article"}</h1>
        </div>
        <div className="flex gap-1">
          {suggest && <button ref={suggestTrigger} type="button" className={accountSecondaryButtonClass} title="Suggest an edit" aria-label="Suggest an edit" onClick={()=>setSuggesting(suggest)}><PencilLine aria-hidden="true" className="size-4"/></button>}
          {save && <button type="button" className={accountSecondaryButtonClass} title="Edit article" aria-label="Edit article" onClick={()=>setEdit(true)}><Pencil aria-hidden="true" className="size-4"/></button>}
          {remove && <button type="button" className={`${accountSecondaryButtonClass} disabled:cursor-wait`} title="Delete article" aria-label="Delete article" disabled={pending||notePending} aria-busy={pending || undefined} onClick={e=>void erase(e.currentTarget)}><Trash2 aria-hidden="true" className="size-4"/></button>}
        </div>
      </header>
      {error && <StatusNotice tone="error">{error}</StatusNotice>}
      {suggestions}
      <article ref={content} className="space-y-3 leading-relaxed [overflow-wrap:anywhere]">{children}</article>
    </div>
    <aside ref={notePane} aria-label="Project discussion" aria-describedby={scopeId} className="grid min-w-0 content-start gap-4 rounded-2xl bg-md-surface-container p-4">
      <h2 className="font-semibold">Project discussion</h2>
      <WritingScopeNotice kind="discussion" id={scopeId}/>{addNote&&<p className="text-xs text-fg-secondary">Select a passage to attach it to a note.</p>}
      {addNote && <AddAction label="New note" icon={MessageSquarePlus} className="w-fit" disabled={notePending} onPointerDown={()=>{pointerQuote.current=selectedQuote();}} onMouseDown={e=>e.preventDefault()} onClick={startNote}/>}
      {addNote && <ReplyFormHome home={formHome} form={formPlace}>{writing && <NoteForm scopeId={scopeId} save={addNote} candidates={articleMentions?mentionAliases.filter(m=>m.user_id!==me):undefined} quote={replyTarget?undefined:quote} parent={replyTarget?.id} targetLabel={replyTarget?.label} onCancelTarget={cancelTarget} onPendingChange={setNotePending} done={closeComposer}/>}</ReplyFormHome>}
      <ReplySections noun={["note","notes"]} count={notes.length-settled} resolvedCount={settled} open={<div className="grid gap-4 pt-2">{groups.map(group=><section key={group.rootId} data-article-thread-root={group.rootId} className="grid min-w-0 gap-2 rounded-xl bg-canvas p-3">
        {group.root?renderThreadNote(group.root):<p className="text-xs text-fg-secondary">Original note unavailable</p>}
        {group.replies.map(note=>renderThreadNote(note,true))}
      </section>)}</div>}
        resolved={<ul aria-label="Resolved notes" className="grid gap-2 pt-2">{resolved.map(branch=><li key={branch.anchor.id} data-resolved-reply-branch={branch.anchor.id} className="grid gap-2 rounded-xl bg-canvas p-3"><ReplyContext body={byId.get(branch.anchor.parent_id??-1)?.body}/>{renderThreadNote(branch.anchor,branch.anchor.parent_id!==null)}{branch.replies.map(note=>renderThreadNote(note,true,true))}</li>)}</ul>} />
    </aside>
    {confirmationDialog}
  </div>;
}
