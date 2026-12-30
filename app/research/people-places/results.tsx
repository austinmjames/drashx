"use client";
import { PageHeader } from "@/app/components/page-header";
import { EmptyState } from "@/app/components/empty-state";
import { pageFrame } from "@/app/components/page-frame";
import { SearchField } from "@/app/components/search-field";
import { SelectMenu } from "@/app/components/select-menu";
import {useEffect,useState} from "react";
import {researchNameLabel,researchReferenceLabel} from "@/lib/research-display";
import Link from "next/link";
import {ChevronLeft,ChevronRight,Map,MapPin,UserRound,Box,CalendarRange} from "lucide-react";
import {Skeleton} from "@/app/components/skeleton";
import {actionButtonClass} from "@/app/components/action-button";
import {StatusNotice} from "@/app/components/status-notice";
import {encyclopediaHref,encyclopediaKinds,encyclopediaPerspectives,encyclopediaCategory,type EncyclopediaSummary,type EncyclopediaKind,type EncyclopediaPerspective} from "@/lib/encyclopedia";
type Result={total:number;items:EncyclopediaSummary[];page:number;pageSize:number};
const button=actionButtonClass("tonal");
export function PeoplePlacesSearch({sourceUrl}:{sourceUrl:string}){
 const [draft,setDraft]=useState(""),[query,setQuery]=useState(""),[kind,setKind]=useState<EncyclopediaKind>("all"),[perspective,setPerspective]=useState<EncyclopediaPerspective>("all"),[page,setPage]=useState(1),[attempt,setAttempt]=useState(0);
 const key=JSON.stringify([query,kind,perspective,page,attempt]);
 const [response,setResponse]=useState<{key:string;data:Result|null}|null>(null);
 const current=response?.key===key?response:null,result=current?.data;
 useEffect(()=>{
  const controller=new AbortController();
  void (async()=>{
   try{
    const res=await fetch("/api/research/encyclopedia",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({query,kind,perspective,page}),cache:"no-store",signal:controller.signal});
    if(!res.ok)throw Error("Unavailable");
    const data=await res.json() as Result;
    if(!controller.signal.aborted)setResponse({key,data});
   }catch{if(!controller.signal.aborted)setResponse({key,data:null});}
  })();
  return()=>controller.abort();
 },[query,kind,perspective,page,key]);
 return <main className={pageFrame()}>
  <PageHeader title="Encyclopedia" back={{href:"/research/resources",label:"Back to Resources"}} actions={<Link href="/research/maps" className={actionButtonClass("quiet",true)} aria-label="Maps" title="Maps"><Map className="size-5" aria-hidden="true"/></Link>}/>
  <form role="search" aria-label="Encyclopedia" className="min-w-0" onSubmit={event=>{event.preventDefault();setQuery(draft.trim());setPage(1);setAttempt(n=>n+1);}}>
   <SearchField label="Find an entry" value={draft} onChange={e=>setDraft(e.target.value)} pending={!current}/>
  </form>
  <div className="grid min-w-0 gap-2 sm:grid-cols-2">
   <SelectMenu label="Entity type" value={kind} options={encyclopediaKinds} fullWidth onChange={value=>{setKind(value);setPage(1);}}/>
   <SelectMenu label="Source perspective" value={perspective} options={encyclopediaPerspectives} fullWidth onChange={value=>{setPerspective(value);setPage(1);}}/>
  </div>
  {perspective!=="all"&&<p className="text-xs text-fg-secondary">Shows entries with an explicitly sourced section for this perspective. Other entries may not yet have been researched.</p>}
  {!current?<div className="grid gap-2" aria-busy="true">{Array.from({length:5},(_,i)=><Skeleton key={i} className="h-20 w-full"/>)}</div>:!result?<StatusNotice tone="error" retry={()=>setAttempt(n=>n+1)}>The research catalog could not be loaded.</StatusNotice>:<>
   <p role="status" className="text-sm text-fg-secondary">{result.total.toLocaleString("en-US")} {result.total===1?"entry":"entries"}</p>
   {!result.items.length?<EmptyState>No matching entries. Try another name or filter.</EmptyState>:<ul className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">{result.items.map(item=>{
    const Icon=item.kind==="person"?UserRound:item.kind==="place"?MapPin:item.kind==="object"?Box:CalendarRange;
    return <li key={item.id}><Link href={encyclopediaHref(item.id)} prefetch={false} className="flex min-w-0 items-start gap-2.5 rounded-lg p-2.5 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">
     <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-fg-secondary"/>
     <div className="grid min-w-0 flex-1 gap-1"><span className="font-medium text-fg-primary [overflow-wrap:anywhere]">{researchNameLabel(item.name)}</span><span className="text-sm text-fg-secondary [overflow-wrap:anywhere]">{item.description||item.region||item.sourceType|| (item.kind==="place"?"Biblical place":"Biblical person/group")}{item.firstReference?" · "+researchReferenceLabel(item.firstReference):""}</span><span className="text-xs text-fg-secondary">{item.reviewed?encyclopediaCategory(item.category)+" · Sourced overview · ":""}{item.referenceCount} linked {item.referenceCount===1?"verse":"verses"}{item.hasLocations?" · Possible locations":""}</span></div>
     <ChevronRight aria-hidden="true" className="mt-1 size-4 shrink-0 text-fg-secondary rtl:rotate-180"/>
    </Link></li>;
   })}</ul>}
   {result.total>result.pageSize&&<nav aria-label="Encyclopedia result pages" className="flex flex-wrap items-center justify-between gap-2"><button type="button" className={button} disabled={page===1} onClick={()=>setPage(p=>p-1)}><ChevronLeft className="size-4 rtl:rotate-180" aria-hidden="true"/>Previous</button><span className="text-sm text-fg-secondary">Page {page} of {Math.ceil(result.total/result.pageSize)}</span><button type="button" className={button} disabled={page*result.pageSize>=result.total} onClick={()=>setPage(p=>p+1)}>Next<ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true"/></button></nav>}
  </>}
  <p className="text-xs text-fg-secondary">Adapted from <a className="text-md-primary underline" href={sourceUrl} target="_blank" rel="noreferrer">STEPBible TIPNR</a>, created by STEPBible.org based on work at Tyndale House Cambridge (<a className="text-md-primary underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>). Base catalog identifications are not independent historical proof. Sourced overviews are original DrashX summaries with citations attached to each claim. Linked references use canonical verse anchors.</p>
 </main>;
}
