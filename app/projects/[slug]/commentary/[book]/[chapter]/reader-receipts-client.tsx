"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

const Receipts=createContext<{confirmed:ReadonlySet<number>;confirm:(ids:number[])=>void}|null>(null);
const empty:ReadonlySet<number>=new Set<number>();
export function ReaderReceipts({children}:{children:ReactNode}){
  const [confirmed,setConfirmed]=useState<ReadonlySet<number>>(()=>new Set());
  const confirm=useCallback((ids:number[])=>setConfirmed(before=>{
    if(ids.every(id=>before.has(id)))return before;
    return new Set([...before,...ids]);
  }),[]);
  const context=useMemo(()=>({confirmed,confirm}),[confirmed,confirm]);
  return <Receipts.Provider value={context}>{children}</Receipts.Provider>;
}
export function useConfirmedCommentaryReads(){return useContext(Receipts)?.confirmed??empty;}

/** Only visible cards within the opened pane can mark themselves read.
 * The marker lives alongside the actual authorized card tree (not the
 * prefetched chapter). Hidden retained panels, collapsed panes, closed
 * sheets, background tabs, and offscreen cards do not count as read.
 */
export function VisibleCommentaryReceipts({ids,mark}:{ids:readonly number[];mark:(ids:number[])=>Promise<number[]|null>}){
  const ref=useRef<HTMLSpanElement>(null);
  const context=useContext(Receipts);
  const confirm=context?.confirm;
  const confirmed=context?.confirmed??empty;
  const pendingIds=ids.filter(id=>!confirmed.has(id)).join(",");
  useEffect(()=>{
    const pane=ref.current?.parentElement;
    if(!pane||!confirm||!pendingIds||!("IntersectionObserver" in window))return;
    const candidates=pendingIds.split(",").map(Number);
    const cards=new Map<Element,number>();
    for(const id of candidates){
      const card=pane.querySelector<HTMLElement>('[data-commentary-card][id="commentary-'+id+'"]');
      if(card)cards.set(card,id);
    }
    if(!cards.size)return;
    let stopped=false;
    let timer:ReturnType<typeof setTimeout>|undefined;
    const visible=new Set<Element>(),attempted=new Set<number>(),inFlight=new Set<number>();
    function isVisible(card:Element){
      if(document.visibilityState!=="visible"||!card.isConnected||!card.getClientRects().length)return false;
      // A native modal above the pane obscures the cards, even if their
      // geometry intersects. The reader sheet itself is a valid visible pane.
      const rect=card.getBoundingClientRect(),surface=card.closest(".studio-commentary-surface")?.getBoundingClientRect();
      if(rect.bottom<=Math.max(0,surface?.top??0)||rect.top>=Math.min(innerHeight,surface?.bottom??innerHeight)
        ||rect.right<=Math.max(0,surface?.left??0)||rect.left>=Math.min(innerWidth,surface?.right??innerWidth))return false;
      const dialogs=Array.from(document.querySelectorAll("dialog[open]"));
      const modal=dialogs.at(-1);
      return !modal||modal.contains(card);
    }
    function schedule(){
      if(stopped||timer!==undefined)return;
      timer=setTimeout(flush,140);
    }
    function flush(){
      timer=undefined;
      if(stopped)return;
      const batch=[...visible].filter(isVisible).map(card=>cards.get(card)!)
        .filter(id=>!attempted.has(id)&&!inFlight.has(id)).slice(0,100);
      if(!batch.length)return;
      for(const id of batch){attempted.add(id);inFlight.add(id);}
      // Do not clear any unread marker until the scoped server write succeeds.
      void mark(batch).then(result=>{
        if(result)confirm?.(result);
      }).catch(()=>{}).finally(()=>{
        for(const id of batch)inFlight.delete(id);
        if(!stopped)schedule();
      });
    }
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(entry.isIntersecting&&entry.intersectionRatio>0)visible.add(entry.target);
        else {visible.delete(entry.target);attempted.delete(cards.get(entry.target)!);}
      }
      schedule();
    },{threshold:[0,0.0001]});
    function resumed(){
      if(document.visibilityState==="visible"){attempted.clear();schedule();}
    }
    for(const card of cards.keys())observer.observe(card);
    document.addEventListener("visibilitychange",resumed);
    return ()=>{stopped=true;if(timer!==undefined)clearTimeout(timer);observer.disconnect();document.removeEventListener("visibilitychange",resumed);};
  },[pendingIds,mark,confirm]);
  return <span ref={ref} hidden aria-hidden="true"/>;
}
