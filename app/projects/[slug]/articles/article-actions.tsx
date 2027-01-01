"use client";
import { actionButtonClass } from "@/app/components/action-button";
import { ButtonProgress } from "@/app/components/button-progress";
import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, Ellipsis, MapPin, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { changeManagedArticle } from "./actions";
import { ModalDialog } from "@/app/components/modal-dialog";
import { StatusNotice } from "@/app/components/status-notice";
import { showActionToast } from "@/app/components/action-toast";
import { ArticleLocation, type ArticleLocationSettings } from "./article-location";

type Change="delete"|"up"|"down"|"start"|"end";
const item="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-start text-sm font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-50";
export function ArticleActions({slug,id,canUp,canDown,atEnd,location}:{slug:string;id:number;canUp:boolean;canDown:boolean;/** Leave out where placement is not installed. */atEnd?:boolean;location?:ArticleLocationSettings}){
  const router=useRouter(),[pending,start]=useTransition(),[error,setError]=useState("");
  const [active,setActive]=useState<Change|null>(null), running=useRef(false), confirmButton=useRef<HTMLButtonElement>(null);
  const [view,setView]=useState<"actions"|"delete"|"location"|null>(null),trigger=useRef<HTMLButtonElement>(null),cancel=useRef<HTMLButtonElement>(null);
  const restoreAfterRefresh=useRef(false);
  useEffect(()=>{if(!pending&&view===null&&restoreAfterRefresh.current){restoreAfterRefresh.current=false;requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));}},[pending,view]);
  useEffect(()=>{if(view==="delete"&&error&&!pending)confirmButton.current?.focus({preventScroll:true});},[view,error,pending]);
  function close(restore=true){
    setView(null);setError("");
    if(restore)requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));
  }
  function act(kind:Change){
    if(pending||running.current)return;
    running.current=true;
    setActive(kind);setError("");
    start(async()=>{
      try{
        const result=await changeManagedArticle(slug,id,kind);
        if(result.error){setError(result.error);return;}
        if(result.href){
          restoreAfterRefresh.current=kind!=="delete";
          close(false);
          if(kind==="delete")document.getElementById("article-manager-heading")?.focus({preventScroll:true});
          if(kind==="delete")router.replace(result.href);router.refresh();showActionToast(kind==="delete"?"Article deleted.":kind==="start"?"Article moved to the beginning.":kind==="end"?"Article moved to the end.":"Article order updated.");
        } else setError("The article could not be changed. Try again.");
      }catch{setError("The article could not be changed. Try again.");}
      finally{running.current=false;setActive(null);}
    });
  }
  return <div className="shrink-0">
    <button ref={trigger} type="button" className={actionButtonClass("quiet",true)} aria-label="Article options" title="Article options" aria-haspopup="dialog" aria-expanded={view!==null} aria-disabled={pending||undefined} onClick={()=>{if(pending||running.current)return;setError("");setView("actions");}}><Ellipsis aria-hidden="true" className="size-5"/></button>
    {view==="actions"&&<ModalDialog key="actions" sheet title="Article options" closeLabel="Close article options" busy={pending} onClose={()=>{if(!pending&&!running.current)close();}}>
      <div className="grid gap-1">
        {canUp&&<button type="button" className={item} disabled={pending} aria-busy={active==="up"||undefined} onClick={()=>act("up")}><ButtonProgress pending={active==="up"}><ArrowUp aria-hidden="true" className="size-4"/> Move article up</ButtonProgress></button>}
        {canDown&&<button type="button" className={item} disabled={pending} aria-busy={active==="down"||undefined} onClick={()=>act("down")}><ButtonProgress pending={active==="down"}><ArrowDown aria-hidden="true" className="size-4"/> Move article down</ButtonProgress></button>}
        {atEnd!==undefined&&<button type="button" className={item} disabled={pending} aria-busy={active==="start"||active==="end"||undefined} onClick={()=>act(atEnd?"start":"end")}><ButtonProgress pending={active==="start"||active==="end"}>{atEnd?<ArrowUpToLine aria-hidden="true" className="size-4"/>:<ArrowDownToLine aria-hidden="true" className="size-4"/>} {atEnd?"Put at the beginning":"Put at the end"}</ButtonProgress></button>}
        {location&&<button type="button" className={item} disabled={pending} onClick={()=>{setError("");setView("location");}}><MapPin aria-hidden="true" className="size-4"/> Change location</button>}
        <div className="border-t border-border-subtle pt-1"><button type="button" className={item+" text-status-error"} disabled={pending} onClick={()=>{setError("");setView("delete");}}><Trash2 aria-hidden="true" className="size-4"/> Delete article</button></div>
      </div>
      {error&&<StatusNotice tone="error">{error}</StatusNotice>}
    </ModalDialog>}
    {view==="location"&&location&&<ArticleLocation slug={slug} id={id} {...location} onClose={()=>close()}/>}
    {view==="delete"&&<ModalDialog key="delete" title="Delete article?" description="This deletes the article and its project discussion notes." onClose={()=>{if(!pending&&!running.current)close();}} busy={pending} initialFocus={cancel}
      footer={<><button ref={cancel} type="button" className={actionButtonClass("quiet")} disabled={pending} onClick={()=>close()}>Cancel</button>
      <button ref={confirmButton} type="button" className={actionButtonClass("tonal")+" text-status-error"} disabled={pending} aria-busy={active==="delete"||undefined} onClick={()=>act("delete")}><ButtonProgress pending={active==="delete"}>Delete article</ButtonProgress></button></>}>
      {active==="delete"&&<p role="status" className="sr-only">Deleting article…</p>}
      {error&&<StatusNotice tone="error">{error}</StatusNotice>}
    </ModalDialog>}
  </div>;
}
