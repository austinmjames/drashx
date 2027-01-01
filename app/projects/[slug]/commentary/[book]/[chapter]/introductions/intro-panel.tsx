"use client";
import { actionButtonClass } from "@/app/components/action-button";
import { segmentClass, segmentTrackClass } from "@/app/components/segment-class";
import {semanticIcons} from "@/app/components/semantic-icons";
import { AddActionLink } from "@/app/components/action-button";

import Link from "next/link";
import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, ChevronDown, Ellipsis, Pencil, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState, useTransition, type KeyboardEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAnchoredPopover } from "@/app/components/help-popover";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { StatusNotice } from "@/app/components/status-notice";
import { showActionToast } from "@/app/components/action-toast";
import type { IntroductionTab } from "@/lib/introduction-scope";

export type IntroPanelTab = IntroductionTab & { entries:{key:string; title:string; add:string; articles:{id:number; title:string; href:string; preview:string; /** Missing where placement is not installed. */ atEnd?:boolean}[]}[] };
type Move = (id:number, delta:-1|1|null,target:number|null)=>Promise<{error?:string}>;
const arrowClass=actionButtonClass("quiet", true);

const menuItem="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-start text-sm font-medium hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:cursor-wait disabled:opacity-50";

function ArticleOptions({title, href, pending, onNavigate, onMove, first, last, atEnd, onPlace, onDelete}: {
  atEnd?:boolean; onPlace:()=>void;
  title:string; href:string; pending:boolean; onNavigate?:()=>void; first:boolean; last:boolean; onMove:(direction:-1|1)=>void; onDelete:(trigger:HTMLButtonElement|null)=>void;
}) {
  const id=useId();
  const [open,setOpen]=useState(false);
  const wrap=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const menu=useRef<HTMLDivElement>(null);
  const edit=useRef<HTMLAnchorElement>(null);

  // In the browser's top layer, so a short panel never cuts it off.
  useAnchoredPopover(trigger,menu);
  useEffect(()=>{
    const popup=menu.current;
    if(!open||!popup)return;
    const ready=()=>edit.current?.focus({preventScroll:true});
    popup.addEventListener("toggle",ready,{once:true});
    popup.showPopover();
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
      popup.removeEventListener("toggle",ready);
      if(popup.matches(":popover-open"))popup.hidePopover();
      document.removeEventListener("pointerdown",dismiss);
      document.removeEventListener("focusin",dismiss);
      document.removeEventListener("keydown",escape,true);
    };
  },[open]);

  return <div ref={wrap} className="relative shrink-0">
    <button ref={trigger} type="button" className={arrowClass} aria-label={`Options for ${title}`} title="Article options"
      aria-expanded={open} aria-controls={id} aria-haspopup="dialog" onClick={()=>setOpen(value=>!value)}>
      <Ellipsis aria-hidden="true" className="size-5"/>
    </button>
    <div ref={menu} id={id} popover="manual" role="dialog" aria-label="Article actions" style={{visibility:"hidden"}}
      className="fixed inset-auto m-0 w-56 gap-1 overflow-y-auto text-fg-primary open:grid rounded-2xl bg-md-dialog p-1.5 shadow-lg ring-1 ring-border-subtle">
      <Link ref={edit} href={href+"?mode=edit"} onNavigate={()=>{setOpen(false);onNavigate?.();}} className={menuItem} aria-label={`Edit ${title}`}>
        <Pencil aria-hidden="true" className="size-4 shrink-0"/> Edit article
      </Link>
      {([[-1,"up",ArrowUp,first],[1,"down",ArrowDown,last]] as const).map(([direction,word,Icon,end])=>!end&&<button key={word} type="button" className={menuItem} disabled={pending} aria-label={`Move ${title} ${word}`}
        onClick={()=>{setOpen(false);trigger.current?.focus({preventScroll:true});onMove(direction);}}>
        <Icon aria-hidden="true" className="size-4 shrink-0"/> Move {word}
      </button>)}
      {atEnd!==undefined&&<button type="button" className={menuItem} disabled={pending} aria-label={`Put ${title} at the ${atEnd?"beginning":"end"}`}
        onClick={()=>{setOpen(false);trigger.current?.focus({preventScroll:true});onPlace();}}>
        {atEnd?<ArrowUpToLine aria-hidden="true" className="size-4 shrink-0"/>:<ArrowDownToLine aria-hidden="true" className="size-4 shrink-0"/>} {atEnd?"Put at the beginning":"Put at the end"}
      </button>}
      <button type="button" className={menuItem} disabled={pending} aria-label={`Delete ${title}`}
        onClick={()=>{setOpen(false);trigger.current?.focus();onDelete(trigger.current);}}>
        <Trash2 aria-hidden="true" className="size-4 shrink-0"/> Delete article
      </button>
    </div>
  </div>;
}

