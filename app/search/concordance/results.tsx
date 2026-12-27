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
import type {ConcordanceDictionaryEntry,ConcordanceLexicalResponse,StrongConcordancePage} from "@/lib/strong-concordance";

const button=actionButtonClass("tonal");
export function ConcordanceSearch({initialId,initialQuery,naming}:{initialId:string|null;initialQuery:string;naming:ReaderNaming}){
 const router=useRouter();const [navigating,startNavigation]=useTransition();
 const [query,setQuery]=useState(initialId??initialQuery);
 const [error,setError]=useState(false);
 const [trail,setTrail]=useState([0]);
 const [attempt,setAttempt]=useState(0);
 const cursor=trail.at(-1)??0;
 const [response,setResponse]=useState<{key:string;result:StrongConcordancePage|null;lexical:ConcordanceLexicalResponse|null;failed:boolean}|null>(null);
 const key=JSON.stringify([initialId,initialQuery,cursor,attempt]);
 const current=response?.key===key?response:null;
 useEffect(()=>{
  if(!initialId&&!initialQuery)return;
  const controller=new AbortController();
  void (async()=>{
   try{
    const res=await fetch("/api/search/concordance",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(initialId?{id:initialId,after:cursor}:{query:initialQuery}),signal:controller.signal,cache:"no-store"});
    if(!res.ok)throw Error("Search unavailable");
    const data=await res.json();
    if(initialId){
     const result=data as StrongConcordancePage;
     if(result.id!==initialId||!Array.isArray(result.matches)||!Array.isArray(result.forms))throw Error("Invalid search result");
     if(!controller.signal.aborted)setResponse({key,result,lexical:null,failed:false});
    }else{
     const lexical=data as ConcordanceLexicalResponse;
     if(lexical.query!==initialQuery||!Array.isArray(lexical.matches)||lexical.matches.length>20)throw Error("Invalid search result");
     if(!controller.signal.aborted)setResponse({key,result:null,lexical,failed:false});
    }
   }catch{if(!controller.signal.aborted)setResponse({key,result:null,lexical:null,failed:true});}
  })();
  return ()=>controller.abort();
 },[initialId,initialQuery,cursor,key]);
 function submit(event:React.FormEvent){
  event.preventDefault();
  const term=query.trim(),id=normalizeStrongId(term);
  if(!term||term.length>100||(!id&&/^[hg]\s*\d+$/i.test(term))){setError(true);return;}
  setError(false);setQuery(id??term);
  if((id&&id===initialId)||(!id&&!initialId&&term===initialQuery)){setTrail([0]);setAttempt(n=>n+1);}
  else startNavigation(()=>router.push(strongConcordanceHref(id)??"/search/concordance?q="+encodeURIComponent(term)));
 }
 const result=current?.result;
 return <main className={pageFrame()}>
  <PageHeader title="Strong’s concordance" back={{href:"/research/resources",label:"Back to Resources"}}/>
  <form onSubmit={submit} className="min-w-0" role="search" aria-label="Strong’s concordance">
   <SearchField name="strongId" label="Strong’s number, word or meaning" placeholder="Search a word, meaning or Strong’s number" value={query} maxLength={100} aria-invalid={error||undefined} onChange={e=>{setQuery(e.target.value);setError(false);}} pending={navigating||!!(initialId||initialQuery)&&!current}/>
  </form>
  {error&&<StatusNotice tone="error">Enter a word, meaning, or valid Strong’s number, such as H7225 or G2424.</StatusNotice>}
  {(initialId||initialQuery)&&!current&&<div aria-busy="true" className="grid gap-2"><Skeleton className="h-20 w-full"/>{Array.from({length:4},(_,i)=><Skeleton key={i} className="h-24 w-full"/>)}</div>}
  {initialId&&current&&(current.failed||!result?.indexed)&&<section className="grid gap-2"><StatusNotice tone="warning">The concordance index is unavailable. Try again when connected.</StatusNotice><div className="flex flex-wrap gap-2"><button type="button" className={button+" w-fit"} onClick={()=>setAttempt(n=>n+1)}>Try again</button>{trail.length>1&&<button type="button" className={button} onClick={()=>setTrail(t=>t.slice(0,-1))}>Previous page</button>}</div></section>}
  {initialQuery&&current?.failed&&<section className="grid gap-2"><StatusNotice tone="warning">Lexical search is unavailable. Try again.</StatusNotice><button type="button" className={button+" w-fit"} onClick={()=>setAttempt(n=>n+1)}>Try again</button></section>}
  {current?.lexical&&<section className="grid min-w-0 gap-3" aria-label="Lexical matches">
   <h2 className="font-medium">Matches</h2>
   <p role="status" className="text-sm text-fg-secondary">{current.lexical.matches.length?current.lexical.matches.length===20?"Showing the best 20 matches":current.lexical.matches.length+" "+(current.lexical.matches.length===1?"match":"matches"):"No matches"}</p>
   {!current.lexical.matches.length?<EmptyState>No lexical matches. Try another spelling, meaning, or Strong’s number.</EmptyState>:<ol className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">{current.lexical.matches.map((entry,i)=><li key={entry.id+entry.lemma+i}><Link href={strongConcordanceHref(entry.id)!} prefetch={false} className="grid min-w-0 gap-1 rounded-xl p-3 focus-visible:outline-2 focus-visible:outline-focus-ring hover:bg-md-surface-high">
    <span className="flex min-w-0 items-center justify-between gap-2"><span className="min-w-0 wrap-anywhere font-medium">{entry.id} · {entry.language==="he"?"Hebrew":"Greek"}</span><ChevronRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden="true"/></span>
    <p className="min-w-0 wrap-anywhere"><bdi lang={entry.language} dir={entry.language==="he"?"rtl":"ltr"} className={entry.language==="he"?"font-hebrew text-lg":"font-greek text-lg"}>{entry.lemma}</bdi>{entry.transliteration&&<span className="ms-2 text-sm text-fg-secondary wrap-anywhere">{entry.transliteration}</span>}</p>
    {entry.gloss&&<p className="text-sm wrap-anywhere">{entry.gloss}</p>}<span className="text-xs text-fg-secondary">Match: {entry.reason}</span>
   </Link></li>)}</ol>}
  </section>}
  {result?.dictionary?.length&&!result.indexed?<DictionaryDetails id={result.id} language={result.language} entries={result.dictionary}/>:null}
  {result?.indexed&&<>
   {result.dictionary?.length?<DictionaryDetails id={result.id} language={result.language} entries={result.dictionary}/>:null}
   {(!result.dictionary?.length||result.forms.length>0)&&<section className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-3 sm:p-4" aria-label="Lexicon forms">
    <h2 className="font-medium">{result.dictionary?.length?"Indexed forms":result.id+" · "+(result.language==="he"?"Hebrew Bible":"Greek New Testament")}</h2>
    {result.forms.length?<ul className="grid gap-2">{result.forms.map((form,i)=><li key={i} className="grid gap-1 border-b border-border-subtle pb-2 last:border-0 last:pb-0">
     {(form.lemma||form.root)&&<p className="text-sm">{form.lemma&&<bdi lang={result.language} dir={result.language==="he"?"rtl":"ltr"} className={result.language==="he"?"font-hebrew text-lg":"font-greek text-lg"}>{form.lemma}</bdi>}{form.root&&<span className="ms-2 text-fg-secondary">Root: <bdi lang={result.language} dir={result.language==="he"?"rtl":"ltr"}>{form.root}</bdi></span>}</p>}
     {form.gloss&&<p className="text-sm">{form.gloss}</p>}
    </li>)}</ul>:<p className="text-sm text-fg-secondary">No separate lexical form or gloss is indexed for this identifier.</p>}
   </section>}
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
  <p className="text-xs text-fg-secondary">Dictionary definitions and indexed forms come from Open Scriptures, MorphGNT and Dodson. Original forms are matched without vowels or accents; transliterations are source or derived spellings. <Link href="/legal/attributions" className="text-md-primary underline">Attributions</Link></p>
 </main>;
}

function DictionaryDetails({id,language,entries}:{id:string;language:"he"|"grc";entries:ConcordanceDictionaryEntry[]}){
 return <section className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-3 sm:p-4" aria-label="Dictionary entries">
  <h2 className="font-medium wrap-anywhere">{id} · {language==="he"?"Hebrew Bible":"Greek New Testament"}</h2>
  <ul className="grid gap-2">{entries.map((entry,i)=><li key={entry.lemma+i} className="grid min-w-0 gap-1 border-b border-border-subtle pb-2 last:border-0 last:pb-0">
   <p className="min-w-0 wrap-anywhere"><bdi lang={entry.language} dir={entry.language==="he"?"rtl":"ltr"} className={entry.language==="he"?"font-hebrew text-lg":"font-greek text-lg"}>{entry.lemma}</bdi>{entry.transliteration&&<span className="ms-2 text-sm text-fg-secondary wrap-anywhere">{entry.transliteration}</span>}</p>
   {entry.gloss&&<p className="text-sm font-medium wrap-anywhere">{entry.gloss}</p>}
   {entry.definition&&entry.definition!==entry.gloss&&<p className="text-sm leading-relaxed wrap-anywhere">{entry.definition}</p>}
  </li>)}</ul>
 </section>;
}
