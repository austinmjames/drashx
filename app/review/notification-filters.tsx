"use client";

import { Check, LoaderCircle, Minus, RotateCcw, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useState, useTransition } from "react";
import { SelectMenu } from "@/app/components/select-menu";
import { StatusNotice } from "@/app/components/status-notice";
import { reviewFilterStatus,reviewHref,reviewWithoutCursor,type ReviewQuery } from "@/lib/personal-review";

type FilterIntent={query:ReviewQuery;control:"status"|"person"|null};
/** Immediate local selection feedback; only sustained requests show a small
 * in-control indicator. The URL and server response remain authoritative. */
export function NotificationFilters({query,authors,branchResolution=false}:{query:ReviewQuery;authors:readonly {value:string;label:string}[];branchResolution?:boolean}){
 const router=useRouter(),[pending,start]=useTransition();
 const [intent,optimistic]=useOptimistic<FilterIntent,FilterIntent>({query,control:null},(_,next)=>next);
 const [delayed,setDelayed]=useState(false);
 useEffect(()=>{const timer=setTimeout(()=>setDelayed(pending),pending?180:0);return()=>clearTimeout(timer);},[pending]);
 const status=reviewFilterStatus(intent.query),base=reviewWithoutCursor(intent.query);
 const showStatus=!(branchResolution&&query.mode==="activity"),showResolved=status==="all";
 const options=[{value:"",label:"All people"},...authors];
 if(intent.query.user&&!authors.some(option=>option.value===intent.query.user))options.push({value:intent.query.user,label:"Unavailable collaborator"});
 const navigate=(next:ReviewQuery,control:FilterIntent["control"])=>{
  const href=reviewHref(next);if(href===reviewHref(intent.query))return;
  start(()=>{optimistic({query:next,control});router.push(href,{scroll:false});});
 };
 const statusBusy=pending&&intent.control==="status",personBusy=pending&&intent.control==="person";
 const spinner=(className:string)=><LoaderCircle aria-hidden="true" className={className+" motion-safe:animate-spin"}/>;
 return <>
 <div aria-label="Notification filters" role="group" aria-busy={pending} className="grid min-w-0 gap-1">
  <div className={`grid min-w-0 items-center gap-2 ${showStatus?"grid-cols-2":"grid-cols-1"} sm:flex sm:gap-4`}>
   {showStatus&&<button type="button" role="switch" aria-checked={showResolved} aria-busy={statusBusy||undefined}
    className="flex min-h-11 min-w-0 items-center justify-between gap-2 rounded-lg px-1 text-start text-sm text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring sm:gap-3 sm:px-2"
    onClick={()=>navigate({...base,status:showResolved?"unresolved":"all"},"status")}>
    <span className="min-w-0 wrap-anywhere">Show resolved</span>
    <span aria-hidden="true" className={`relative h-6 w-10 shrink-0 rounded-full border-2 ${showResolved?"border-md-primary bg-md-primary":"border-border-control bg-surface"}`}>
     <span className={`absolute top-0.5 grid size-4 place-items-center rounded-full ${showResolved?"end-0.5 bg-md-on-primary text-md-primary":"start-0.5 bg-fg-secondary text-surface"}`}>
      {statusBusy&&delayed?spinner("size-3"):showResolved?<Check className="size-3" strokeWidth={2.5}/>:<Minus className="size-3" strokeWidth={2.5}/>}
     </span>
    </span>
   </button>}
   <div aria-busy={personBusy||undefined} className="min-w-0 max-w-full sm:w-52">
    <SelectMenu label="Review collaborator" options={options} value={intent.query.user??""} fullWidth icon={personBusy&&delayed?spinner("size-4 shrink-0"):<UsersRound aria-hidden="true" className="size-4 shrink-0"/>}
     onChange={value=>navigate({...base,user:value||undefined},"person")}/>
   </div>
  </div>
 </div>
 <span role="status" aria-live="polite" className="sr-only">{pending ? "Updating filters…" : ""}</span>
 </>;
}
export function ReviewRetry(){
 const router=useRouter(),[pending,start]=useTransition();
 return <StatusNotice tone="error"><div className="flex flex-wrap items-center gap-2"><span>Review is temporarily unavailable.</span><button type="button" aria-busy={pending||undefined} disabled={pending} onClick={()=>start(()=>router.refresh())} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-md-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><RotateCcw aria-hidden="true" className={`size-4 ${pending?"motion-safe:animate-spin":""}`}/>{pending?"Retrying…":"Try again"}</button></div></StatusNotice>;
}
