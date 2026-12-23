"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, Ellipsis, FilePenLine, Pencil, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState, useTransition, type KeyboardEvent, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { StatusNotice } from "@/app/components/status-notice";
import { showActionToast } from "@/app/components/action-toast";
import type { IntroductionTab } from "@/lib/introduction-scope";

export type IntroPanelTab = IntroductionTab & { entries:{key:string; title:string; add:string; articles:{id:number; title:string; href:string; preview:string}[]}[] };
type Move = (id:number, delta:-1|1|null,target:number|null)=>Promise<{error?:string}>;
const arrowClass="inline-flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-focus-ring hover:bg-md-surface-high disabled:cursor-wait disabled:opacity-45";

const menuItem="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-start text-sm font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:cursor-wait disabled:opacity-45";

function ArticleOptions({title, href, pending, onNavigate, onDelete}: {
  title:string; href:string; pending:boolean; onNavigate?:()=>void; onDelete:(trigger:HTMLButtonElement|null)=>void;
}) {
  const id=useId();
  const [open,setOpen]=useState(false);
  const wrap=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const edit=useRef<HTMLAnchorElement>(null);

  useEffect(()=>{
    if(!open)return;
    edit.current?.focus({preventScroll:true});
    function dismiss(event:Event){
      if(event.target instanceof Node && !wrap.current?.contains(event.target))setOpen(false);
    }
    function escape(event:globalThis.KeyboardEvent){
      if(event.key!=="Escape")return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setOpen(false);
      trigger.current?.focus();
    }
    document.addEventListener("pointerdown",dismiss);
    document.addEventListener("focusin",dismiss);
    document.addEventListener("keydown",escape,true);
    return ()=>{
      document.removeEventListener("pointerdown",dismiss);
      document.removeEventListener("focusin",dismiss);
      document.removeEventListener("keydown",escape,true);
    };
  },[open]);

  return <div ref={wrap} className="relative shrink-0">
    <button ref={trigger} type="button" className={arrowClass} aria-label={`Options for ${title}`} title="Article options"
      aria-expanded={open} aria-controls={open?id:undefined} aria-haspopup="dialog" onClick={()=>setOpen(value=>!value)}>
      <Ellipsis aria-hidden="true" className="size-5"/>
    </button>
    {open&&<div id={id} role="dialog" aria-label="Article actions"
      className="absolute end-0 top-full z-20 mt-1 grid w-44 max-w-[75vw] gap-1 rounded-2xl bg-md-dialog p-1.5 shadow-lg ring-1 ring-border-subtle">
      <Link ref={edit} href={href+"?mode=edit"} onNavigate={()=>{setOpen(false);onNavigate?.();}} className={menuItem} aria-label={`Edit ${title}`}>
        <Pencil aria-hidden="true" className="size-4 shrink-0"/> Edit article
      </Link>
      <button type="button" className={menuItem} disabled={pending} aria-label={`Delete ${title}`}
        onClick={()=>{setOpen(false);trigger.current?.focus();onDelete(trigger.current);}}>
        <Trash2 aria-hidden="true" className="size-4 shrink-0"/> Delete article
      </button>
    </div>}
  </div>;
}

