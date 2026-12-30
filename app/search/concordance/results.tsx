"use client";
import {publicWritingSignup} from "@/lib/public-writing-return";
import { PublicVerseLink } from "@/app/components/public-verse-link";
import { EmptyState } from "@/app/components/empty-state";
import { PageHeader } from "@/app/components/page-header";
import { pageFrame } from "@/app/components/page-frame";

import { SearchField } from "@/app/components/search-field";
import {useEffect,useRef,useState,useTransition} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {ChevronLeft,ChevronRight} from "lucide-react";
import {Skeleton} from "@/app/components/skeleton";
import {actionButtonClass} from "@/app/components/action-button";
import {StatusNotice} from "@/app/components/status-notice";
import {normalizeStrongId,strongConcordanceHref} from "@/lib/strongs-lookup";
import {readerBookName,type ReaderNaming} from "@/lib/reader-names";
import type {StrongConcordancePage,StrongLexicalSearchResult} from "@/lib/strong-concordance";
import {normalizeStrongTextQuery} from "@/lib/strongs-search-normalization";

const button=actionButtonClass("tonal");
export function ConcordanceSearch({initialId,naming,signedIn=true}:{initialId:string|null;naming:ReaderNaming;signedIn?:boolean}){
 const router=useRouter();const [navigating,startNavigation]=useTransition();
 const [query,setQuery]=useState(initialId??"");
 const [error,setError]=useState(false);
 const [lexical,setLexical]=useState<{query:string;state:"pending"|"failed"|"ready";result?:StrongLexicalSearchResult}|null>(null);
 const lexicalRequest=useRef<AbortController|null>(null);
 useEffect(()=>()=>lexicalRequest.current?.abort(),[]);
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
 function lookupText(text:string){
  lexicalRequest.current?.abort();
  const controller=new AbortController();lexicalRequest.current=controller;
  setLexical({query:text,state:"pending"});
  void (async()=>{
   try{
    const res=await fetch("/api/search/strongs-lexicon",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({query:text}),signal:controller.signal,cache:"no-store"});
    if(!res.ok)throw Error("Search unavailable");
    const result=await res.json() as StrongLexicalSearchResult;
    if(result.query!==text||!Array.isArray(result.matches)||!Number.isSafeInteger(result.total)||result.total<result.matches.length)throw Error("Invalid results");
    if(!controller.signal.aborted)setLexical({query:text,state:"ready",result});
   }catch{if(!controller.signal.aborted)setLexical({query:text,state:"failed"});}
  })();
 }
 function submit(event:React.FormEvent){
  event.preventDefault();
  const id=normalizeStrongId(query),href=strongConcordanceHref(id);
  if(id&&href){
   lexicalRequest.current?.abort();setLexical(null);setError(false);setQuery(id);
   if(id===initialId){setTrail([0]);setAttempt(n=>n+1);}else startNavigation(()=>router.push(href));
   return;
  }
  const text=normalizeStrongTextQuery(query);
  if(!text){setError(true);return;}
  setError(false);setQuery(text);lookupText(text);
 }
 const result=current?.result;
 return <main className={pageFrame()}>
  <PageHeader title="Strong’s concordance" back={{href:"/research/resources",label:"Back to Resources"}}/>
  <form onSubmit={submit} className="grid min-w-0 gap-2" role="search" aria-label="Strong’s concordance">
   <SearchField name="strongId" label="Strong’s number, definition, transliteration or Hebrew or Greek spelling" placeholder="e.g. H7225, logos, faith" value={query} maxLength={80} aria-invalid={error||undefined} onChange={e=>{setQuery(e.target.value);setError(false);}} pending={navigating||lexical?.state==="pending"||!lexical&&!!initialId&&!current}/>
   <p className="px-1 text-xs leading-5 text-fg-secondary">Search by number, definition, transliteration, or Hebrew or Greek spelling.</p>
  </form>
  {error&&<StatusNotice tone="error">Enter a Strong’s number, a word in Hebrew or Greek, a transliteration, or a definition.</StatusNotice>}
  {lexical?.state==="pending"&&<div aria-busy="true" className="grid gap-2"><Skeleton className="h-24 w-full"/><Skeleton className="h-24 w-full"/></div>}
  {lexical?.state==="failed"&&<section className="grid gap-2"><StatusNotice tone="warning">Lexical search is unavailable. Try again when connected.</StatusNotice><button className={button+" w-fit"} type="button" onClick={()=>lookupText(lexical.query)}>Try again</button></section>}
  {lexical?.state==="ready"&&lexical.result&&<section className="grid min-w-0 gap-2" aria-label="Lexical search results">
   <h2 className="font-medium">Best matches</h2>
   <p role="status" className="text-sm text-fg-secondary">{lexical.result.total===0?"No matches":lexical.result.total>lexical.result.matches.length?`Showing ${lexical.result.matches.length} of ${lexical.result.total} matches. Refine your search for more specific results.`:`${lexical.result.total} ${lexical.result.total===1?"match":"matches"}`}</p>
   {!lexical.result.matches.length?<EmptyState>Try another spelling, transliteration or definition.</EmptyState>:<ul className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">
   {lexical.result.matches.map(match=><li key={match.id}><Link href={strongConcordanceHref(match.id)??"/search/concordance"} prefetch={false} className="grid min-h-11 min-w-0 gap-1 rounded-xl p-3 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">
    <span className="flex min-w-0 flex-wrap items-center justify-between gap-2"><span className="min-w-0 wrap-anywhere"><bdi lang={match.language} dir={match.language==="he"?"rtl":"ltr"} className={match.language==="he"?"font-hebrew text-lg font-medium":"font-greek text-lg font-medium"}>{match.lemma}</bdi><span className="ms-2 text-xs text-fg-secondary">{match.id} · {match.language==="he"?"Hebrew / Aramaic":"Greek"}</span></span><ChevronRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden="true"/></span>
    {match.transliteration&&<p className="text-xs text-fg-secondary wrap-anywhere">{match.transliteration}</p>}
    <p className="text-sm wrap-anywhere">{match.gloss}</p>
    {match.details&&<p className="text-xs text-fg-secondary wrap-anywhere">{match.language==="he"?"Usage":"Definition"}: {match.details}</p>}
    <span className="text-xs text-fg-secondary">{({lemma:"Spelling",form:"Attested word form",transliteration:"Transliteration",definition:"Definition"})[match.matchedBy]}</span>
   </Link></li>)}</ul>}
  </section>}
  {!lexical&&initialId&&!current&&<div aria-busy="true" className="grid gap-2"><Skeleton className="h-20 w-full"/>{Array.from({length:4},(_,i)=><Skeleton key={i} className="h-24 w-full"/>)}</div>}
  {!lexical&&current&&(current.failed||!result?.indexed)&&<section className="grid gap-2"><StatusNotice tone="warning">The concordance index is unavailable. Try again when connected.</StatusNotice><div className="flex flex-wrap gap-2"><button type="button" className={button+" w-fit"} onClick={()=>setAttempt(n=>n+1)}>Try again</button>{trail.length>1&&<button type="button" className={button} onClick={()=>setTrail(t=>t.slice(0,-1))}>Previous page</button>}</div></section>}
  {!lexical&&result?.indexed&&<>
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
    {result.matches.length>0&&<ol className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">{result.matches.map(match=><li key={match.osisId}><PublicVerseLink slug={match.book} chapter={match.chapter} verse={match.verse} className="grid min-w-0 gap-2 rounded-xl p-3 focus-visible:outline-2 focus-visible:outline-focus-ring hover:bg-md-surface-high">
     <span className="flex min-w-0 items-center justify-between gap-2 font-medium text-fg-primary"><span>{readerBookName(naming,match.book,match.title)} {match.chapter}:{match.verse}</span><ChevronRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden="true"/></span>
     <p lang={match.lang} dir={match.lang==="he"?"rtl":"ltr"} className={match.lang==="he"?"scripture-he text-right":"scripture-grc"}>{match.original||"Original text unavailable."}</p>
     <p lang="en" className="text-sm leading-6">{match.translation||"Translation unavailable."}</p>
     <span className="text-xs text-fg-secondary">{match.translationTitle} · Public reader</span>
    </PublicVerseLink>{!signedIn&&<Link href={publicWritingSignup(match.book,match.chapter,match.verse)} prefetch={false} className="ms-3 inline-flex min-h-11 w-fit items-center text-xs font-medium text-fg-secondary underline underline-offset-4 focus-visible:outline-2" aria-label={`Start a free note on ${readerBookName(naming,match.book,match.title)} ${match.chapter}:${match.verse}`}>Start a free note</Link>}</li>)}</ol>}
    {(trail.length>1||result.next!==null)&&<nav className="flex flex-wrap items-center justify-between gap-2" aria-label="Concordance pages">
     <button className={button} disabled={trail.length===1} onClick={()=>setTrail(t=>t.slice(0,-1))}><ChevronLeft aria-hidden="true" className="size-4 rtl:rotate-180"/>Previous</button>
     <span className="text-sm text-fg-secondary">Page {trail.length}</span>
     <button className={button} disabled={result.next===null} onClick={()=>{if(result.next!==null)setTrail(t=>[...t,result.next!]);}}>Next<ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180"/></button>
    </nav>}
   </section>
  </>}
  <p className="text-xs text-fg-secondary">Lexicon entries and attested word forms come from Open Scriptures, MorphGNT and Dodson. Select a match to view indexed Scripture occurrences. <Link href="/legal/attributions" className="text-md-primary underline">Attributions</Link></p>
 </main>;
}
