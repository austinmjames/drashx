"use client";

import {useEffect,useRef,useState} from "react";
import {Copy,Share2,ExternalLink,RotateCcw} from "lucide-react";
import {accountSecondaryButtonClass,accountControlClass,accountButtonClass} from "./account-fields";
import {composePublicWorkShare,nativePublicWorkShare,xPublicWorkShareUrl,type PublicShareData,type ShareVerseChoice,type ShareVerseText} from "@/lib/public-work-sharing";
import {isPublicWorkId,isWorkKind,type WorkKind} from "@/lib/public-work-publication";
import {actionButtonClass} from "./action-button";
import {ModalDialog} from "./modal-dialog";
import {Skeleton} from "./skeleton";

function shareId(url:string){
 try{const p=new URL(url);const match=p.pathname.match(/^\/(published-works|shared-works)\/([^/]+)$/);return match&&isPublicWorkId(match[2])&&!p.search&&!p.hash&&!p.username&&!p.password?{route:match[1],id:match[2]}:null;}catch{return null;}
}
function readShare(value:unknown,url:string):PublicShareData|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;const r=value as Record<string,unknown>;
 if(r.url!==url||!isWorkKind(r.kind)||typeof r.title!=="string"||!r.title.trim()||typeof r.reference!=="string"||typeof r.excerpt!=="string"||!(r.projectTag===null||typeof r.projectTag==="string"&&/^#[\p{L}\p{N}\p{M}_]+$/u.test(r.projectTag)))return null;
 const v=r.verseText;let verseText:ShareVerseText|null=null;
 if(v&&typeof v==="object"&&!Array.isArray(v)){const t=v as Record<string,unknown>;if((t.english===null||typeof t.english==="string"&&t.english.length<=1000)&&(t.original===null||typeof t.original==="string"&&t.original.length<=1000)&&typeof t.reference==="string"&&t.reference.length<=300&&typeof t.translationTitle==="string"&&t.translationTitle.length<=300)verseText={english:t.english as string|null,original:t.original as string|null,reference:t.reference,translationTitle:t.translationTitle};}
 return {url,title:r.title,kind:r.kind,reference:r.reference,excerpt:r.excerpt,verseText,projectTag:r.projectTag as string|null,religionTag:typeof r.religionTag==="string"&&/^[\p{L}\p{N}\p{M}_]+$/u.test(r.religionTag)?r.religionTag:null};
}
export function PublishedWorkShareDialog({url,onClose,shareData,workKind}:{url:string;onClose:()=>void;shareData?:PublicShareData;workKind?:WorkKind}){
 const close=useRef<HTMLButtonElement>(null),link=useRef<HTMLInputElement>(null),draftRef=useRef<HTMLTextAreaElement>(null);
 const [nativeFailed,setNativeFailed]=useState(false);
 const [message,setMessage]=useState(""),[data,setData]=useState<PublicShareData|null>(null),[loading,setLoading]=useState(true);
 const [religion,setReligion]=useState(""),[includeProject,setIncludeProject]=useState(true),[text,setText]=useState("");
 const [verseChoice,setVerseChoice]=useState<ShareVerseChoice>("none");
 const initialKind=shareData?.kind??workKind;
 const linkOnly=shareId(url)?.route==="shared-works";
 const linkLabel=linkOnly?"Share link":"Public link";
 useEffect(()=>{
  const id=shareId(url);const ctrl=new AbortController();let active=true;
  async function fetchApproved(){
   try{
    if(!id)throw Error("Invalid share");
    const r=await fetch("/api/"+id.route+"/"+id.id+"/share",{cache:"no-store",signal:ctrl.signal});
    const safe=r.ok?readShare(await r.json(),url):null;
    if(active){setData(safe);setVerseChoice("none");setReligion(safe?.religionTag??"");setText(safe?composePublicWorkShare(safe,{includeProject:true,religion:safe.religionTag??""}):"");setMessage(safe?"":linkOnly?"This shared copy is no longer available.":"This public copy is no longer available.");}
   }catch{if(active)setMessage("The approved copy could not be verified. Try reopening the share options.");}
   finally{if(active)setLoading(false);}
  }
  void fetchApproved();return()=>{active=false;ctrl.abort();};
 },[url,linkOnly]);
 function applyOptions(nextReligion:string,nextProject:boolean,nextVerse:ShareVerseChoice){
  if(!data)return;
  const old=composePublicWorkShare(data,{religion,includeProject,verse:verseChoice});
  if(text===old)setText(composePublicWorkShare(data,{religion:nextReligion,includeProject:nextProject,verse:nextVerse}));
  else setMessage("Your edited text was kept. Use Reset suggested text to apply the changes.");
  setReligion(nextReligion);setIncludeProject(nextProject);setVerseChoice(nextVerse);
 }
 async function copy(value:string,field:HTMLInputElement|HTMLTextAreaElement|null,label:string){
  try{await navigator.clipboard.writeText(value);setMessage(label+" copied.");}catch{field?.focus();field?.select();setMessage(label==="Share text"?"Copy the selected text, then copy the link separately.":"Select and copy the link.");}
 }
 async function share(){
  if(!data)return;const result=await nativePublicWorkShare(typeof navigator.share==="function"?navigator.share.bind(navigator):undefined,data,text);
  if(result==="fallback"){setNativeFailed(true);setMessage("Use Copy share text or open the social composer.");}
  else if(result==="shared")onClose();
 }
 const kind=data?.kind??initialKind??"commentary";
 const nativeAvailable=Boolean(data&&!nativeFailed&&typeof navigator!=="undefined"&&typeof navigator.share==="function");
 return <ModalDialog title={linkOnly?"Share "+kind+" by link":"Share public "+kind} initialFocus={close} onClose={onClose}
  description={linkOnly?"Anyone with this link can read the approved copy. It is not listed in DrashX search; the project and other content stay private.":"This link opens only the approved public copy, not the private project or its other content."}
  footer={<button ref={close} type="button" onClick={onClose} className={actionButtonClass("quiet")} aria-label="Close share options">Close</button>}>
  <div className="mt-3 grid min-w-0 gap-3">
  {loading?<div aria-busy="true" aria-label="Loading public share" className="grid gap-2"><Skeleton className="h-32 w-full"/><Skeleton className="h-11 w-full"/></div>:data&&<>
    <label className="grid gap-1 text-sm">Share text<textarea ref={draftRef} dir="auto" value={text} onChange={e=>setText(e.target.value)} maxLength={2000} rows={5} className={accountControlClass+" min-h-32 resize-y"}/></label>
    <div className="grid gap-2 rounded-2xl bg-md-surface-container p-3">
      {data.kind==="commentary"&&data.verseText&&<label className="grid gap-1 text-sm">Include verse text<select value={verseChoice} className={accountControlClass} onChange={e=>applyOptions(religion,includeProject,e.target.value as ShareVerseChoice)}><option value="none">No verse text</option>{data.verseText.english&&<option value="english">English translation</option>}{data.verseText.original&&<option value="original">Original text</option>}{data.verseText.english&&data.verseText.original&&<option value="both">English and original</option>}</select><span className="text-xs text-fg-secondary">From the public source edition; included in the post text, not your project translation.</span></label>}
      <label className="grid gap-1 text-sm">Religion hashtag (optional)<input value={religion} maxLength={40} onChange={e=>applyOptions(e.target.value,includeProject,verseChoice)} placeholder="e.g. Judaism" className={accountControlClass}/></label>
      {data.projectTag&&<label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={includeProject} onChange={e=>applyOptions(religion,e.target.checked,verseChoice)} className="size-5"/> Include {data.projectTag}</label>}
      <button type="button" className="flex min-h-11 w-fit items-center gap-2 text-sm font-medium text-fg-primary" onClick={()=>{setText(composePublicWorkShare(data,{religion,includeProject,verse:verseChoice}));setMessage("Suggested share text restored.");}}><RotateCcw aria-hidden="true" className="size-4"/> Reset suggested text</button>
    </div>
    <label className="grid min-w-0 gap-1 text-sm">{linkLabel}<input ref={link} value={data.url} readOnly className={accountControlClass+" min-w-0"} onFocus={e=>e.currentTarget.select()}/></label>
    <div className="flex flex-wrap gap-2">{nativeAvailable&&<button type="button" className={accountButtonClass} onClick={()=>void share()}><Share2 aria-hidden="true" className="size-4"/> Share</button>}<button type="button" className={nativeAvailable?accountSecondaryButtonClass:accountButtonClass} onClick={()=>void copy(text+"\n\n"+data.url,draftRef.current,"Share text")}><Copy aria-hidden="true" className="size-4"/> Copy share text</button><button type="button" className={accountSecondaryButtonClass} onClick={()=>void copy(data.url,link.current,linkLabel)}><Copy aria-hidden="true" className="size-4"/> Copy link</button><a className={accountSecondaryButtonClass} href={xPublicWorkShareUrl(data,text)} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden="true" className="size-4"/> Share on X</a></div>
  </>}
  <p role="status" className="text-sm text-fg-secondary">{message}</p></div>
 </ModalDialog>;
}
export function PublishedWorkShareButton({url,shareData,workKind}:{url:string;shareData?:PublicShareData;workKind?:WorkKind}){
 const [open,setOpen]=useState(false),trigger=useRef<HTMLButtonElement>(null);
 return <><button ref={trigger} type="button" onClick={()=>setOpen(true)} className={accountSecondaryButtonClass} aria-label={"Share "+(shareData?.kind??workKind??"public work")}><Share2 aria-hidden="true" className="size-4"/> Share</button>
 {open&&<PublishedWorkShareDialog url={url} shareData={shareData} workKind={workKind} onClose={()=>{setOpen(false);requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));}}/>}</>;
}
