"use client";
import {useEffect,useState} from "react";
import {researchNameLabel,researchReferenceLabel} from "@/lib/research-display";
import Link from "next/link";
import {ChevronLeft,ChevronRight,Map,MapPin,Search,UserRound} from "lucide-react";
import {Skeleton} from "@/app/components/skeleton";
import {StatusNotice} from "@/app/components/status-notice";
import {entityHref,type ResearchEntitySummary} from "@/lib/research-entities";
type Kind="all"|"person"|"place";
type Result={total:number;items:ResearchEntitySummary[];page:number;pageSize:number};
const button="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-md-secondary-container px-4 text-sm font-medium text-md-on-secondary-container hover:bg-md-tonal-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-50";
export function PeoplePlacesSearch({people,places,sourceUrl}:{people:number;places:number;sourceUrl:string}){
 const [draft,setDraft]=useState(""),[query,setQuery]=useState(""),[kind,setKind]=useState<Kind>("all"),[page,setPage]=useState(1),[attempt,setAttempt]=useState(0);
 const key=JSON.stringify([query,kind,page,attempt]);
 const [response,setResponse]=useState<{key:string;data:Result|null}|null>(null);
 const current=response?.key===key?response:null,result=current?.data;
 useEffect(()=>{
  const controller=new AbortController();
  void (async()=>{
   try{
    const res=await fetch("/api/research/people-places",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({query,kind,page}),cache:"no-store",signal:controller.signal});
    if(!res.ok)throw Error("Unavailable");
    const data=await res.json() as Result;
    if(!controller.signal.aborted)setResponse({key,data});
   }catch{if(!controller.signal.aborted)setResponse({key,data:null});}
  })();
  return()=>controller.abort();
 },[query,kind,page,key]);
 return <main className="mx-auto flex min-w-0 w-full max-w-4xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
  <header className="grid gap-1"><div className="flex flex-wrap items-center justify-between gap-2"><h1 className="font-display text-2xl font-semibold">Biblical people and places</h1><Link href="/research/maps-timelines" className={button}><Map className="size-4" aria-hidden="true"/>Maps &amp; timelines</Link></div><p className="text-sm text-fg-secondary">{people.toLocaleString("en-US")} people/group entries · {places.toLocaleString("en-US")} places from the attributed source catalog.</p></header>
  <form role="search" aria-label="People and places" className="flex flex-wrap items-end gap-2" onSubmit={event=>{event.preventDefault();setQuery(draft.trim());setPage(1);setAttempt(n=>n+1);}}>
   <label className="grid min-w-0 flex-1 gap-1 text-sm font-medium">Name or alias<input type="search" maxLength={100} autoComplete="off" value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Mary, Bethlehem, אַבְרָהָם…" className="min-h-11 w-full min-w-0 rounded-full border border-border-control bg-surface px-4 text-base font-normal focus-visible:outline-2 focus-visible:outline-focus-ring"/></label>
   <button type="submit" className={button}><Search className="size-4" aria-hidden="true"/>Search</button>
  </form>
  <div className="grid grid-cols-3 gap-1 rounded-full bg-md-surface-container p-1" role="group" aria-label="Entity type">
   {([{id:"all",label:"All"},{id:"person",label:"People"},{id:"place",label:"Places"}] as const).map(item=><button key={item.id} type="button" aria-pressed={kind===item.id} onClick={()=>{setKind(item.id);setPage(1);}} className="min-h-11 rounded-full px-2 text-sm font-medium text-fg-secondary aria-pressed:bg-md-secondary-container aria-pressed:text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring">{item.label}</button>)}
  </div>
  {!current?<div className="grid gap-2" aria-busy="true">{Array.from({length:5},(_,i)=><Skeleton key={i} className="h-20 w-full"/>)}</div>:!result?<div className="grid gap-2"><StatusNotice tone="error">The research catalog could not be loaded.</StatusNotice><button type="button" className={button+" w-fit"} onClick={()=>setAttempt(n=>n+1)}>Try again</button></div>:<>
   <p role="status" className="text-sm text-fg-secondary">{result.total.toLocaleString("en-US")} {result.total===1?"entry":"entries"}</p>
   {!result.items.length?<p className="rounded-2xl bg-md-surface-container p-4 text-sm">No matching people or places. Try another recorded name or alias.</p>:<ul className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">{result.items.map(item=>{
    const Icon=item.kind==="person"?UserRound:MapPin;
    return <li key={item.id}><Link href={entityHref(item.id)} prefetch={false} className="flex min-w-0 items-start gap-3 rounded-xl p-3 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">
     <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-md-primary"/>
     <div className="grid min-w-0 flex-1 gap-1"><span className="font-medium text-fg-primary [overflow-wrap:anywhere]">{researchNameLabel(item.name)}</span><span className="text-sm text-fg-secondary [overflow-wrap:anywhere]">{item.description||item.region||item.sourceType|| (item.kind==="place"?"Biblical place":"Biblical person/group")}{item.firstReference?" · "+researchReferenceLabel(item.firstReference):""}</span><span className="text-xs text-fg-secondary">{item.referenceCount} linked {item.referenceCount===1?"verse":"verses"}{item.hasLocations?" · Possible locations":""}</span></div>
     <ChevronRight aria-hidden="true" className="mt-1 size-4 shrink-0 text-fg-secondary rtl:rotate-180"/>
    </Link></li>;
   })}</ul>}
   {result.total>result.pageSize&&<nav aria-label="People and places result pages" className="flex flex-wrap items-center justify-between gap-2"><button type="button" className={button} disabled={page===1} onClick={()=>setPage(p=>p-1)}><ChevronLeft className="size-4 rtl:rotate-180" aria-hidden="true"/>Previous</button><span className="text-sm text-fg-secondary">Page {page} of {Math.ceil(result.total/result.pageSize)}</span><button type="button" className={button} disabled={page*result.pageSize>=result.total} onClick={()=>setPage(p=>p+1)}>Next<ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true"/></button></nav>}
  </>}
  <p className="text-xs text-fg-secondary">Adapted from <a className="text-md-primary underline" href={sourceUrl} target="_blank" rel="noreferrer">STEPBible TIPNR</a>, created by STEPBible.org based on work at Tyndale House Cambridge (<a className="text-md-primary underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>). Entries reflect the source’s identifications, not independent historical certainty. Linked references use DrashX’s canonical verse anchors.</p>
 </main>;
}
