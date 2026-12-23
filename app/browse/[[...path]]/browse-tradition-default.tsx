"use client";
import { Library,Layers,ChevronRight } from "lucide-react";
import type {ReactNode} from "react";
import { PendingRouteLink } from "@/app/components/pending-route-link";
import { PageBackLink } from "@/app/components/page-back-link";
import { Skeleton } from "@/app/components/skeleton";
import { useWorkspaceProject,type ContextProps } from "@/app/components/workspace-project-context";
import { preferredBrowseTradition } from "@/lib/project-browse-tradition";
import type { ReaderNaming } from "@/lib/reader-names";
import type { TraditionId } from "@/lib/tradition-browse";

export type BrowseReligion = {id:TraditionId|"islam"|"latter-day-saint";label:string;href:string;collections:{name:string;href:string}[]};
const group="divide-y divide-border-strong rounded-2xl bg-md-surface-container p-1.5";
const row="flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-2 py-1.5 text-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
function ReligionRows({ label,items }: {label:string;items:readonly {name:string;href:string}[]}) {
  return <ul aria-label={label} className={group}>{items.map(item=><li key={item.href}>
    <PendingRouteLink href={item.href} className={row}><Layers aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.5}/><span className="min-w-0 flex-1 wrap-anywhere">{item.name}</span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/></PendingRouteLink>
  </li>)}</ul>;
}
export function ReligionSelector({religions}:{religions:readonly BrowseReligion[]}) {
 return <ReligionRows label="Religions" items={religions.map(religion=>({name:religion.label,href:religion.href}))}/>;
}
export function BrowseTraditionDefault({context,religions,projectTraditions,userNaming,userReligion,allResearchTools,preferredResearchTools}:{context:ContextProps;religions:readonly BrowseReligion[];projectTraditions:Record<string,TraditionId>;userNaming:ReaderNaming;userReligion?:string|null;allResearchTools?:ReactNode;preferredResearchTools?:ReactNode}) {
  const {selected,ready}=useWorkspaceProject(context);
  // Account-scoped last selection only exists in browser storage. Do not flash
  // another project's religion before hydration has established the active one.
  if(!ready)return <div aria-label="Loading project text collections" aria-busy="true" className="grid gap-2"><Skeleton className="h-11 w-40"/><Skeleton className="h-14 w-full"/></div>;
  const projectPreference=selected?projectTraditions[selected.slug]:null;
  const preferred=projectPreference??(userReligion==="Muslim"&&religions.some(r=>r.id==="islam")?"islam":userReligion==="Latter-day Saint"&&religions.some(r=>r.id==="latter-day-saint")?"latter-day-saint":preferredBrowseTradition(null,userNaming));
  const religion=religions.find(item=>item.id===preferred);
  if(!religion)return <><ReligionSelector religions={religions}/>{allResearchTools}</>;
  return <><section className="grid min-w-0 gap-2" aria-labelledby="browse-current-religion">
    <div className="flex min-w-0 items-center gap-1"><PageBackLink href="/browse?tradition=all" label="Back to religions"/><Library aria-hidden="true" className="size-5 shrink-0 text-fg-secondary"/><h2 id="browse-current-religion" className="text-lg font-semibold">{religion.label}</h2></div>
    <ReligionRows label={`${religion.label} collections`} items={religion.collections}/>
  </section>{preferredResearchTools}</>;
}