/** One row: the title, its actions and a chevron. The preview opens under the row (AUS-303). */
function ArticleRow({item,busy,options,onNavigate}:{item:{title:string;href:string;preview:string;atEnd?:boolean};busy:boolean;options?:ReactNode;onNavigate?:()=>void}) {
  const id=useId();
  const [open,setOpen]=useState(false);
  return <li aria-busy={busy||undefined} className="min-w-0 rounded-xl bg-canvas px-2">
    <div className="flex min-w-0 items-center gap-1">
      <Link href={item.href} onNavigate={onNavigate} className="inline-flex min-h-11 min-w-0 flex-1 items-center rounded-lg px-1 text-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring"><span className="min-w-0 wrap-anywhere">{item.title}{item.atEnd&&<span className="block text-[13px] font-normal text-fg-secondary">End</span>}</span></Link>
      <div className="flex shrink-0 items-center">
        <button type="button" className={arrowClass} aria-expanded={open} aria-controls={id} aria-label={`Preview ${item.title}`} title={open?"Hide preview":"Show preview"} onClick={()=>setOpen(value=>!value)}>
          <ChevronDown aria-hidden="true" className={`size-5 transition-transform duration-150 motion-reduce:transition-none ${open?"rotate-180":""}`}/>
        </button>
        {options}
      </div>
    </div>
    <div id={id} hidden={!open} className="min-w-0 px-1 pb-2">
      <p className="text-[13px] text-fg-secondary">Preview</p>
      <p className="whitespace-pre-wrap break-words text-sm">{item.preview||"This article has no text yet."}</p>
      <Link href={item.href} onNavigate={onNavigate} className="inline-flex min-h-11 items-center text-sm font-medium underline">Read article and notes</Link>
    </div>
  </li>;
}

export function IntroPanel({ tabs, current, onSelect, onNavigate, canEdit, move, place, remove }: {
  place:(id:number,atEnd:boolean)=>Promise<{error?:string}>;
  tabs:IntroPanelTab[];current:string;onSelect:(key:string)=>void;onNavigate?:()=>void;canEdit:boolean;move:Move;remove:(id:number)=>Promise<{error?:string}>;
}) {
  const id=useId();
  const refs=useRef<Array<HTMLButtonElement|null>>([]);
  const router=useRouter();
  const [pending,start]=useTransition();
  const [operation,setOperation]=useState<{id:number;kind:"move"|"delete"}|null>(null);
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
  const reorder=(id:number,direction:-1|1)=>change(id,()=>move(id,direction,null),"Article order saved.");
  function change(id:number,run:()=>Promise<{error?:string}>,done:string){
    if(pending||running.current)return;
    running.current=true;
    setOperation({id,kind:"move"});
    setError("");
    start(async()=>{
      try{const result=await run();
        if(result.error)setError(result.error);
        else{showActionToast(done);router.refresh();}
      }catch{setError("The article could not be moved.");}
      finally{running.current=false;setOperation(null);}
    });
  }
  async function erase(id:number,title:string,trigger:HTMLElement|null){
    if(pending||running.current)return;
    running.current=true;
    if(!await confirm({title:"Delete this article?",description:`“${title}” and its project discussion notes will be permanently deleted. You cannot undo this action.`,action:"Delete article",destructive:true},trigger)){running.current=false;return;}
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
    <div role="tablist" aria-label="Article categories" className={segmentTrackClass}><div className="dx-scroll rounded-full flex overflow-x-auto">
      {tabs.map((item,i)=><button ref={el=>{refs.current[i]=el;}} role="tab" type="button" key={item.kind}
        id={`${id}-tab-${i}`} aria-selected={index===i} aria-controls={`${id}-panel`} tabIndex={index===i?0:-1}
        onKeyDown={e=>key(e,i)} onClick={()=>select(i)}
        className={`${segmentClass} flex-1 shrink-0`}>
        {item.shortLabel}
      </button>)}
    </div></div>
    {operation&&<p role="status" className="text-sm text-fg-secondary">{operation.kind==="delete"?"Deleting article…":"Saving article order…"}</p>}
    {error&&<StatusNotice tone="error">{error}</StatusNotice>}
    <section role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${index}`} className="grid gap-4">
      {tab.kind==="project"&&<p className="text-sm text-fg-secondary">When included in a PDF, project articles appear before the first book, on pages numbered i, ii, iii. Those at the end follow the last book.</p>}
      {tab.entries.length===0&&<p className="text-sm text-fg-secondary">No Parshah is available for this chapter.</p>}
      {tab.entries.map(group=><section key={group.key} className="grid min-w-0 gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">{group.title}</h3>
          {canEdit&&<AddActionLink href={group.add} onNavigate={onNavigate} label="Add article" icon={semanticIcons.addArticle}/>}
        </div>
        {group.articles.length===0?<p className="text-sm text-fg-secondary">No articles yet.</p>:
          <ol className="grid gap-1">
            {group.articles.map((item,i)=><ArticleRow key={item.id} item={item} busy={operation?.id===item.id} onNavigate={onNavigate}
              options={canEdit&&<ArticleOptions title={item.title} href={item.href} pending={pending} first={i===0||!group.articles[i-1].atEnd!==!item.atEnd} last={i===group.articles.length-1||!group.articles[i+1].atEnd!==!item.atEnd} atEnd={item.atEnd} onPlace={()=>change(item.id,()=>place(item.id,!item.atEnd),item.atEnd?"Article moved to the beginning.":"Article moved to the end.")} onMove={direction=>reorder(item.id,direction)} onNavigate={onNavigate} onDelete={trigger=>void erase(item.id,item.title,trigger)}/>}/>)}
          </ol>}
      </section>)}
    </section>
    {confirmationDialog}
  </div>;
}
