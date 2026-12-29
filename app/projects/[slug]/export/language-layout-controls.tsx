"use client";

import { useId } from "react";
import { BookOpen, Languages, Text, TextCursorInput } from "lucide-react";
import { VERSE_LAYOUTS, type VerseLayout } from "@/lib/project-export-options";

type TextChoice = "original" | "translation" | "both" | "none";
const textChoices = [
  {value:"original",label:"Original",description:"Original language only",icon:TextCursorInput},
  {value:"translation",label:"Translation",description:"English translation and footnotes only",icon:Languages},
  {value:"both",label:"Both",description:"Original language and English translation",icon:BookOpen},
  {value:"none",label:"No scripture",description:"No scripture text (commentary only)",icon:Text},
] as const;
const shortLabels:Record<VerseLayout,string>={"study-facing":"Study edition",stacked:"Stacked",parallel:"Side by side","original-left":"Original left","translation-left":"Translation left"};
const tile="flex min-h-11 min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-border-subtle bg-surface px-1.5 py-2 text-center text-xs font-medium text-fg-secondary hover:bg-md-surface-high peer-checked:border-fg-primary peer-checked:bg-md-secondary-container peer-checked:text-md-on-secondary-container peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus-ring peer-disabled:cursor-not-allowed peer-disabled:opacity-50";

function PlacementIcon({value}:{value:VerseLayout}){
  const facing=value==="study-facing"||value==="original-left"||value==="translation-left";
  const originalFirst=value!=="translation-left"&&value!=="study-facing";
  return <svg viewBox="0 0 36 28" className="h-7 w-9 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {facing?<><rect x="2" y="2" width="14" height="24" rx="1.5"/><rect x="20" y="2" width="14" height="24" rx="1.5"/>
      <text x="9" y="12" textAnchor="middle" stroke="none" fill="currentColor" fontSize="7" fontWeight="600">{originalFirst?"O":"T"}</text>
      <text x="27" y="12" textAnchor="middle" stroke="none" fill="currentColor" fontSize="7" fontWeight="600">{originalFirst?"T":"O"}</text>
      <path d="M5 16h8m-8 3h6m12-3h8m-8 3h6" opacity=".65"/>
    </>:<><rect x="6" y="2" width="24" height="24" rx="1.5"/>
      {value==="stacked"?<><path d="M10 7h16m-16 3h11m-11 4h16" opacity=".9"/><path d="M10 18h16m-16 3h11" strokeDasharray="2 1"/></>:<><path d="M18 6v16" opacity=".4"/><path d="M10 7h5m-5 4h5m-5 4h5m-5 4h4"/><path d="M21 7h5m-5 4h5m-5 4h5m-5 4h4" strokeDasharray="2 1"/></>}
    </>}
  </svg>;
}

export function ExportLanguageLayout({original,translation,commentary,layout,inlinePassages=false,onTextChange,onLayoutChange}:{
  original:boolean;translation:boolean;commentary:boolean;layout:VerseLayout;inlinePassages?:boolean;
  onTextChange:(original:boolean,translation:boolean)=>void;onLayoutChange:(layout:VerseLayout)=>void;
}){
  const id=useId();
  const choice:TextChoice=original&&translation?"both":original?"original":translation?"translation":"none";
  const facing=layout==="study-facing"||layout==="original-left"||layout==="translation-left";
  return <div className="grid min-w-0 gap-3">
    <fieldset className="grid min-w-0 gap-1.5">
      <legend className="text-sm font-medium">Scripture text</legend>
      <div className="grid min-w-0 grid-cols-2 gap-1.5 sm:grid-cols-4">
        {textChoices.map(({value,label,description,icon:Icon})=><label key={value} className="relative min-w-0">
          <input type="radio" className="peer sr-only" name={`${id}-text`} value={value} checked={choice===value}
            disabled={value==="none"&&!commentary} aria-label={description}
            onChange={()=>onTextChange(value==="original"||value==="both",value==="translation"||value==="both")}/>
          <span className={tile}><Icon className="size-4 shrink-0" aria-hidden="true"/>{label}</span>
        </label>)}
      </div>
    </fieldset>
    {choice==="both"&&!inlinePassages&&<fieldset className="grid min-w-0 gap-1.5" aria-describedby={`${id}-layout-help`}>
      <legend className="text-sm font-medium">Language placement</legend>
      <div className="grid min-w-0 grid-cols-2 gap-1.5 sm:grid-cols-5">
        {VERSE_LAYOUTS.map(({value,label})=><label key={value} className="relative min-w-0">
          <input type="radio" className="peer sr-only" name={`${id}-layout`} value={value} checked={layout===value}
            aria-label={label} onChange={()=>onLayoutChange(value)}/>
          <span className={tile}><PlacementIcon value={value}/>{shortLabels[value]}</span>
        </label>)}
      </div>
      <p id={`${id}-layout-help`} className="text-xs text-fg-secondary">{layout==="study-facing"?"The same verses flow across facing pages, with superscript verse numbers and lettered verse footnotes. Commentary is shared across the spread, not repeated.":facing?"Both pages show the same passage. Enabled commentary, footnotes and sidenotes print on both.":"O = Original language. T = Translation."}</p>
    </fieldset>}
    {choice==="both"&&inlinePassages&&<p className="text-xs text-fg-secondary">Original and translation appear together in each inline quotation.</p>}
  </div>;
}
