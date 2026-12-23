"use client";
import {createContext,useContext,useId,useSyncExternalStore,type ReactNode} from "react";
import {SelectMenu} from "./select-menu";
import {isOriginalEditionSlug,originalSourcePreferenceKey,sourceEditionText,type PublicOriginalChoice,type PublicOriginalTexts} from "@/lib/public-original-source";
const memory=new Map<string,string>();
const changeEvent="drashx-original-edition-change";
function subscribe(fn:()=>void){window.addEventListener(changeEvent,fn);window.addEventListener("storage",fn);return()=>{window.removeEventListener(changeEvent,fn);window.removeEventListener("storage",fn);};}
function read(key:string|null){if(!key)return null;try{const value=localStorage.getItem(key);return isOriginalEditionSlug(value)?value:null;}catch{return memory.get(key)??null;}}
export function useOriginalSource(book:string,project?:string){
 const key=originalSourcePreferenceKey(book,project);
 return useSyncExternalStore(subscribe,()=>read(key),()=>null);
}
function chooseOriginalSource(book:string,project:string|undefined,slug:string|null){
 const key=originalSourcePreferenceKey(book,project);if(!key)return;
 if(isOriginalEditionSlug(slug))memory.set(key,slug);else memory.delete(key);
 try{if(isOriginalEditionSlug(slug))localStorage.setItem(key,slug);else localStorage.removeItem(key);}catch{/* keep tab-local fallback */}
 window.dispatchEvent(new Event(changeEvent));
}
const SourceContext=createContext<{edition:PublicOriginalChoice|undefined;requested:boolean;reset:()=>void}>({edition:undefined,requested:false,reset:()=>{}});
export function OriginalSourceScope({book,project,choices,children}:{book:string;project?:string;choices?:PublicOriginalChoice[];children:ReactNode}){
 const selection=useOriginalSource(book,project),edition=choices?.find(choice=>choice.slug===selection);
 return <SourceContext.Provider value={{edition,requested:selection!==null,reset:()=>chooseOriginalSource(book,project,null)}}>{children}</SourceContext.Provider>;
}
export function originalDefaultTitle(direction:"rtl"|"ltr"){return direction==="rtl"?"Open Scriptures Hebrew Bible":"SBL Greek New Testament";}
export function OriginalSourceSelector({book,project,choices,defaultTitle,onChoose}:{book:string;project?:string;choices:PublicOriginalChoice[];defaultTitle:string;onChoose?:()=>void}){
 const id=useId(),selected=useOriginalSource(book,project);
 if(!choices.length)return null;
 return <div className="mb-4 grid min-w-0 gap-1.5 text-sm font-medium"><span>Original source edition</span><SelectMenu fullWidth label="Original source edition" descriptionId={`${id}-source-hint`} value={choices.some(choice=>choice.slug===selected)?selected!:""} options={[{value:"",label:`${defaultTitle} (default)`},...choices.map(choice=>({value:choice.slug,label:`${choice.title} · ${choice.version}`}))]} onChange={value=>{chooseOriginalSource(book,project,value||null);onChoose?.();}}/>
 <p id={`${id}-source-hint`} className="text-xs font-normal text-fg-secondary">Read-only and visible only to you. Uncovered verses use the default. Word study is available on the default text, not alternative editions.</p></div>;
}
export function OriginalSourceLabel(){
 const {edition,requested,reset}=useContext(SourceContext);
 if(!edition)return requested?<div className="mt-1 flex flex-wrap items-center gap-1 text-xs text-fg-secondary" data-original-source-fallback><p>Default original source shown. Selected edition is unavailable for this chapter.</p><button type="button" onClick={reset} className="min-h-11 rounded-full px-2 text-md-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">Reset source</button></div>:null;
 return <div data-original-source-label className="mt-1 grid gap-0.5 text-xs text-fg-secondary"><p><span className="font-medium text-fg-primary">{edition.title} · {edition.version}</span> · Read-only source</p><p>{edition.attribution} <a href={edition.sourceUrl} className="text-md-primary underline" target="_blank" rel="noopener noreferrer">Source</a> · <a href={edition.licenseUrl} className="text-md-primary underline" target="_blank" rel="noopener noreferrer">{edition.license==="public-domain"?"Public domain":"CC BY 4.0"}</a></p></div>;
}
export function OriginalSourceVerse({texts,children}:{texts?:PublicOriginalTexts;children:ReactNode}){
 const {edition}=useContext(SourceContext);
 if(!edition)return children;
 const text=sourceEditionText(texts,edition.slug);
 if(!text)return <div className="min-w-0 grid gap-1">{children}<p className="text-xs text-fg-secondary" data-original-source-missing>Default source shown. Not available in {edition.title}.</p></div>;
 const base=edition.language.split("-")[0],script=["hbo","he"].includes(base)?"scripture-he":base==="grc"?"scripture-grc":base==="ar"?"scripture-ar":"font-serif leading-relaxed";
 return <p data-original-source={edition.slug} data-section-text-role="original" lang={base==="hbo"?"he":edition.language} dir={edition.direction} className={`min-w-0 whitespace-pre-wrap wrap-anywhere font-normal scripture-section ${script}`}>{text}</p>;
}
