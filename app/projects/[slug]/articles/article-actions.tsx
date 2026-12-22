"use client";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { useRouter } from "next/navigation";
import { changeManagedArticle } from "./actions";
import { StatusNotice } from "@/app/components/status-notice";
import { showActionToast } from "@/app/components/action-toast";

const control="inline-flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-40 disabled:cursor-wait";
export function ArticleActions({slug,id,canUp,canDown}:{slug:string;id:number;canUp:boolean;canDown:boolean}){
  const router=useRouter(),[pending,start]=useTransition(),[error,setError]=useState("");
  const [active,setActive]=useState<"delete"|"up"|"down"|null>(null), running=useRef(false), confirmButton=useRef<HTMLButtonElement>(null);
  const [confirm,setConfirm]=useState(false),dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null),cancel=useRef<HTMLButtonElement>(null),title=useId();
  useEffect(()=>{if(confirm){dialog.current?.showModal();cancel.current?.focus();}},[confirm]);
  useEffect(()=>{if(confirm&&error&&!pending)confirmButton.current?.focus({preventScroll:true});},[confirm,error,pending]);
  function close(restore=true){
    dialog.current?.close();setConfirm(false);setError("");
    if(restore)requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));
  }
  function act(kind:"delete"|"up"|"down"){
    if(pending||running.current)return;
    running.current=true;
    setActive(kind);setError("");
    start(async()=>{
      try{
        const result=await changeManagedArticle(slug,id,kind);
        if(result.error){setError(result.error);return;}
        if(result.href){
          if(kind==="delete"){
            close(false);
            document.getElementById("article-manager-heading")?.focus({preventScroll:true});
          }
          router.replace(result.href);router.refresh();showActionToast(kind==="delete"?"Article deleted.":"Article order updated.");
        } else setError("The article could not be changed. Try again.");
      }catch{setError("The article could not be changed. Try again.");}
      finally{running.current=false;setActive(null);}
    });
  }
  return <div className="grid min-w-0 gap-1"><div className="flex flex-wrap items-center gap-1">
    <button type="button" className={control} title="Move article up" aria-label="Move article up" disabled={pending||!canUp} aria-busy={active==="up"||undefined} onClick={()=>act("up")}><ArrowUp aria-hidden="true" className="size-4"/></button>
    <button type="button" className={control} title="Move article down" aria-label="Move article down" disabled={pending||!canDown} aria-busy={active==="down"||undefined} onClick={()=>act("down")}><ArrowDown aria-hidden="true" className="size-4"/></button>
    <button ref={trigger} type="button" className={control+" text-status-error"} title="Delete article" aria-label="Delete article" disabled={pending} onClick={()=>{setError("");setConfirm(true);}}><Trash2 aria-hidden="true" className="size-4"/></button>
  </div>{confirm&&<dialog ref={dialog} aria-labelledby={title} onCancel={e=>{e.preventDefault();if(!pending&&!running.current)close();}}
    className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-md-dialog p-6 text-fg-primary shadow-xl backdrop:bg-scrim/50">
    <h2 id={title} className="mb-2 text-xl font-semibold">Delete article?</h2>
    <p className="mb-5 text-sm leading-6 text-fg-secondary">This deletes the article and its private notes.</p>
    <div className="flex flex-wrap justify-end gap-2">
      <button ref={cancel} type="button" className={accountSecondaryButtonClass+" disabled:opacity-45"} disabled={pending} onClick={()=>close()}>Cancel</button>
      <button ref={confirmButton} type="button" className={accountSecondaryButtonClass+" text-status-error disabled:opacity-45 disabled:cursor-wait"} disabled={pending} aria-busy={active==="delete"||undefined} onClick={()=>act("delete")}>{active==="delete"?"Deleting…":"Delete article"}</button>
    </div>
    {active==="delete"&&<p role="status" className="mt-2 text-sm text-fg-secondary">Deleting article…</p>}
    {error&&<StatusNotice tone="error">{error}</StatusNotice>}
  </dialog>}{!confirm&&error&&<StatusNotice tone="error">{error}</StatusNotice>}</div>;
}
