"use client";
import { useState } from "react";
import Link from "next/link";
import { publicWorkPath,type WorkSummary } from "@/lib/public-work-publication";
export function PortfolioWorkPicker({works,selected}:{works:WorkSummary[];selected:string[]}){
 const [chosen,setChosen]=useState(()=>new Set(selected.filter(id=>works.some(work=>work.id===id))));
 return <fieldset className="grid min-w-0 gap-2"><legend className="text-sm font-semibold">Select up to 50 works</legend>
 <p className="text-xs text-fg-secondary">Only approved public works you authored qualify. Works appear in selection order. Save your choices before searching again.</p>
 {Array.from(chosen,id=><input key={id} type="hidden" name="works" value={id}/>)}
 <p role="status" className="text-xs font-medium text-fg-secondary">{chosen.size} of 50 selected</p>
 {works.length===0?<p className="text-sm text-fg-secondary">No eligible works match.</p>:<ul className="grid max-h-80 gap-1 overflow-auto rounded-xl bg-surface p-2">{works.map(work=><li key={work.id} className="flex min-w-0 items-center gap-2 rounded-xl px-2"><label className="flex min-h-11 min-w-0 flex-1 items-center gap-2"><input type="checkbox" value={work.id} checked={chosen.has(work.id)} disabled={chosen.size>=50&&!chosen.has(work.id)} onChange={event=>{const checked=event.currentTarget.checked;setChosen(previous=>{const next=new Set(previous);if(checked&&next.size<50)next.add(work.id);else if(!checked)next.delete(work.id);return next;});}} className="size-4 shrink-0"/><span className="min-w-0"><span className="block text-sm font-medium wrap-anywhere">{work.title}</span><span className="block text-xs text-fg-secondary">{work.reference} · {work.kind==="commentary"?"Commentary":"Article"}</span></span></label><Link aria-label={"Open approved copy: "+work.title} href={publicWorkPath(work.id)} className="inline-flex min-h-11 items-center text-sm text-md-primary underline">View</Link></li>)}</ul>}
 </fieldset>;
}
