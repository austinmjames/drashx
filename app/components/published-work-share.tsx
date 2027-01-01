"use client";

import {useEffect,useRef,useState} from "react";
import {Code,Copy,Share2,ExternalLink,RotateCcw,Download,Image as ImageIcon} from "lucide-react";
import {accountSecondaryButtonClass,accountControlClass,accountButtonClass} from "./account-fields";
import {composePublicWorkShare,isShareKind,nativePublicWorkShare,xPublicWorkShareUrl,type PublicShareData,type ShareKind,type ShareVerseChoice,type ShareVerseText} from "@/lib/public-work-sharing";
import {workEmbedCode} from "@/lib/public-work-embed";
import {isPublicWorkId} from "@/lib/public-work-publication";
import {actionButtonClass} from "./action-button";
import {ModalDialog} from "./modal-dialog";
import {Skeleton} from "./skeleton";

function shareId(url:string){
 try{const p=new URL(url);const match=p.pathname.match(/^\/(published-works|shared-works|published-research)\/([^/]+)$/);return ["http:","https:"].includes(p.protocol)&&match&&isPublicWorkId(match[2])&&!p.search&&!p.hash&&!p.username&&!p.password?{route:match[1],id:match[2]}:null;}catch{return null;}
}
function readShare(value:unknown,url:string):PublicShareData|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;const r=value as Record<string,unknown>;
 if(r.url!==url||!isShareKind(r.kind)||typeof r.title!=="string"||!r.title.trim()||typeof r.reference!=="string"||typeof r.excerpt!=="string"||!(r.projectTag===null||typeof r.projectTag==="string"&&/^#[\p{L}\p{N}\p{M}_]+$/u.test(r.projectTag)))return null;
 const v=r.verseText;let verseText:ShareVerseText|null=null;
 if(v&&typeof v==="object"&&!Array.isArray(v)){const t=v as Record<string,unknown>;if((t.english===null||typeof t.english==="string"&&t.english.length<=1000)&&(t.original===null||typeof t.original==="string"&&t.original.length<=1000)&&typeof t.reference==="string"&&t.reference.length<=300&&typeof t.translationTitle==="string"&&t.translationTitle.length<=300)verseText={english:t.english as string|null,original:t.original as string|null,reference:t.reference,translationTitle:t.translationTitle};}
 return {url,title:r.title,kind:r.kind,reference:r.reference,excerpt:r.excerpt,verseText,projectTag:r.projectTag as string|null,religionTag:typeof r.religionTag==="string"&&/^[\p{L}\p{N}\p{M}_]+$/u.test(r.religionTag)?r.religionTag:null};
}
class UnavailableShareCard extends Error {}
async function fetchShareCard(url:string,signal:AbortSignal):Promise<Blob>{
 const id=shareId(url);if(!id)throw new UnavailableShareCard();
 const response=await fetch("/"+id.route+"/"+id.id+"/card.png",{cache:"no-store",credentials:"same-origin",redirect:"error",signal});
 if(response.status===404||response.status===410)throw new UnavailableShareCard();
 if(!response.ok||response.headers.get("content-type")?.split(";")[0]!=="image/png")throw Error("Card unavailable");
 const body=await response.blob(),card=body.type==="image/png"?body:new Blob([body],{type:"image/png"});
 if(card.size<24||card.size>8*1024*1024)throw Error("Invalid image");
 const header=new DataView(await card.slice(0,24).arrayBuffer());
 if(header.getUint32(0)!==0x89504e47||header.getUint32(4)!==0x0d0a1a0a||header.getUint32(16)!==1200||header.getUint32(20)!==630)throw Error("Invalid card image");
 return card;
}
function cardHtml(card:Blob,url:string):Promise<Blob>{
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onerror=()=>reject(reader.error);
  reader.onload=()=>{
   if(typeof reader.result!=="string"||!reader.result.startsWith("data:image/png;base64,")){reject(Error("Invalid image"));return;}
   const href=url.replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
   resolve(new Blob(['<p><img src="'+reader.result+'" alt="DrashX share card"></p><p><a href="'+href+'">Read more on DrashX</a></p>'],{type:"text/html"}));
  };
  reader.readAsDataURL(card);
 });
}
export function PublishedWorkShareDialog({url,onClose,shareData,workKind}:{url:string;onClose:()=>void;shareData?:PublicShareData;workKind?:ShareKind}){
 const close=useRef<HTMLButtonElement>(null),link=useRef<HTMLInputElement>(null),draftRef=useRef<HTMLTextAreaElement>(null);
 const cardOperation=useRef<AbortController|null>(null);
 const [cardBusy,setCardBusy]=useState(false);
 const [embedShown,setEmbedShown]=useState(false);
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
  void fetchApproved();return()=>{active=false;ctrl.abort();cardOperation.current?.abort();cardOperation.current=null;};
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
 async function staticCard(action:"copy"|"download"){
  if(!data||data.url!==url||cardOperation.current)return;
  if(action==="copy"&&(typeof ClipboardItem==="undefined"||typeof navigator.clipboard?.write!=="function")){
   setMessage("Image copying is not supported here. Use Download card and Copy link instead.");return;
  }
  const ctrl=new AbortController();cardOperation.current=ctrl;setCardBusy(true);setMessage("");
  const timer=setTimeout(()=>ctrl.abort(),15000);
  const card=fetchShareCard(data.url,ctrl.signal);
  // A user gesture must start clipboard.write synchronously (including WebKit).
  // All MIME representations depend on a fresh, approved PNG response; if it is
  // withdrawn, none can succeed. No private draft or user-edited post is copied.
  void card.catch(()=>{});
  try{
   if(action==="copy"){
    const plain=card.then(()=>new Blob([data.url],{type:"text/plain"}));
    void plain.catch(()=>{});
    const representations:Record<string,Promise<Blob>>={};
    if(typeof ClipboardItem.supports!=="function"||ClipboardItem.supports("text/html")){
     const html=card.then(value=>cardHtml(value,data.url));void html.catch(()=>{});representations["text/html"]=html;
    }
    representations["image/png"]=card;representations["text/plain"]=plain;
    await navigator.clipboard.write([new ClipboardItem(representations)]);
    await card;
    if(!ctrl.signal.aborted)setMessage("Image and clean link copied. If your editor pastes only one, use Download card and Copy link.");
   }else{
    const image=await card;if(ctrl.signal.aborted)return;
    const objectUrl=URL.createObjectURL(image),anchor=document.createElement("a");
    anchor.href=objectUrl;anchor.download="drashx-share-card.png";document.body.append(anchor);anchor.click();anchor.remove();
    setTimeout(()=>URL.revokeObjectURL(objectUrl),30000);
    setMessage("Card download started. Copy the clean link to include it in your post.");
   }
  }catch{
   // Clipboard engines can wrap a rejected representation in NotAllowedError.
   // Inspect the original fetch outcome before offering a permission fallback.
   const cause=await card.then(()=>null,error=>error);
   if(cardOperation.current===ctrl){
    if(cause instanceof UnavailableShareCard){setData(null);setMessage(linkOnly?"This shared copy is no longer available.":"This public copy is no longer available.");}
    else setMessage(cause?"The approved image could not be loaded. Try again.":"Image copying is unavailable. Use Download card and Copy link instead.");
   }
  }finally{
   clearTimeout(timer);
   if(cardOperation.current===ctrl){cardOperation.current=null;setCardBusy(false);}
  }
 }
 async function share(){
  if(!data)return;const result=await nativePublicWorkShare(typeof navigator.share==="function"?navigator.share.bind(navigator):undefined,data,text);
  if(result==="fallback"){setNativeFailed(true);setMessage("Use Copy share text or open the social composer.");}
  else if(result==="shared")onClose();
 }
 const embed=data?.kind==="commentary"&&shareId(data.url)?.route==="published-works"?workEmbedCode(data.url,data.title):null;
 async function copyEmbed(){
  if(!embed)return;
  try{await navigator.clipboard.writeText(embed);setMessage("Embed code copied.");}catch{setEmbedShown(true);setMessage("Select and copy the embed code.");}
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
    <div className="flex flex-wrap gap-2"><button type="button" disabled={cardBusy} aria-busy={cardBusy} className={accountButtonClass} onClick={()=>void staticCard("copy")}><ImageIcon aria-hidden="true" className="size-4"/> Copy image + link</button><button type="button" disabled={cardBusy} className={accountSecondaryButtonClass} onClick={()=>void staticCard("download")}><Download aria-hidden="true" className="size-4"/> Download card</button></div>
    <p className="text-xs text-fg-secondary">The card uses the approved copy, not your edited post. If only one format pastes, download the card and copy the link separately.</p>
    <div className="flex flex-wrap gap-2">{nativeAvailable&&<button type="button" className={accountSecondaryButtonClass} disabled={cardBusy} onClick={()=>void share()}><Share2 aria-hidden="true" className="size-4"/> Share</button>}<button type="button" className={accountSecondaryButtonClass} disabled={cardBusy} onClick={()=>void copy(text+"\n\n"+data.url,draftRef.current,"Share text")}><Copy aria-hidden="true" className="size-4"/> Copy share text</button><button type="button" className={accountSecondaryButtonClass} disabled={cardBusy} onClick={()=>void copy(data.url,link.current,linkLabel)}><Copy aria-hidden="true" className="size-4"/> Copy link</button>{embed&&<button type="button" className={accountSecondaryButtonClass} disabled={cardBusy} onClick={()=>void copyEmbed()}><Code aria-hidden="true" className="size-4"/> Copy embed code</button>}<a className={accountSecondaryButtonClass} href={xPublicWorkShareUrl(data,text)} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden="true" className="size-4"/> Share on X</a></div>
    {embed&&embedShown&&<label className="grid min-w-0 gap-1 text-sm">Embed code<textarea readOnly value={embed} rows={4} dir="ltr" className={accountControlClass+" min-w-0"} onFocus={e=>e.currentTarget.select()}/></label>}
  </>}
  <p role="status" className="text-sm text-fg-secondary">{message}</p></div>
 </ModalDialog>;
}
export function PublishedWorkShareButton({url,shareData,workKind}:{url:string;shareData?:PublicShareData;workKind?:ShareKind}){
 const [open,setOpen]=useState(false),trigger=useRef<HTMLButtonElement>(null);
 return <><button ref={trigger} type="button" onClick={()=>setOpen(true)} className={accountSecondaryButtonClass} aria-label={"Share "+(shareData?.kind??workKind??"public work")}><Share2 aria-hidden="true" className="size-4"/> Share</button>
 {open&&<PublishedWorkShareDialog url={url} shareData={shareData} workKind={workKind} onClose={()=>{setOpen(false);requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));}}/>}</>;
}
