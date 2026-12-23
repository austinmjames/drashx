"use client";

import {useEffect,useId,useRef,useState} from "react";
import {Copy,Share2,ExternalLink,X,RotateCcw} from "lucide-react";
import {accountSecondaryButtonClass,accountControlClass,accountButtonClass} from "./account-fields";
import {composePublicWorkShare,nativePublicWorkShare,xPublicWorkShareUrl,type PublicShareData} from "@/lib/public-work-sharing";
import {isPublicWorkId,isWorkKind,type WorkKind} from "@/lib/public-work-publication";
import {Skeleton} from "./skeleton";

function shareId(url:string){
 try{const p=new URL(url);const match=p.pathname.match(/^\/(published-works|shared-works)\/([^/]+)$/);return match&&isPublicWorkId(match[2])&&!p.search&&!p.hash&&!p.username&&!p.password?{route:match[1],id:match[2]}:null;}catch{return null;}
}
function readShare(value:unknown,url:string):PublicShareData|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;const r=value as Record<string,unknown>;
 if(r.url!==url||!isWorkKind(r.kind)||typeof r.title!=="string"||!r.title.trim()||typeof r.reference!=="string"||typeof r.excerpt!=="string"||!(r.projectTag===null||typeof r.projectTag==="string"&&/^#[\p{L}\p{N}\p{M}_]+$/u.test(r.projectTag)))return null;
 return {url,title:r.title,kind:r.kind,reference:r.reference,excerpt:r.excerpt,projectTag:r.projectTag as string|null,religionTag:typeof r.religionTag==="string"&&/^[\p{L}\p{N}\p{M}_]+$/u.test(r.religionTag)?r.religionTag:null};
}
export function PublishedWorkShareDialog({url,onClose,shareData,workKind}:{url:string;onClose:()=>void;shareData?:PublicShareData;workKind?:WorkKind}){
 const ref=useRef<HTMLDialogElement>(null),close=useRef<HTMLButtonElement>(null),link=useRef<HTMLInputElement>(null),draftRef=useRef<HTMLTextAreaElement>(null);
 const titleId=useId(),[message,setMessage]=useState(""),[data,setData]=useState<PublicShareData|null>(null),[loading,setLoading]=useState(true);
 const [religion,setReligion]=useState(""),[includeProject,setIncludeProject]=useState(true),[text,setText]=useState("");
 const initialKind=shareData?.kind??workKind;
 useEffect(()=>{const dialog=ref.current;if(!dialog)return;dialog.showModal();close.current?.focus({preventScroll:true});return()=>{if(dialog.open)dialog.close();};},[]);
 useEffect(()=>{
  const id=shareId(url);const ctrl=new AbortController();let active=true;
  async function fetchApproved(){
   try{
    if(!id)throw Error("Invalid share");
    const r=await fetch("/api/"+id.route+"/"+id.id+"/share",{cache:"no-store",signal:ctrl.signal});
    const safe=r.ok?readShare(await r.json(),url):null;
    if(active){setData(safe);setReligion(safe?.religionTag??"");setText(safe?composePublicWorkShare(safe,{includeProject:true,religion:safe.religionTag??""}):"");setMessage(safe?"":"This public copy is no longer available.");}
   }catch{if(active)setMessage("The public copy could not be verified. Try reopening the share options.");}
   finally{if(active)setLoading(false);}
  }
  void fetchApproved();return()=>{active=false;ctrl.abort();};
 },[url]);
 function applyTags(nextReligion:string,nextProject:boolean){
  if(!data)return;
  const old=composePublicWorkShare(data,{religion,includeProject});
  if(text===old)setText(composePublicWorkShare(data,{religion:nextReligion,includeProject:nextProject}));
  else setMessage("Your edited text was kept. Use Reset suggested text to apply tag changes.");
  setReligion(nextReligion);setIncludeProject(nextProject);
 }
 async function copy(value:string,field:HTMLInputElement|HTMLTextAreaElement|null,label:string){
  try{await navigator.clipboard.writeText(value);setMessage(label+" copied.");}catch{field?.focus();field?.select();setMessage("Select and copy the "+label.toLowerCase()+".");}
 }
 async function share(){
  if(!data)return;const result=await nativePublicWorkShare(typeof navigator.share==="function"?navigator.share.bind(navigator):undefined,data,text);
  if(result==="fallback")setMessage("Use Copy share text or open the social composer.");
  else if(result==="shared")onClose();
 }
 const kind=data?.kind??initialKind??"commentary";
 return <dialog ref={ref} aria-labelledby={titleId} className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-3xl bg-md-dialog p-4 text-fg-primary shadow-xl backdrop:bg-scrim/50 sm:p-6" onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
  <div className="grid min-w-0 gap-3"><header className="flex items-center justify-between gap-2"><h2 id={titleId} className="text-xl font-semibold">Share public {kind}</h2><button ref={close} type="button" onClick={onClose} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring" aria-label="Close share options" title="Close"><X className="size-5" aria-hidden="true"/></button></header>
  <p className="text-sm text-fg-secondary">This link opens only the approved public copy, not the private project or its other content.</p>
  {loading?<div aria-busy="true" aria-label="Loading public share" className="grid gap-2"><Skeleton className="h-32 w-full"/><Skeleton className="h-11 w-full"/></div>:data&&<>
    <label className="grid gap-1 text-sm">Share text<textarea ref={draftRef} dir="auto" value={text} onChange={e=>setText(e.target.value)} maxLength={2000} rows={5} className={accountControlClass+" min-h-32 resize-y"}/></label>
    <div className="grid gap-2 rounded-2xl bg-md-surface-container p-3">
      <label className="grid gap-1 text-sm">Religion hashtag (optional)<input value={religion} maxLength={40} onChange={e=>applyTags(e.target.value,includeProject)} placeholder="e.g. Judaism" className={accountControlClass}/></label>
      {data.projectTag&&<label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={includeProject} onChange={e=>applyTags(religion,e.target.checked)} className="size-5 accent-md-primary"/> Include {data.projectTag}</label>}
      <button type="button" className="flex min-h-11 w-fit items-center gap-2 text-sm font-medium text-md-primary" onClick={()=>{setText(composePublicWorkShare(data,{religion,includeProject}));setMessage("Suggested share text restored.");}}><RotateCcw aria-hidden="true" className="size-4"/> Reset suggested text</button>
    </div>
    <label className="grid min-w-0 gap-1 text-sm">Public link<input ref={link} value={data.url} readOnly className={accountControlClass+" min-w-0"} onFocus={e=>e.currentTarget.select()}/></label>
    <div className="flex flex-wrap gap-2"><button type="button" className={accountButtonClass} onClick={()=>void share()}><Share2 aria-hidden="true" className="size-4"/> Share</button><button type="button" className={accountSecondaryButtonClass} onClick={()=>void copy(text+"\n\n"+data.url,draftRef.current,"Share text")}><Copy aria-hidden="true" className="size-4"/> Copy share text</button><button type="button" className={accountSecondaryButtonClass} onClick={()=>void copy(data.url,link.current,"Public link")}><Copy aria-hidden="true" className="size-4"/> Copy link</button><a className={accountSecondaryButtonClass} href={xPublicWorkShareUrl(data,text)} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden="true" className="size-4"/> Share on X</a></div>
  </>}
  <p role="status" className="text-sm text-fg-secondary">{message}</p></div>
 </dialog>;
}
export function PublishedWorkShareButton({url,shareData,workKind}:{url:string;shareData?:PublicShareData;workKind?:WorkKind}){
 const [open,setOpen]=useState(false),trigger=useRef<HTMLButtonElement>(null);
 return <><button ref={trigger} type="button" onClick={()=>setOpen(true)} className={accountSecondaryButtonClass} aria-label={"Share "+(shareData?.kind??workKind??"public work")}><Share2 aria-hidden="true" className="size-4"/> Share</button>
 {open&&<PublishedWorkShareDialog url={url} shareData={shareData} workKind={workKind} onClose={()=>{setOpen(false);requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));}}/>}</>;
}
