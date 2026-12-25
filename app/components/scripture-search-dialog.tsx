"use client";

import { BookOpen, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { dialogSurfaceClass } from "./dialog-surface";
import { GuardedWorkspaceLink } from "./guarded-workspace-link";
import { useEffect, useId, useRef, useState } from "react";
import { ALL_BOOKS, NT_BOOKS, TANAKH_BOOKS } from "@/scripts/catalog";
import { EXPANSION_COLLECTIONS } from "@/data/scripture-collections";
import { hebrewBibleName, readerBookName, type ReaderNaming } from "@/lib/reader-names";
import { canSearchScripture, scripturePageSize, scriptureSearchLanguage, type ScriptureCorpus } from "@/lib/scripture-search";
import { type SearchHit } from "@/lib/site-search";
import { type ChapterIndex } from "@/lib/reader-navigation";
import { SelectMenu } from "./select-menu";
import { Skeleton } from "./skeleton";

const button = "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-medium text-md-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-50 aria-disabled:opacity-50";
const hebrewBooks = new Set(TANAKH_BOOKS.map(book=>book.slug));
type Result = {results:SearchHit[];total:number;page:number};
export function ScriptureSearchDialog({initialQuery,project,naming,chapters,onClose,onNavigate}:{initialQuery:string;project?:string;naming:ReaderNaming;chapters:ChapterIndex;onClose:()=>void;onNavigate:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null), heading=useRef<HTMLHeadingElement>(null), list=useRef<HTMLDivElement>(null);
  const id=useId();
  const [draft,setDraft]=useState(initialQuery),[query,setQuery]=useState(initialQuery),[corpus,setCorpus]=useState<ScriptureCorpus>("all"),[book,setBook]=useState(""),[page,setPage]=useState(1),[retry,setRetry]=useState(0);
  const [response,setResponse]=useState<{key:string;scope:string;data?:Result;error?:string}|null>(null);
  const scope=JSON.stringify([query,project,corpus,book]);
  const key=JSON.stringify([scope,page,retry]);
  const current=response?.key===key?response:null;
  const language=scriptureSearchLanguage(query);
  const ntBooks = new Set(NT_BOOKS.map(book=>book.slug));
  const books=ALL_BOOKS.filter(b=>chapters[b.slug]?.length && (corpus==="all" || (corpus==="tanakh" && hebrewBooks.has(b.slug)) || (corpus==="nt" && ntBooks.has(b.slug)) || EXPANSION_COLLECTIONS.some(collection=>collection.id===corpus && collection.books.some(book=>book.slug===b.slug))));
  const scopeData=response?.scope===scope?response.data:undefined;
  const pages=scopeData?Math.max(1,Math.ceil(scopeData.total/scripturePageSize)):1;
  useEffect(()=>{const el=dialog.current;if(!el)return;el.showModal();heading.current?.focus({preventScroll:true});return()=>{if(el.open)el.close();};},[]);
  useEffect(()=>{
    const controller=new AbortController();
    const load=async()=>{
      try {
        const res=await fetch("/api/search",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({q:query,type:"verse",project,scripture:{corpus,book,page}}),cache:"no-store",signal:controller.signal});
        if(res.status===403){if(!controller.signal.aborted)setResponse({key,scope,error:"You no longer have access to this project. Close search and select an available project."});return;}
        if(!res.ok)throw new Error("Search unavailable");
        const data=await res.json() as Result;
        if(!Array.isArray(data.results)||!Number.isSafeInteger(data.total)||data.total<0||data.page!==page||data.results.length>scripturePageSize)throw new Error("Invalid search response");
        if(!controller.signal.aborted)setResponse({key,scope,data});
      }catch{if(!controller.signal.aborted)setResponse({key,scope,error:"Scripture search is temporarily unavailable."});}
    };
    if(canSearchScripture(query))void load();
    return()=>controller.abort();
  },[key,scope,query,project,corpus,book,page]);
  function changePage(next:number){setPage(next);list.current?.scrollTo({top:0});}
  const resultText=current?.data?`${current.data.total.toLocaleString()} ${current.data.total===1?"result":"results"}`:"";
  return <dialog ref={dialog} aria-labelledby={id} className={dialogSurfaceClass+" fixed inset-0 m-auto max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-3xl overflow-hidden sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100%-2rem)]"} onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
    <div className="flex max-h-[calc(100dvh-1rem)] min-w-0 flex-col gap-2 p-3 sm:max-h-[calc(100dvh-2rem)] sm:p-5">
      <header className="flex items-center justify-between gap-2"><h2 ref={heading} tabIndex={-1} id={id} className="flex min-w-0 items-center gap-2 text-lg font-semibold outline-none sm:text-xl"><BookOpen className="size-5 shrink-0 text-fg-secondary" aria-hidden="true"/> Search Scripture</h2><button type="button" className={button} aria-label="Close Scripture search" onClick={onClose}><X className="size-5" aria-hidden="true"/></button></header>
      <p className="text-xs text-fg-secondary">Search the published Scripture text in English, Hebrew, Greek or Arabic. {project?"Results open in your project; private writing is not searched here.":"Results open in the public reader."}</p>
      <form className="flex min-w-0 items-center rounded-full border border-border-control bg-surface focus-within:ring-1 focus-within:ring-focus-ring" onSubmit={event=>{event.preventDefault();if(canSearchScripture(draft.trim())){setQuery(draft.trim());setPage(1);setRetry(n=>n+1);list.current?.scrollTo({top:0});}}}>
        <input aria-label="Scripture text" dir="auto" value={draft} maxLength={120} autoComplete="off" spellCheck={false} enterKeyHint="search" onChange={event=>setDraft(event.target.value)} className="min-h-11 min-w-0 flex-1 rounded-full bg-transparent px-3 text-base outline-none"/>
        <button type="submit" className={button} disabled={!canSearchScripture(draft.trim())} aria-label="Search text"><Search className="size-5" aria-hidden="true"/></button>
      </form>
      <div className="grid min-w-0 grid-cols-2 gap-2">
        <SelectMenu quiet label="Scripture collection" value={corpus} options={[{value:"all",label:"All books"},{value:"tanakh",label:hebrewBibleName(naming)},{value:"nt",label:"New Testament"},...EXPANSION_COLLECTIONS.filter(collection=>collection.books.some(book=>chapters[book.slug]?.length)).map(collection=>({value:collection.id,label:collection.pickerTitle}))]} onChange={next=>{setCorpus(next);setBook("");changePage(1);}} fullWidth/>
        <SelectMenu quiet label="Filter by book" value={book} options={[{value:"",label:"Any book"},...books.map(b=>({value:b.slug,label:readerBookName(naming,b.slug,b.title)}))]} onChange={next=>{setBook(next);changePage(1);}} fullWidth/>
      </div>
      <div role="status" className="min-h-5 text-xs text-fg-secondary">{!current?"Searching…":current.error?"Search unavailable":resultText}</div>
      <div ref={list} aria-busy={!current} aria-label="Scripture text results" className="dx-scroll min-h-24 min-w-0 flex-1 overflow-y-auto overscroll-contain">
        {!current ? <div aria-hidden="true" className="grid gap-4 py-2">{Array.from({length:4},(_,index)=><div key={index} className="grid gap-2"><Skeleton className="h-4 w-28"/><Skeleton className="h-4 w-full"/><Skeleton className="h-4 w-2/3"/></div>)}</div> : current.error ? <div className="grid gap-2 p-3"><p role="alert" className="text-sm">{current.error}</p><button type="button" onClick={()=>setRetry(n=>n+1)} className={button}>Retry search</button></div> : current.data?.results.length ? <ul className="divide-y divide-border-subtle">{current.data.results.map(hit=><li key={hit.href}><GuardedWorkspaceLink href={hit.href} onNavigate={onNavigate} prefetch={false} className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg p-2 text-start hover:bg-md-surface-high focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring"><span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-md-primary">{readerBookName(naming,hit.book??"",hit.title)} {hit.displayReference??`${hit.chapter}:${hit.verse}`}</span><span dir="auto" lang={language==="hbo"?"he":language} className={`mt-1 block whitespace-pre-wrap break-words text-base leading-relaxed ${language==="hbo"?"font-hebrew":language==="grc"?"font-greek":language==="ar"?"scripture-ar":""}`}>{hit.detail}</span></span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/></GuardedWorkspaceLink></li>)}</ul> : <p className="p-3 text-sm text-fg-secondary">No matching verses. Try another phrase or a different book.</p>}
      </div>
      {scopeData && (page>1||pages>1) && <nav aria-label="Search results pages" className="flex shrink-0 items-center justify-between gap-2 border-t border-border-subtle pt-2"><button type="button" className={button} aria-disabled={!current||page<=1} onClick={()=>{if(current&&page>1)changePage(page-1);}} aria-label="Previous results page"><ChevronLeft className="size-5 rtl:rotate-180" aria-hidden="true"/> Previous</button><span className="text-xs text-fg-secondary">{page} / {pages}</span><button type="button" className={button} aria-disabled={!current||page>=pages} onClick={()=>{if(current&&page<pages)changePage(page+1);}} aria-label="Next results page">Next <ChevronRight className="size-5 rtl:rotate-180" aria-hidden="true"/></button></nav>}
    </div>
  </dialog>;
}
