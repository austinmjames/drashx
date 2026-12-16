"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, FilePenLine, GripVertical, Pencil, Trash2 } from "lucide-react";
import { useId, useRef, useState, useTransition, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { StatusNotice } from "@/app/components/status-notice";
import { showActionToast } from "@/app/components/action-toast";
import type { IntroductionTab } from "@/lib/introduction-scope";

export type IntroPanelTab = IntroductionTab & { entries:{key:string; title:string; add:string; articles:{id:number; title:string; href:string; preview:string}[]}[] };
type Move = (id:number, delta:-1|1|null,target:number|null)=>Promise<{error?:string}>;
const arrowClass="inline-flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-focus-ring hover:bg-md-surface-high";

export function IntroPanel({ tabs, current, onSelect, onNavigate, canEdit, move, remove }: {
  tabs:IntroPanelTab[];current:string;onSelect:(key:string)=>void;onNavigate?:()=>void;canEdit:boolean;move:Move;remove:(id:number)=>Promise<{error?:string}>;
}) {
  const id=useId();
  const refs=useRef<Array<HTMLButtonElement|null>>([]);
  const router=useRouter();
  const [pending,start]=useTransition();
  const [error,setError]=useState("");
  const active=tabs.findIndex(t=>t.kind===current||t.choices.some(c=>c.key===current));
  const index=active<0?0:active;
  const tab=tabs[index];
  if(!tab)return null;
  const select=(i:number)=>onSelect(tabs[i].kind);
  function key(e:KeyboardEvent<HTMLButtonElement>, i:number){
    const next=e.key==="ArrowRight"?(i+1)%tabs.length:e.key==="ArrowLeft"?(i+tabs.length-1)%tabs.length:
      e.key==="Home"?0:e.key==="End"?tabs.length-1:null;
    if(next===null)return;
    e.preventDefault();select(next);refs.current[next]?.focus();
  }
  function reorder(id:number,direction:-1|1|null,target:number|null){
    if(pending)return;
    setError("");
    start(async()=>{
      try{const result=await move(id,direction,target);
        if(result.error)setError(result.error);
        else{showActionToast("Introduction order saved.");router.refresh();}
      }catch{setError("The introduction could not be moved.");}
    });
  }
  function erase(id:number){
    if(pending||!window.confirm("Delete this article and its private notes?"))return;
    start(async()=>{
      try{const result=await remove(id);
        if(result.error)setError(result.error);
        else{showActionToast("Introduction deleted.");router.refresh();}
      }catch{setError("The introduction could not be deleted.");}
    });
  }
  return <div className="grid min-w-0 gap-3">
    <div role="tablist" aria-label="Introduction categories" className="flex flex-wrap gap-1 rounded-2xl bg-canvas p-1">
      {tabs.map((item,i)=><button ref={el=>{refs.current[i]=el;}} role="tab" type="button" key={item.kind}
        id={`${id}-tab-${i}`} aria-selected={index===i} aria-controls={`${id}-panel`} tabIndex={index===i?0:-1}
        onKeyDown={e=>key(e,i)} onClick={()=>select(i)}
        className="min-h-11 min-w-11 flex-1 rounded-xl px-2 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-focus-ring aria-selected:bg-md-secondary-container aria-selected:text-md-on-secondary-container">
        {item.shortLabel}
      </button>)}
    </div>
    {error&&<StatusNotice tone="error">{error}</StatusNotice>}
    <section role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${index}`} className="grid gap-4">
      {tab.entries.length===0&&<p className="text-sm text-fg-secondary">No Parshah is available for this chapter.</p>}
      {tab.entries.map(group=><section key={group.key} className="grid min-w-0 gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">{group.title}</h3>
          {canEdit&&<Link href={group.add} onNavigate={onNavigate} className={accountSecondaryButtonClass}><FilePenLine aria-hidden="true" className="size-4"/> Add article</Link>}
        </div>
        {group.articles.length===0?<p className="text-sm text-fg-secondary">No articles yet.</p>:
          <ol className="grid gap-1">
            {group.articles.map((item,i)=><li key={item.id}
              onDragOver={e=>{if(canEdit&&e.dataTransfer.types.includes(`application/x-drashx-intro-${group.key}`))e.preventDefault();}}
              onDrop={e=>{if(!canEdit)return;const origin=Number(e.dataTransfer.getData(`application/x-drashx-intro-${group.key}`));
                if(!Number.isSafeInteger(origin)||origin<=0||origin===item.id)return;e.preventDefault();reorder(origin,null,item.id);}}
              className="flex min-w-0 flex-wrap items-center gap-1 rounded-xl bg-canvas px-2">
              <Link href={item.href} onNavigate={onNavigate} className="inline-flex min-h-11 min-w-0 flex-1 items-center break-words rounded-lg px-1 text-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring">{item.title}</Link>
              {canEdit&&
                <div className="flex shrink-0 flex-wrap">
                  <Link href={item.href+"?mode=edit"} onNavigate={onNavigate} className={arrowClass} title="Edit article" aria-label={`Edit ${item.title}`}><Pencil className="size-4" aria-hidden="true"/></Link>
                  <button type="button" className={arrowClass} disabled={pending} title="Delete article" aria-label={`Delete ${item.title}`} onClick={()=>erase(item.id)}><Trash2 className="size-4" aria-hidden="true"/></button>
                  {group.articles.length>1&&<>

                  <span aria-hidden="true" title="Drag to reorder" draggable={!pending} className="hidden size-11 cursor-grab items-center justify-center md:inline-flex"
                    onDragStart={e=>{e.dataTransfer.setData(`application/x-drashx-intro-${group.key}`,String(item.id));e.dataTransfer.effectAllowed="move";}}>
                    <GripVertical className="size-4"/>
                  </span>
                  {i>0&&<button type="button" className={arrowClass} disabled={pending} title="Move up" aria-label={`Move ${item.title} up`} onClick={()=>reorder(item.id,-1,null)}><ArrowUp className="size-4" aria-hidden="true"/></button>}
                  {i<group.articles.length-1&&<button type="button" className={arrowClass} disabled={pending} title="Move down" aria-label={`Move ${item.title} down`} onClick={()=>reorder(item.id,1,null)}><ArrowDown className="size-4" aria-hidden="true"/></button>}
                  </>}
                </div>}
              <details className="w-full min-w-0 px-1 pb-2">
                <summary className="min-h-11 cursor-pointer py-3 text-sm text-fg-secondary-elevated">Preview</summary>
                <p className="whitespace-pre-wrap break-words text-sm">{item.preview}</p>
                <Link href={item.href} onNavigate={onNavigate} className="inline-flex min-h-11 items-center text-sm font-medium underline">Read article and notes</Link>
              </details>
            </li>)}
          </ol>}
      </section>)}
    </section>
  </div>;
}
