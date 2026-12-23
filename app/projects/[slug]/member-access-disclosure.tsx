"use client";
import {useId,useState,type ReactNode} from "react";
import {ChevronDown} from "lucide-react";

/** Keep the identity card and role disclosure as separate focusable actions. */
export function MemberAccessDisclosure({identity,label,name,children}:{identity:ReactNode;label:string;name:string;children:ReactNode}){
 const [open,setOpen]=useState(false),id=useId();
 return <div>
  <div className="flex min-w-0 items-center gap-2 px-3 py-1">
   {identity}
   <button type="button" aria-expanded={open} aria-controls={id} aria-label={`Manage access for ${name}`} onClick={()=>setOpen(!open)} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-2 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">
    <span className="rounded-full bg-md-secondary-container px-2 py-1 text-xs font-medium text-md-on-secondary-container">{label}</span>
    <ChevronDown aria-hidden="true" className={`size-4 shrink-0 ${open?"rotate-180":""}`}/>
   </button>
  </div>
  <div id={id} hidden={!open}>{children}</div>
 </div>;
}