export function IntroPanel({ tabs, current, onSelect, onNavigate, canEdit, move, remove }: {
  tabs:IntroPanelTab[];current:string;onSelect:(key:string)=>void;onNavigate?:()=>void;canEdit:boolean;move:Move;remove:(id:number)=>Promise<{error?:string}>;
}) {
  const id=useId();
  const refs=useRef<Array<HTMLButtonElement|null>>([]);
  const router=useRouter();
  const [pending,start]=useTransition();
  const [operation,setOperation]=useState<{id:number;kind:"move";direction:-1|1}|{id:number;kind:"delete"}|null>(null);
  const running=useRef(false);
  const {confirm,confirmationDialog}=useActionConfirmation();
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
  function reorder(event:MouseEvent<HTMLButtonElement>,id:number,direction:-1|1){
    if(pending||running.current)return;
    running.current=true;
    setOperation({id,kind:"move",direction});
    // A boundary move can remove the pressed arrow after refresh. Keep keyboard
    // focus on a stable control in the same keyed row.
    if(event.detail===0)event.currentTarget.closest("li")?.querySelector("a")?.focus({preventScroll:true});
    setError("");
    start(async()=>{
      try{const result=await move(id,direction,null);
        if(result.error)setError(result.error);
        else{showActionToast("Article order saved.");router.refresh();}
      }catch{setError("The article could not be moved.");}
      finally{running.current=false;setOperation(null);}
    });
  }
  async function erase(id:number,title:string,trigger:HTMLElement|null){
    if(pending||running.current)return;
    running.current=true;
    if(!await confirm({title:"Delete this article?",description:`“${title}” and its private notes will be permanently deleted. You cannot undo this action.`,action:"Delete article",destructive:true},trigger)){running.current=false;return;}
    setOperation({id,kind:"delete"});
    setError("");
    start(async()=>{
      try{const result=await remove(id);
        if(result.error)setError(result.error);
        else{showActionToast("Article deleted.");router.refresh();}
      }catch{setError("The article could not be deleted.");}
      finally{running.current=false;setOperation(null);}
    });
  }
  return <div className="grid min-w-0 gap-3">
    <div role="tablist" aria-label="Article categories" className="flex flex-wrap gap-1 rounded-2xl bg-canvas p-1">
      {tabs.map((item,i)=><button ref={el=>{refs.current[i]=el;}} role="tab" type="button" key={item.kind}
        id={`${id}-tab-${i}`} aria-selected={index===i} aria-controls={`${id}-panel`} tabIndex={index===i?0:-1}
        onKeyDown={e=>key(e,i)} onClick={()=>select(i)}
        className="min-h-11 min-w-11 flex-1 rounded-xl px-2 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-focus-ring aria-selected:bg-md-secondary-container aria-selected:text-md-on-secondary-container">
        {item.shortLabel}
      </button>)}
    </div>
    {operation&&<p role="status" className="text-sm text-fg-secondary">{operation.kind==="delete"?"Deleting article…":"Saving article order…"}</p>}
    {error&&<StatusNotice tone="error">{error}</StatusNotice>}
    <section role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${index}`} className="grid gap-4">
      {tab.kind==="project"&&<p className="text-sm text-fg-secondary">When included in a PDF, project articles appear before the first book, on pages numbered i, ii, iii.</p>}
      {tab.entries.length===0&&<p className="text-sm text-fg-secondary">No Parshah is available for this chapter.</p>}
      {tab.entries.map(group=><section key={group.key} className="grid min-w-0 gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">{group.title}</h3>
          {canEdit&&<Link href={group.add} onNavigate={onNavigate} className={accountSecondaryButtonClass}><FilePenLine aria-hidden="true" className="size-4"/> Add article</Link>}
        </div>
        {group.articles.length===0?<p className="text-sm text-fg-secondary">No articles yet.</p>:
          <ol className="grid gap-1">
            {group.articles.map((item,i)=><li key={item.id} aria-busy={operation?.kind==="delete"&&operation.id===item.id||undefined}
              className="flex min-w-0 flex-wrap items-center gap-1 rounded-xl bg-canvas px-2">
              <Link href={item.href} onNavigate={onNavigate} className="inline-flex min-h-11 min-w-0 flex-1 items-center rounded-lg px-1 text-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring"><span className="min-w-0 wrap-anywhere">{item.title}</span></Link>
              {canEdit&&
                <div className="flex shrink-0 items-center">
                  {i>0&&<button type="button" className={arrowClass} disabled={pending} aria-busy={operation?.kind==="move"&&operation.id===item.id&&operation.direction===-1||undefined} title="Move up" aria-label={`Move ${item.title} up`} onClick={event=>reorder(event,item.id,-1)}><ArrowUp className="size-4" aria-hidden="true"/></button>}
                  {i<group.articles.length-1&&<button type="button" className={arrowClass} disabled={pending} aria-busy={operation?.kind==="move"&&operation.id===item.id&&operation.direction===1||undefined} title="Move down" aria-label={`Move ${item.title} down`} onClick={event=>reorder(event,item.id,1)}><ArrowDown className="size-4" aria-hidden="true"/></button>}
                  <ArticleOptions title={item.title} href={item.href} pending={pending} onNavigate={onNavigate} onDelete={trigger=>void erase(item.id,item.title,trigger)}/>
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
    {confirmationDialog}
  </div>;
}
