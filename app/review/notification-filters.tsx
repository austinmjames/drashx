"use client";

import { Check, Minus, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { SelectMenu } from "@/app/components/select-menu";
import { reviewFilterStatus,reviewHref,reviewWithoutCursor,type ReviewQuery } from "@/lib/personal-review";

export function NotificationFilters({query,authors,branchResolution=false}:{query:ReviewQuery;authors:readonly {value:string;label:string}[];branchResolution?:boolean}){
 const router=useRouter(),status=reviewFilterStatus(query),base=reviewWithoutCursor(query);
 const [pending,start]=useTransition();
 const showStatus=!(branchResolution&&query.mode==="activity"),showResolved=status==="all";
 const options=[{value:"",label:"All people"},...authors];
 if(query.user&&!authors.some(option=>option.value===query.user))options.push({value:query.user,label:"Unavailable collaborator"});
 const navigate=(next:ReviewQuery)=>{if(!pending)start(()=>router.push(reviewHref(next)));};
 return <>
 <div aria-label="Notification filters" role="group" aria-busy={pending} className="relative grid min-w-0 gap-1">
  <div className={`grid min-w-0 items-center gap-2 ${showStatus?"grid-cols-2":"grid-cols-1"} sm:flex sm:gap-4`}>
   {showStatus&&<button type="button" role="switch" aria-checked={showResolved} disabled={pending}
    className="flex min-h-11 min-w-0 items-center justify-between gap-2 rounded-lg px-1 text-start text-sm text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-60 sm:gap-3 sm:px-2"
    onClick={()=>navigate({...base,status:showResolved?"unresolved":"all"})}>
    <span className="min-w-0 wrap-anywhere">Show resolved</span>
    <span aria-hidden="true" className={`relative h-6 w-10 shrink-0 rounded-full border-2 ${showResolved?"border-md-primary bg-md-primary":"border-border-control bg-surface"}`}>
     <span className={`absolute top-0.5 grid size-4 place-items-center rounded-full ${showResolved?"end-0.5 bg-md-on-primary text-md-primary":"start-0.5 bg-fg-secondary text-surface"}`}>
      {showResolved?<Check className="size-3" strokeWidth={2.5}/>:<Minus className="size-3" strokeWidth={2.5}/>}
     </span>
    </span>
   </button>}
   <div className="min-w-0 max-w-full sm:w-52">
    <SelectMenu label="Review collaborator" options={options} value={query.user??""} fullWidth disabled={pending} icon={<UsersRound aria-hidden="true" className="size-4 shrink-0"/>}
     onChange={value=>navigate({...base,user:value||undefined})}/>
   </div>
  </div>
  <span aria-hidden="true" data-route-pending={pending ? "true" : undefined} className="route-pending-indicator" />
 </div>
 <span role="status" aria-live="polite" className="sr-only">{pending ? "Updating filters…" : ""}</span>
 </>;
}
