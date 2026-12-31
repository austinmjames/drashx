"use client";
import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState,type ReactNode} from "react";
import {Bookmark,Highlighter,Link2,Trash2} from "lucide-react";
import Link from "next/link";
import {actionButtonClass} from "./action-button";
import {ModalDialog} from "./modal-dialog";
import {Skeleton} from "./skeleton";
import {StatusNotice} from "./status-notice";
import {MARK_COLORS,type Highlight,type MarkColor,type PersonalReadingMark} from "@/lib/personal-reading-marks";
import type {ReaderChapter,ReaderVerse} from "@/lib/reader-types";
type Saved={id:string;status:"saved";mark:PersonalReadingMark}|{id:string;status:"stale";reference:string};
type Metadata={id:string;original:{digest:string;length:number}|null;translation:{digest:string;length:number}|null};
type ChapterMarks={marks:Saved[];edition:string;verses:Metadata[]};
const endpoint="/api/account/reading-marks";
const empty:ChapterMarks={marks:[],edition:"standard",verses:[]};
type Scope={data:ChapterMarks;ready:boolean;error:string;reload:()=>void;change:(method:"POST"|"PATCH"|"DELETE",body:unknown)=>Promise<boolean>;busy:boolean;feedback:string};
const Context=createContext<Scope|null>(null);
export function PersonalReadingScope({enabled,chapter,children}:{enabled:boolean;chapter:ReaderChapter;children:ReactNode}){
  return enabled?<EnabledScope chapter={chapter}>{children}</EnabledScope>:<>{children}</>;
}
function EnabledScope({chapter,children}:{chapter:ReaderChapter;children:ReactNode}){
  const [data,setData]=useState<ChapterMarks>(empty),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[feedback,setFeedback]=useState("");
  const [observed,setObserved]=useState(false),[version,setVersion]=useState(0),anchor=useRef<HTMLSpanElement>(null),operation=useRef(false);
  useEffect(()=>{
    const root=anchor.current?.nextElementSibling??anchor.current?.parentElement;
    if(!root||typeof IntersectionObserver==="undefined"){const t=setTimeout(()=>setObserved(true),0);return()=>clearTimeout(t);}
    const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){setObserved(true);observer.disconnect();}},{rootMargin:"120px"});
    observer.observe(root);return()=>observer.disconnect();
  },[]);
  const read=useCallback(async(signal?:AbortSignal)=>{
    const res=await fetch(endpoint+"?book="+encodeURIComponent(chapter.slug)+"&chapter="+chapter.chapter,{cache:"no-store",signal});if(!res.ok)throw Error("Couldn’t load personal marks.");
    const value=await res.json() as ChapterMarks;
    if(!signal?.aborted){setData(value);setReady(true);setError("");}
  },[chapter.slug,chapter.chapter]);
  useEffect(()=>{
    if(!observed)return;
    const ctl=new AbortController();
    void Promise.resolve().then(()=>{if(!ctl.signal.aborted)return read(ctl.signal);}).catch(()=>{if(!ctl.signal.aborted){setReady(false);setError("Couldn’t load personal marks.");}});
    return()=>ctl.abort();
  },[observed,read,version]);
  const reload=useCallback(()=>{setObserved(true);setVersion(v=>v+1);setError("");setFeedback("");},[]);
  const change=useCallback(async(method:"POST"|"PATCH"|"DELETE",body:unknown)=>{
    if(operation.current)return false;operation.current=true;setBusy(true);setFeedback("");setError("");
    try{
      const res=await fetch(endpoint,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      if(!res.ok){const reply=await res.json().catch(()=>null);throw Error(typeof reply?.error==="string"?reply.error:"Couldn’t save personal mark.");}
      await read();setFeedback(method==="DELETE"?"Removed.":method==="PATCH"?"Color updated.":"Saved privately.");return true;
    }catch(e){setError(e instanceof Error?e.message:"Couldn’t save personal mark.");return false;}
    finally{operation.current=false;setBusy(false);}
  },[read]);
  return <Context.Provider value={{data,ready,error,reload,change,busy,feedback}}><span ref={anchor} aria-hidden="true" className="block h-0"/>{children}</Context.Provider>;
}
const colorLabel=(c:MarkColor)=>c[0].toUpperCase()+c.slice(1);
const rangesFor=(data:ChapterMarks,osis:string,layer:Highlight["layer"])=>data.marks.flatMap(row=>row.status==="saved"&&row.mark.kind==="highlight"&&row.mark.start===osis&&row.mark.layer===layer&&row.mark.edition===data.edition?[row.mark]:[]);
async function digest(body:string){
  if(!globalThis.crypto?.subtle)return null;
  const raw=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(body));
  return Array.from(new Uint8Array(raw),n=>n.toString(16).padStart(2,"0")).join("");
}
/** The exact displayed source must match the server-verified digest; never
 * attach an old offset to a changed source, even when character counts match. */
