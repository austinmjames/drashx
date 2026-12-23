"use client";

import {useEffect,useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {ChevronLeft,ChevronRight,Search} from "lucide-react";
import {Skeleton} from "@/app/components/skeleton";
import {StatusNotice} from "@/app/components/status-notice";
import {normalizeStrongId,strongConcordanceHref} from "@/lib/strongs-lookup";
import {readerBookName,type ReaderNaming} from "@/lib/reader-names";
import type {StrongConcordancePage} from "@/lib/strong-concordance";

const button="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-md-secondary-container px-4 text-sm font-medium text-md-on-secondary-container hover:bg-md-tonal-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-50";
export function ConcordanceSearch({initialId,naming}:{initialId:string|null;naming:ReaderNaming}){
 const router=useRouter();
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
  if(id===initialId){setTrail([0]);setAttempt(n=>n+1);}else router.push(href);
 }
 const result=current?.result;
 return <main className="mx-auto flex w-full max-w-4xl min-w-0 flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
  <header className="grid gap-1"><h1 className="font-display text-2xl font-semibold">Strong’s concordance</h1><p className="text-sm text-fg-secondary">Find indexed occurrences and recorded word forms in public Scripture.</p></header>
  <form onSubmit={submit} className="flex min-w-0 flex-wrap items-end gap-2" role="search" aria-label="Strong’s concordance">
   <label className="grid min-w-0 flex-1 gap-1 text-sm font-medium">Strong’s number
    <input type="search" name="strongId" value={query} maxLength={64} autoComplete="off" spellCheck={false} placeholder="H7225 or G2424" aria-invalid={error||undefined} aria-describedby="strong-help" onChange={e=>{setQuery(e.target.value);setError(false);}} className="min-h-11 min-w-0 w-full rounded-full border border-border-control bg-surface px-4 text-base font-normal outline-none focus-visible:outline-2 focus-visible:outline-focus-ring"/>
   </label>
   <button className={button} type="submit"><Search className="size-4" aria-hidden="true"/> Search</button>
  </form>
  <p id="strong-help" className="text-xs text-fg-secondary">Start with H for Hebrew or G for Greek. Project text is not searched.</p>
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
    <p role="status" className="text-sm text-fg-secondary">{result.matches.length} {result.matches.length===1?"verse":"verses"} on this page{result.next!==null?" · more available":""}</p>
    {!result.matches.length&&<p className="rounded-xl bg-md-surface-container p-4 text-sm text-fg-secondary">No indexed verses on this page for {result.id}.</p>}
    <ol className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">{result.matches.map(match=><li key={match.osisId}><Link href={`/read/${match.book}/${match.chapter}?v=${match.verse}&resume=0`} prefetch={false} className="grid min-w-0 gap-2 rounded-xl p-3 focus-visible:outline-2 focus-visible:outline-focus-ring hover:bg-md-surface-high">
     <span className="flex min-w-0 items-center justify-between gap-2 font-medium text-md-primary"><span>{readerBookName(naming,match.book,match.title)} {match.chapter}:{match.verse}</span><ChevronRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden="true"/></span>
     <p lang={match.lang} dir={match.lang==="he"?"rtl":"ltr"} className={match.lang==="he"?"scripture-he text-right":"scripture-grc"}>{match.original||"Original text unavailable."}</p>
     <p lang="en" className="text-sm leading-6">{match.translation||"Translation unavailable."}</p>
     <span className="text-xs text-fg-secondary">{match.translationTitle} · Public reader</span>
    </Link></li>)}</ol>
    <nav className="flex flex-wrap items-center justify-between gap-2" aria-label="Concordance pages">
     <button className={button} disabled={trail.length===1} onClick={()=>setTrail(t=>t.slice(0,-1))}><ChevronLeft aria-hidden="true" className="size-4 rtl:rotate-180"/>Previous</button>
     <span className="text-sm text-fg-secondary">Page {trail.length}</span>
     <button className={button} disabled={result.next===null} onClick={()=>{if(result.next!==null)setTrail(t=>[...t,result.next!]);}}>Next<ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180"/></button>
    </nav>
   </section>
  </>}
  <p className="text-xs text-fg-secondary">Recorded forms and glosses use the existing attributed Open Scriptures, MorphGNT and Dodson datasets. No definition is inferred from the number alone. <Link href="/legal/attributions" className="text-md-primary underline">Attributions</Link></p>
 </main>;
}
