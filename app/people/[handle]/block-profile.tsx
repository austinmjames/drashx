"use client";

import { Ban, Flag, MoreHorizontal, Unlock } from "lucide-react";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setProfileBlock } from "@/app/actions/profile-block";
import { showActionToast } from "@/app/components/action-toast";
import { StatusNotice } from "@/app/components/status-notice";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { PUBLIC_SUPPORT_MAILTO } from "@/lib/public-support";

const actionClass="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-start text-sm text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-60";
export function MoreProfileActions({handle,initial}:{handle:string;initial:boolean|null}){
  const router=useRouter();
  const [blocked,setBlocked]=useState(initial);
  const [lastInitial,setLastInitial]=useState(initial);
  if(initial!==lastInitial){setLastInitial(initial);setBlocked(initial);}
  const [error,setError]=useState("");
  const [open,setOpen]=useState(false);
  const [pending,startTransition]=useTransition();
  const root=useRef<HTMLDivElement>(null), trigger=useRef<HTMLButtonElement>(null), menu=useRef<HTMLDivElement>(null);
  const id=useId();
  const {confirm,confirmationDialog}=useActionConfirmation();
  const Icon=blocked?Unlock:Ban;

  useEffect(()=>{
    if(!open)return;
    menu.current?.querySelector<HTMLElement>("button:not([disabled]),a[href]")?.focus();
    const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!root.current?.contains(event.target))setOpen(false);};
    document.addEventListener("pointerdown",outside);
    return ()=>document.removeEventListener("pointerdown",outside);
  },[open]);
  function closeAndFocus(){setOpen(false);trigger.current?.focus({preventScroll:true});}
  async function change(){
    if(pending||blocked===null)return;
    closeAndFocus();
    if(!blocked&&!await confirm({title:`Block @${handle}?`,description:"Replies, mentions and project invitation acceptance between you will be restricted. You can still read shared project content and unblock later.",action:"Block account",destructive:true},trigger.current))return;
    setError("");
    startTransition(async()=>{
      try{
        const result=await setProfileBlock(handle,!blocked);
        if(typeof result.blocked!=="boolean"){setError(result.error??"The change could not be saved.");return;}
        setBlocked(result.blocked);showActionToast(result.blocked?"Account blocked.":"Account unblocked.");router.refresh();
      }catch{setError("The change could not be saved. Try again.");}
    });
  }
  const reportLink=PUBLIC_SUPPORT_MAILTO+"?subject="+encodeURIComponent("Report DrashX profile @"+handle)+"&body="+encodeURIComponent("Profile: @"+handle+"\n\nReason for reporting:\n");
  return <div className="grid min-w-0 justify-items-end gap-1">
    <div ref={root} className="relative" onBlur={event=>{if(event.relatedTarget instanceof Node&&!root.current?.contains(event.relatedTarget))setOpen(false);}} onKeyDown={event=>{if(event.key==="Escape"&&open){event.preventDefault();event.stopPropagation();closeAndFocus();}}}>
      <button ref={trigger} type="button" aria-label="More profile actions" title="More" aria-expanded={open} aria-controls={id} disabled={pending} aria-busy={pending||undefined} onClick={()=>setOpen(value=>!value)} className="grid size-11 place-items-center rounded-full text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-60"><MoreHorizontal aria-hidden="true" className="size-5"/></button>
      {open&&<div ref={menu} id={id} className="absolute end-0 top-full z-30 mt-1 grid w-44 max-w-[calc(100vw-2rem)] rounded-xl border border-border-subtle bg-md-dialog p-1 shadow-lg" aria-label="More profile actions">
        {blocked!==null&&<button type="button" onClick={()=>void change()} disabled={pending} className={actionClass}><Icon aria-hidden="true" className="size-4 shrink-0"/>{blocked?"Unblock":"Block"}</button>}
        <a href={reportLink} className={actionClass} onClick={closeAndFocus}><Flag aria-hidden="true" className="size-4 shrink-0"/>Report via email</a>
      </div>}
    </div>
    {error&&<StatusNotice tone="error">{error}</StatusNotice>}
    {confirmationDialog}
  </div>;
}
