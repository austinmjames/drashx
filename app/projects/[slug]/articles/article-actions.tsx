"use client";
import { ButtonProgress } from "@/app/components/button-progress";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { useRouter } from "next/navigation";
import { changeManagedArticle } from "./actions";
import { ModalDialog } from "@/app/components/modal-dialog";
import { StatusNotice } from "@/app/components/status-notice";
import { showActionToast } from "@/app/components/action-toast";

const control="inline-flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-40 disabled:cursor-wait";
export function ArticleActions({slug,id,canUp,canDown}:{slug:string;id:number;canUp:boolean;canDown:boolean}){
  const router=useRouter(),[pending,start]=useTransition(),[error,setError]=useState("");
  const [active,setActive]=useState<"delete"|"up"|"down"|null>(null), running=useRef(false), confirmButton=useRef<HTMLButtonElement>(null);
  const [confirm,setConfirm]=useState(false),trigger=useRef<HTMLButtonElement>(null),cancel=useRef<HTMLButtonElement>(null);
  useEffect(()=>{if(confirm&&error&&!pending)confirmButton.current?.focus({preventScroll:true});},[confirm,error,pending]);
  function close(restore=true){
    setConfirm(false);setError("");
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
  </div>{confirm&&<ModalDialog title="Delete article?" description="This deletes the article and its private notes." onClose={()=>{if(!pending&&!running.current)close();}} busy={pending} initialFocus={cancel}
    footer={<>
      <button ref={cancel} type="button" className={accountSecondaryButtonClass+" disabled:opacity-45"} disabled={pending} onClick={()=>close()}>Cancel</button>
      <button ref={confirmButton} type="button" className={accountSecondaryButtonClass+" text-status-error disabled:opacity-45 disabled:cursor-wait"} disabled={pending} aria-busy={active==="delete"||undefined} onClick={()=>act("delete")}><ButtonProgress pending={active==="delete"}>Delete article</ButtonProgress></button>
    </>}>
    {active==="delete"&&<p role="status" className="sr-only">Deleting article…</p>}
    {error&&<StatusNotice tone="error">{error}</StatusNotice>}
  </ModalDialog>}{!confirm&&error&&<StatusNotice tone="error">{error}</StatusNotice>}</div>;
}
