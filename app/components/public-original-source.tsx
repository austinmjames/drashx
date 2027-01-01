"use client";
import { actionButtonClass } from "@/app/components/action-button";
import {createContext,useContext,useId,type ReactNode} from "react";
import {SelectMenu} from "./select-menu";
import {FallbackSelects,rankOptions,useTextRanking} from "./text-ranking";
import {availableRanking} from "@/lib/text-ranking";
import {originalSourcePreferenceKey,sourceEditionText,type PublicOriginalChoice,type PublicOriginalTexts} from "@/lib/public-original-source";
/** The reader's order of original-text editions for this book's category. */
export function useOriginalSource(book:string,project?:string){
 return useTextRanking("original",book,project,originalSourcePreferenceKey(book,project));
}
const SourceContext=createContext<{editions:PublicOriginalChoice[];requested:boolean;reset:()=>void}>({editions:[],requested:false,reset:()=>{}});
export function OriginalSourceScope({book,project,choices,children}:{book:string;project?:string;choices?:PublicOriginalChoice[];children:ReactNode}){
 const [ranking,choose]=useOriginalSource(book,project);
 return <SourceContext.Provider value={{editions:availableRanking(ranking,choices),requested:ranking.length>0,reset:()=>choose(0,null)}}>{children}</SourceContext.Provider>;
}
export function originalDefaultTitle(direction:"rtl"|"ltr"){return direction==="rtl"?"Open Scriptures Hebrew Bible":"SBL Greek New Testament";}
export function OriginalSourceSelector({book,project,choices,defaultTitle,onChoose}:{book:string;project?:string;choices:PublicOriginalChoice[];defaultTitle:string;onChoose?:()=>void}){
 const id=useId(),[ranking,choose]=useOriginalSource(book,project);
 if(!choices.length)return null;
 const named=choices.map(choice=>({slug:choice.slug,title:`${choice.title} · ${choice.version}`}));
 return <div className="mb-4 grid min-w-0 gap-1.5 text-sm font-medium"><span>Original source edition</span><SelectMenu fullWidth label="Original source edition" descriptionId={`${id}-source-hint`} value={ranking[0]??""} options={[{value:"",label:`${defaultTitle} (default)`},...rankOptions(ranking[0],named)]} onChange={value=>{choose(0,value||null);onChoose?.();}}/>
 <p id={`${id}-source-hint`} className="text-xs font-normal text-fg-secondary">Read-only and visible only to you. Uncovered verses use the default. Word study is available on the default text, not alternative editions.</p>
 <FallbackSelects ranking={ranking} choices={named} end={defaultTitle} onChoose={choose}/></div>;
}
export function OriginalSourceLabel(){
 const {editions:[edition],requested,reset}=useContext(SourceContext);
 if(!edition)return requested?<div className="mt-1 flex flex-wrap items-center gap-1 text-xs text-fg-secondary" data-original-source-fallback><p>Default original source shown. Selected edition is unavailable for this chapter.</p><button type="button" onClick={reset} className={actionButtonClass("quiet")}>Reset source</button></div>:null;
 return <div data-original-source-label className="mt-1 grid gap-0.5 text-xs text-fg-secondary"><p><span className="font-medium text-fg-primary">{edition.title} · {edition.version}</span> · Read-only source</p><p>{edition.attribution} <a href={edition.sourceUrl} className="text-md-primary underline" target="_blank" rel="noopener noreferrer">Source</a> · <a href={edition.licenseUrl} className="text-md-primary underline" target="_blank" rel="noopener noreferrer">{edition.license==="public-domain"?"Public domain":"CC BY 4.0"}</a></p></div>;
}
export function OriginalSourceVerse({texts,children}:{texts?:PublicOriginalTexts;children:ReactNode}){
 const {editions}=useContext(SourceContext),[first]=editions;
 if(!first)return children;
 const edition=editions.find(item=>sourceEditionText(texts,item.slug))??first,text=sourceEditionText(texts,edition.slug);
 if(!text)return <div className="min-w-0 grid gap-1">{children}<p className="text-xs text-fg-secondary" data-original-source-missing>Default source shown. Not available in {edition.title}.</p></div>;
 const base=edition.language.split("-")[0],script=["hbo","he"].includes(base)?"scripture-he":base==="grc"?"scripture-grc":base==="ar"?"scripture-ar":"font-serif leading-relaxed";
 const shown=<p data-original-source={edition.slug} data-section-text-role="original" lang={base==="hbo"?"he":edition.language} dir={edition.direction} className={`min-w-0 whitespace-pre-wrap wrap-anywhere font-normal scripture-section ${script}`}>{text}</p>;
 return edition===first?shown:<div className="min-w-0 grid gap-1">{shown}<p className="text-xs text-fg-secondary">{edition.title} shown. Not available in {first.title}.</p></div>;
}