export function useVerifiedReadingHighlights(osis:string,layer:Highlight["layer"],body:string){
  const scope=useContext(Context),data=scope?.data??empty;
  const candidates=useMemo(()=>rangesFor(data,osis,layer),[data,osis,layer]);
  const [proof,setProof]=useState<{body:string;digest:string|null}|null>(null);
  useEffect(()=>{
    if(!candidates.length)return;
    let live=true;void digest(body).then(d=>{if(live)setProof({body,digest:d});},()=>{if(live)setProof({body,digest:null});});
    return()=>{live=false;};
  },[body,candidates.length]);
  return proof?.body===body&&proof.digest?candidates.filter(m=>m.sourceDigest===proof.digest):[];
}
/** Deterministic overlap display: use the first sorted anchor/color for any
 * intersecting fragment, preserve all text verbatim and every saved record. */
export function paintHighlightText(body:string,marks:readonly Highlight[],offset=0):ReactNode{
  const end=offset+body.length;
  const valid=marks.filter(m=>m.endOffset>offset&&m.startOffset<end).sort((a,b)=>a.startOffset-b.startOffset||a.endOffset-b.endOffset||a.color.localeCompare(b.color));
  if(!valid.length)return body;
  const cuts=[...new Set([offset,end,...valid.flatMap(m=>[Math.max(offset,m.startOffset),Math.min(end,m.endOffset)])])].sort((a,b)=>a-b);
  return cuts.slice(0,-1).map((a,i)=>{
    const b=cuts[i+1],part=body.slice(a-offset,b-offset),mark=valid.find(m=>m.startOffset<=a&&m.endOffset>=b);
    return mark?<mark key={a} data-personal-highlight={mark.color} className="dx-personal-highlight">{part}</mark>:<span key={a}>{part}</span>;
  });
}
export function PersonalMarkedText({osis,layer,body}:{osis:string;layer:Highlight["layer"];body:string}){
  const marks=useVerifiedReadingHighlights(osis,layer,body);
  return paintHighlightText(body,marks);
}
function ColorChoice({value,onChange,disabled=false}:{value:MarkColor;onChange:(c:MarkColor)=>void;disabled?:boolean}){
  return <div className="flex flex-wrap gap-1" role="group" aria-label="Highlight color">
    {MARK_COLORS.map(c=><button key={c} type="button" disabled={disabled} aria-label={colorLabel(c)} aria-pressed={value===c} data-personal-highlight={c} className={"dx-personal-highlight "+actionButtonClass("quiet",true)+(value===c?" ring-2 ring-focus-ring":"")} onClick={()=>onChange(c)}>{value===c?"✓":<span className="sr-only">{colorLabel(c)}</span>}</button>)}
  </div>;
}
export function PersonalMarkAction({chapter,verse,label,permalink}:{chapter:ReaderChapter;verse:ReaderVerse;label:string;permalink?:string}){
  const scope=useContext(Context);
  if(!scope)return null;
  return <MarkAction scope={scope} chapter={chapter} verse={verse} label={label} permalink={permalink}/>;
}
function MarkAction({scope,chapter,verse,label,permalink}:{scope:Scope;chapter:ReaderChapter;verse:ReaderVerse;label:string;permalink?:string}){
  const [open,setOpen]=useState(false),[color,setColor]=useState<MarkColor>("yellow"),[layer,setLayer]=useState<Highlight["layer"]>("translation"),[range,setRange]=useState<{start:number;end:number}|null>(null),[end,setEnd]=useState(verse.osisId),[localError,setLocalError]=useState("");
  const selectionRef=useRef<HTMLTextAreaElement>(null);
  function captureSelection(el:HTMLTextAreaElement){const a=el.selectionStart,b=el.selectionEnd;setRange(a<b?{start:a,end:b}:null);}
  const rows=scope.data.marks.filter(row=>row.status==="stale"?row.reference===verse.osisId:row.mark.start===verse.osisId);
  const hasBookmark=rows.some(row=>row.status==="saved"&&row.mark.kind==="bookmark");
  const proof=scope.data.verses.find(v=>v.id===verse.osisId),body=verse[layer],meta=proof?.[layer];
  const canMark=!!meta&&body.trim()!==""&&(!verse.omittedInBase||layer==="translation");
  const reference=chapter.title+" "+chapter.chapter+":"+label;
  const anchor={book:chapter.slug,chapter:chapter.chapter,start:verse.osisId,end};
  const options=chapter.verses.slice(chapter.verses.findIndex(v=>v.osisId===verse.osisId));
  function show(){setOpen(true);setLocalError("");if(!scope.ready)scope.reload();if(!verse.translation.trim())setLayer("original");}
  async function highlight(){
    if(!meta||!canMark)return;setLocalError("");
    try{
      // Both the UI copy and the stored source must be the same, including
      // Hebrew marks and Unicode. The API independently validates the digest.
      if(await digest(body)!==meta.digest){setLocalError("This source changed. Reopen the passage before highlighting.");return;}
      const selected=selectionRef.current;
      const actual=selected&&selected.selectionEnd>selected.selectionStart?{start:selected.selectionStart,end:selected.selectionEnd}:range;
      await scope.change("POST",{kind:"highlight",...anchor,end:verse.osisId,edition:scope.data.edition,layer,startOffset:actual?.start??0,endOffset:actual?.end??body.length,sourceDigest:meta.digest,color});
    }catch{setLocalError("Couldn’t verify the source. Try again.");}
  }
  return <>
    <button type="button" data-verse-action aria-label={"Save passage "+reference} title="Private bookmarks and highlights" aria-haspopup="dialog" className={actionButtonClass("quiet",true)+" absolute end-0 top-0"} onClick={show}>
      <Bookmark aria-hidden="true" className={"size-5 "+(hasBookmark?"fill-current":"")}/>
      {rows.some(r=>r.status==="saved"&&r.mark.kind==="highlight")&&<span className="absolute end-1 top-1 rounded-full bg-md-primary size-2" aria-hidden="true"/>}
    </button>
    {open&&<div data-verse-action><ModalDialog title={"Save "+reference} description="Private to your account. These marks are never published or exported with a project." closeLabel="Close saved passage" sheet busy={scope.busy} onClose={()=>setOpen(false)}>
      {scope.error&&<StatusNotice tone="error" retry={scope.reload}>{scope.error}</StatusNotice>}
      {localError&&<StatusNotice tone="error">{localError}</StatusNotice>}
      {!scope.ready?<div role="status" aria-label="Loading saved marks" className="my-3 grid gap-2">{[0,1,2].map(row=><Skeleton key={row} className="h-11 w-full"/>)}</div>:<div className="grid gap-3 py-2">
        <section className="grid gap-1" aria-label="Bookmark">
          <h3 className="font-medium flex gap-2 items-center"><Bookmark aria-hidden="true" className="size-4"/>Bookmark</h3>
          <label className="text-sm">Through verse<select value={end} disabled={scope.busy} className="ms-3 min-h-11 rounded-lg border border-border-control bg-surface px-2" onChange={e=>setEnd(e.target.value)}>{options.map(v=><option key={v.osisId} value={v.osisId}>{v.osisId.split(".").at(-1)}</option>)}</select></label>
          <button type="button" disabled={scope.busy||rows.some(r=>r.status==="saved"&&r.mark.kind==="bookmark"&&r.mark.end===end)} className={actionButtonClass("tonal")} onClick={()=>void scope.change("POST",{kind:"bookmark",...anchor})}>Save bookmark</button>
        </section>
        <section className="grid gap-2 border-t border-border-subtle pt-3" aria-label="Highlight">
          <h3 className="font-medium flex gap-2 items-center"><Highlighter aria-hidden="true" className="size-4"/>Highlight</h3>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Base text">
            {(["original","translation"] as const).map(l=><button key={l} type="button" disabled={scope.busy||!proof?.[l]} aria-pressed={layer===l} className={actionButtonClass(layer===l?"tonal":"quiet")} onClick={()=>{setLayer(l);setRange(null);}}>{l==="original"?"Original":"Translation"}</button>)}
          </div>
          {canMark?<><label className="text-sm text-fg-secondary" htmlFor={"mark-"+verse.osisId}>Select text below, or highlight the whole verse.</label>
            <textarea ref={selectionRef} id={"mark-"+verse.osisId} readOnly key={layer} rows={4} dir={layer==="original"?chapter.direction:"auto"} lang={layer==="original"?chapter.languageCode:"en"} value={body} className="w-full resize-y rounded-xl border border-border-control bg-surface p-3 text-base" onSelect={e=>captureSelection(e.currentTarget)} onPointerUp={e=>captureSelection(e.currentTarget)} onKeyUp={e=>captureSelection(e.currentTarget)} onBlur={e=>captureSelection(e.currentTarget)}/>
            <ColorChoice value={color} onChange={setColor} disabled={scope.busy}/>
            <button type="button" disabled={scope.busy} className={actionButtonClass("primary")} onClick={()=>void highlight()}>{range?"Highlight selected text":"Highlight whole verse"}</button></>:<p className="text-sm text-fg-secondary">This base text is not available for highlighting.</p>}
        </section>
        {!!rows.length&&<section className="grid gap-2 border-t border-border-subtle pt-3" aria-label="Saved marks">
          <h3 className="font-medium">Your saved marks</h3>
          {rows.map(row=><div key={row.id} className="flex min-w-0 flex-wrap items-center gap-2 rounded-xl bg-md-surface-container p-2">
            <div className="min-w-0 flex-1 text-sm wrap-anywhere">{row.status==="stale"?"Source changed; highlight hidden.":row.mark.kind==="bookmark"?"Bookmark through "+row.mark.end.split(".").at(-1):colorLabel(row.mark.color)+" "+row.mark.layer+" highlight"}</div>
            {row.status==="saved"&&row.mark.kind==="highlight"&&<ColorChoice value={row.mark.color} onChange={c=>void scope.change("PATCH",{id:row.id,color:c})} disabled={scope.busy}/>}
            <button type="button" disabled={scope.busy} aria-label="Remove saved mark" className={actionButtonClass("quiet",true)} onClick={()=>void scope.change("DELETE",{id:row.id})}><Trash2 aria-hidden="true" className="size-4"/></button>
          </div>)}
        </section>}
      </div>}
      <p role="status" className="text-sm text-fg-secondary">{scope.feedback}</p>
      <div className="flex flex-wrap gap-2 py-2"><Link href="/research/saved-passages" prefetch={false} className={actionButtonClass("quiet")}>Saved passages</Link>{permalink&&<Link href={permalink} prefetch={false} className={actionButtonClass("quiet")}><Link2 aria-hidden="true" className="size-4"/>Permalink</Link>}</div>
    </ModalDialog></div>}
  </>;
}
