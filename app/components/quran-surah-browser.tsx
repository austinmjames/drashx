"use client";

import { ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import { matchingQuranSurahs, parseQuranLookup, type QuranSurah } from "@/lib/quran-reference";
import { publicPassageHref } from "@/lib/project-passage";
import { SearchField } from "./search-field";
import { GuardedWorkspaceLink } from "./guarded-workspace-link";

export function QuranSurahBrowser({available,onSelect,current}:{available:readonly string[];onSelect?:(slug:string,number:number,verse?:number,end?:number)=>void;current?:string}){
  const [query,setQuery]=useState("");
  const list=useRef<HTMLUListElement>(null);
  const direct=parseQuranLookup(query,true);
  const rows=matchingQuranSurahs(query).filter(surah=>available.includes(surah.slug));
  function target(surah:QuranSurah){
    const start=direct?.surah.slug===surah.slug?direct.verseStart:null;
    const end=start!=null?direct?.verseEnd:null;
    return {start:start??undefined,end:end??undefined,href:publicPassageHref(surah.slug,surah.number,start??undefined,end??undefined)};
  }
  return <div className="grid min-w-0 gap-2">
    <SearchField live label="Find a surah or ayah" placeholder="Surah name or 2:255" value={query} onChange={event=>setQuery(event.target.value)}
      onKeyDown={event=>{if(event.key==="Enter"){event.preventDefault();if(rows.length===1){const row=rows[0];const t=target(row);if(onSelect)onSelect(row.slug,row.number,t.start,t.end);else list.current?.querySelector<HTMLAnchorElement>("a")?.click();}}}}/>
    <p className="px-2 text-xs text-fg-secondary" role="status">{rows.length} {rows.length===1?"surah":"surahs"}{direct?.verseStart!=null?" · Ayah "+direct.verseStart+(direct.verseEnd!==direct.verseStart?"–"+direct.verseEnd:""):""}</p>
    <ul ref={list} aria-label="Surahs" className="divide-y divide-border-subtle rounded-xl bg-md-surface-container p-1">
      {rows.map(row=>{
        const t=target(row);
        const contents=<><span className="w-8 shrink-0 text-start text-sm tabular-nums text-fg-secondary">{row.number}</span><span className="min-w-0 flex-1"><span className="block break-words font-medium">{row.title}</span><span className="block text-xs text-fg-secondary">{row.english} · {row.ayahs} ayahs</span></span><span lang="ar" dir="rtl" className="min-w-0 max-w-[35%] wrap-anywhere text-base scripture-ar">{row.arabic}</span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/></>;
        const classes="flex min-h-11 w-full min-w-0 items-center gap-2 rounded-lg px-2 py-2 text-start hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring aria-[current=location]:bg-md-secondary-container";
        return <li key={row.slug}>{onSelect?<button type="button" data-choice={row.slug} className={classes} aria-current={current===row.slug?"location":undefined} onClick={()=>onSelect(row.slug,row.number,t.start,t.end)}>{contents}</button>:<GuardedWorkspaceLink href={t.href} prefetch={false} className={classes}>{contents}</GuardedWorkspaceLink>}</li>;
      })}
      {!rows.length&&<li className="p-3 text-sm text-fg-secondary">No matching surah or ayah. Try a name, surah number, or a valid address such as 2:255.</li>}
    </ul>
  </div>;
}
