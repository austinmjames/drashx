"use client";
import { EmptyState } from "@/app/components/empty-state";
import { PageHeader } from "@/app/components/page-header";
import { pageFrame } from "@/app/components/page-frame";

import { SearchField } from "@/app/components/search-field";
import {useEffect,useState,useTransition} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {ChevronLeft,ChevronRight} from "lucide-react";
import {Skeleton} from "@/app/components/skeleton";
import {actionButtonClass} from "@/app/components/action-button";
import {StatusNotice} from "@/app/components/status-notice";
import {normalizeStrongId,strongConcordanceHref} from "@/lib/strongs-lookup";
import {readerBookName,type ReaderNaming} from "@/lib/reader-names";
import type {StrongConcordancePage} from "@/lib/strong-concordance";

const button=actionButtonClass("tonal");
export function ConcordanceSearch({initialId,naming}:{initialId:string|null;naming:ReaderNaming}){
 const router=useRouter();const [navigating,startNavigation]=useTransition();
 const [query,setQuery]=useState(initialId??"");
 const [error,setError]=useState(false);
 const [trail,setTrail]=useState([0]);
 const [attempt,setAttempt]=useState(0);
 const cursor=trail.at(-1)??0;
 const [response,setResponse]=useState<{key:string;result:StrongConcordancePage|null;failed:boolean}|null>(null);
 const key=JSON.stringify([initialId,cursor,attempt]);
 const current=response?.key===key?response:null;
 useEffect(()=>{
  if(!initialId)return;
  const controller=new AbortController();
  void (async()=>{
   try{
    const res=await fetch("/api/search/concordance",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id:initialId,after:cursor}),signal:controller.signal,cache:"no-store"});
    if(!res.ok)throw Error("Search unavailable");
    const result=await res.json() as StrongConcordancePage;
    if(result.id!==initialId||!Array.isArray(result.matches)||!Array.isArray(result.forms))throw Error("Invalid search result");
    if(!controller.signal.aborted)setResponse({key,result,failed:false});
   }catch{if(!controller.signal.aborted)setResponse({key,result:null,failed:true});}
  })();
  return ()=>controller.abort();
 },[initialId,cursor,key]);
 function submit(event:React.FormEvent){
  event.preventDefault();
  const id=normalizeStrongId(query),href=strongConcordanceHref(id);
  if(!id||!href){setError(true);return;}
  setError(false);setQuery(id);
  if(id===initialId){setTrail([0]);setAttempt(n=>n+1);}else startNavigation(()=>router.push(href));
 }
 const result=current?.result;
 return <main className={pageFrame()}>
  <PageHeader title="Strong’s concordance" back={{href:"/research/resources",label:"Back to Resources"}}/>
  <form onSubmit={submit} className="min-w-0" role="search" aria-label="Strong’s concordance">
   <SearchField name="strongId" label="Strong’s number, such as H7225 or G2424" placeholder="H7225 or G2424" value={query} maxLength={64} aria-invalid={error||undefined} onChange={e=>{setQuery(e.target.value);setError(false);}} pending={navigating||!!initialId&&!current}/>
  </form>
  {error&&<StatusNotice tone="error">Enter a valid Strong’s number, such as H7225 or G2424.</StatusNotice>}
  {initialId&&!current&&<div aria-busy="true" className="grid gap-2"><Skeleton className="h-20 w-full"/>{Array.from({length:4},(_,i)=><Skeleton key={i} className="h-24 w-full"/>)}</div>}
  {current&&(current.failed||!result?.indexed)&&<section className="grid gap-2"><StatusNotice tone="warning">The concordance index is unavailable. Try again when connected.</StatusNotice><div className="flex flex-wrap gap-2"><button type="button" className={button+" w-fit"} onClick={()=>setAttempt(n=>n+1)}>Try again</button>{trail.length>1&&<button type="button" className={button} onClick={()=>setTrail(t=>t.slice(0,-1))}>Previous page</button>}</div></section>}
  {result?.indexed&&<>
   <section className="grid gap-2 rounded-2xl bg-md-surface-container p-3 sm:p-4" aria-label="Lexicon forms">
    <h2 className="font-medium">{result.id} · {result.language==="he"?"Hebrew Bible":"Greek New Testament"}</h2>
    {result.forms.length?<ul className="grid gap-2">{result.forms.map((form,i)=><li key={i} className="grid gap-1 border-b border-border-subtle pb-2 last:border-0 last:pb-0">
     {(form.lemma||form.root)&&<p className="text-sm">{form.lemma&&<bdi lang={result.language} dir={result.language==="he"?"rtl":"ltr"} className={result.language==="he"?"font-hebrew text-lg":"font-greek text-lg"}>{form.lemma}</bdi>}{form.root&&<span className="ms-2 text-fg-secondary">Root: <bdi lang={result.language} dir={result.language==="he"?"rtl":"ltr"}>{form.root}</bdi></span>}</p>}
     {form.gloss&&<p className="text-sm">{form.gloss}</p>}
    </li>)}</ul>:<p className="text-sm text-fg-secondary">No separate lexical form or gloss is indexed for this identifier.</p>}
   </section>
   <section className="grid gap-3" aria-label="Verse occurrences">
    <h2 className="font-medium">Occurrences</h2>
    <p role="status" className={result.matches.length?"text-sm text-fg-secondary":"sr-only"}>{result.matches.length} {result.matches.length===1?"verse":"verses"} on this page{result.next!==null?" · more available":""}</p>
    {!result.matches.length&&<EmptyState>No indexed verses for {result.id}.</EmptyState>}
    {result.matches.length>0&&<ol className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">{result.matches.map(match=><li key={match.osisId}><Link href={`/read/${match.book}/${match.chapter}?v=${match.verse}&resume=0`} prefetch={false} className="grid min-w-0 gap-2 rounded-xl p-3 focus-visible:outline-2 focus-visible:outline-focus-ring hover:bg-md-surface-high">
     <span className="flex min-w-0 items-center justify-between gap-2 font-medium text-fg-primary"><span>{readerBookName(naming,match.book,match.title)} {match.chapter}:{match.verse}</span><ChevronRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden="true"/></span>
     <p lang={match.lang} dir={match.lang==="he"?"rtl":"ltr"} className={match.lang==="he"?"scripture-he text-right":"scripture-grc"}>{match.original||"Original text unavailable."}</p>
     <p lang="en" className="text-sm leading-6">{match.translation||"Translation unavailable."}</p>
     <span className="text-xs text-fg-secondary">{match.translationTitle} · Public reader</span>
    </Link></li>)}</ol>}
    {(trail.length>1||result.next!==null)&&<nav className="flex flex-wrap items-center justify-between gap-2" aria-label="Concordance pages">
     <button className={button} disabled={trail.length===1} onClick={()=>setTrail(t=>t.slice(0,-1))}><ChevronLeft aria-hidden="true" className="size-4 rtl:rotate-180"/>Previous</button>
     <span className="text-sm text-fg-secondary">Page {trail.length}</span>
     <button className={button} disabled={result.next===null} onClick={()=>{if(result.next!==null)setTrail(t=>[...t,result.next!]);}}>Next<ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180"/></button>
    </nav>}
   </section>
  </>}
  <p className="text-xs text-fg-secondary">Forms and glosses come from Open Scriptures, MorphGNT and Dodson. <Link href="/legal/attributions" className="text-md-primary underline">Attributions</Link></p>
 </main>;
}
