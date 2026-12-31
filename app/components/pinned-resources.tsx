"use client";
import {useId,useMemo,useRef,useSyncExternalStore,type HTMLAttributes} from "react";
import {CalendarRange,Columns2,GitCompareArrows,Hash,Map,MapPin,Pin,Tags,type LucideIcon} from "lucide-react";
import {useAnchoredPopover} from "./help-popover";
import {parsePinnedResources,pinnableResources,pinnedResourcesKey,pinnedResourcesLimit,togglePinnedResource,type PinnedResourceId} from "@/lib/pinned-resources";

/** The same glyphs as the Resources page. */
export const pinnedResourceIcons:Readonly<Record<PinnedResourceId,LucideIcon>>={"two-passages":Columns2,"related-passages":GitCompareArrows,topics:Tags,encyclopedia:MapPin,maps:Map,timeline:CalendarRange,concordance:Hash};

// Memory alone when storage is blocked.
let memory:string|null=null;const listeners=new Set<()=>void>();
const read=()=>{try{return localStorage.getItem(pinnedResourcesKey);}catch{return memory;}};
function toggle(id:PinnedResourceId){memory=togglePinnedResource(read(),id);try{localStorage.setItem(pinnedResourcesKey,memory);}catch{}listeners.forEach(run=>run());}
function subscribe(run:()=>void){listeners.add(run);window.addEventListener("storage",run);return ()=>{listeners.delete(run);window.removeEventListener("storage",run);};}

/** The reader's pins; none until the page is live, as only this browser knows them. */
export function usePinnedResources(){
 const raw=useSyncExternalStore(subscribe,read,()=>null);
 return useMemo(()=>parsePinnedResources(raw),[raw]);
}

/** The button's name and hint, in both sidebars. */
export const pinResourcesLabel="Pin resources to sidebar";

/** Opens the list of Resources that can be pinned. The main destinations are not in it, so they cannot be hidden. */
export function CustomizeSidebar({compact,className,labelClassName,buttonProps}:{compact:boolean;/** The sidebar's own tile. */className:string;labelClassName:string;buttonProps?:HTMLAttributes<HTMLButtonElement>}){
 const id=useId(),trigger=useRef<HTMLButtonElement>(null),popup=useRef<HTMLFieldSetElement>(null),pinned=usePinnedResources(),full=pinned.length>=pinnedResourcesLimit;
 useAnchoredPopover(trigger,popup,true);
 // Escape closes this list only, not the sidebar around it.
 return <div className="min-w-0" onKeyDown={e=>{if(e.key==="Escape"&&popup.current?.matches(":popover-open"))e.stopPropagation();}}>
  <button ref={trigger} type="button" popoverTarget={id} aria-label={pinResourcesLabel} title={compact&&!buttonProps?pinResourcesLabel:undefined} className={className} {...buttonProps}>
   <Pin className="size-5 shrink-0" aria-hidden="true"/><span className={labelClassName}>Pin resources</span></button>
  <fieldset ref={popup} id={id} popover="auto" aria-describedby={`${id}-limit`} style={{visibility:"hidden"}}
   className="fixed inset-auto m-0 w-64 max-w-[calc(100vw-1.5rem)] overflow-auto rounded-2xl border border-border-control bg-md-dialog p-2 text-sm text-fg-primary shadow-lg">
   <legend className="float-start px-2 pt-1 font-medium">Pin to sidebar</legend>
   <p id={`${id}-limit`} className="float-end px-2 pt-1 text-[13px] text-fg-secondary">{pinned.length} of {pinnedResourcesLimit}</p>
   <ul className="clear-both">{pinnableResources.map(item=>{const Icon=pinnedResourceIcons[item.id],on=pinned.some(pin=>pin.id===item.id);
    return <li key={item.id}><label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 hover:bg-md-surface-high has-disabled:cursor-not-allowed has-disabled:opacity-50 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-focus-ring">
     <Icon className="size-5 shrink-0 text-fg-secondary" strokeWidth={1.5} aria-hidden="true"/><span className="min-w-0 flex-1">{item.label}</span>
     <input type="checkbox" checked={on} disabled={full&&!on} onChange={()=>toggle(item.id)} className="size-4 shrink-0 accent-md-primary outline-none"/></label></li>;})}</ul>
  </fieldset>
 </div>;
}
