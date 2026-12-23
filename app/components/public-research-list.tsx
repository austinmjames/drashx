import Link from "next/link";
import {ChevronRight,Map,CalendarDays} from "lucide-react";
import {listPublicResearch} from "@/lib/public-research-data";
export async function PublicResearchList({publicId}:{publicId:string}){
 const items=await listPublicResearch(publicId);
 if(!items.length)return null;
 return <section className="grid gap-2"><h2 className="text-lg font-semibold">Maps and timelines</h2><ul className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container">{items.map(item=><li key={item.publicId}><Link prefetch={false} href={`/published-research/${item.publicId}`} className="flex min-h-11 items-center gap-3 p-3 focus-visible:outline-2 focus-visible:outline-focus-ring">{item.kind==="map"?<Map aria-hidden className="size-5 shrink-0"/>:<CalendarDays aria-hidden className="size-5 shrink-0"/>}<span className="min-w-0 flex-1 wrap-anywhere" dir="auto">{item.title}</span><ChevronRight aria-hidden className="size-4 shrink-0"/></Link></li>)}</ul></section>
}
