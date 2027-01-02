"use client";

import { actionButtonClass } from "@/app/components/action-button";
import {Pencil,X} from "lucide-react";
import {useEffect,useRef,useState,type PointerEvent,type ReactNode,type RefObject} from "react";

const holdMs=500,moveTolerance=12;
const interactive="a,button,input,select,textarea,label,summary,[role=button],[contenteditable],[data-translation-comparison]";
type Press={pointerId:number;x:number;y:number;timer:ReturnType<typeof setTimeout>};

/** Touch-only contextual editing; ordinary tapping and pan gestures still belong to the reader. */
export function TranslationEditAffordance({children,label,action="Edit",onEdit,triggerRef}:{children:ReactNode;/** What the touch menu calls it. */action?:string;label:string;onEdit:()=>void;triggerRef:RefObject<HTMLButtonElement|null>}){
  const root=useRef<HTMLDivElement>(null),text=useRef<HTMLDivElement>(null);
  const press=useRef<Press|null>(null),suppressClick=useRef(false),clearSuppression=useRef<ReturnType<typeof setTimeout>|null>(null);
  const [menu,setMenu]=useState(false);

  function stopPress(){if(press.current){clearTimeout(press.current.timer);press.current=null;}}
  function clearClick(){if(clearSuppression.current)clearTimeout(clearSuppression.current);clearSuppression.current=null;suppressClick.current=false;}
  function consumeUpcomingClick(){
    suppressClick.current=true;
    if(clearSuppression.current)clearTimeout(clearSuppression.current);
    clearSuppression.current=setTimeout(()=>{suppressClick.current=false;clearSuppression.current=null;},1000);
  }
  function reveal(){
    stopPress();
    const selection=window.getSelection();
    if(selection?.anchorNode&&text.current?.contains(selection.anchorNode))selection.removeAllRanges();
    consumeUpcomingClick();
    setMenu(true);
  }
  function pointerDown(event:PointerEvent<HTMLDivElement>){
    if(event.pointerType!=="touch"&&event.pointerType!=="pen")return;
    const target=event.target;
    if(!event.isPrimary||!(target instanceof Element)||target.closest(interactive)){stopPress();return;}
    clearClick();stopPress();
    const start={pointerId:event.pointerId,x:event.clientX,y:event.clientY,timer:setTimeout(reveal,holdMs)};
    press.current=start;
  }
  function pointerMove(event:PointerEvent<HTMLDivElement>){
    const start=press.current;
    if(start?.pointerId===event.pointerId&&Math.hypot(event.clientX-start.x,event.clientY-start.y)>moveTolerance)stopPress();
  }
  function pointerEnd(event:PointerEvent<HTMLDivElement>){
    if(press.current?.pointerId===event.pointerId)stopPress();
    if(suppressClick.current)consumeUpcomingClick();
  }
  useEffect(()=>()=>{if(press.current)clearTimeout(press.current.timer);if(clearSuppression.current)clearTimeout(clearSuppression.current);},[]);
  useEffect(()=>{
    if(!menu)return;
    const outside=(event:globalThis.PointerEvent)=>{if(event.target instanceof Node&&!root.current?.contains(event.target))setMenu(false);};
    const scrolling=()=>setMenu(false);
    const escape=(event:KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();setMenu(false);triggerRef.current?.focus({preventScroll:true});}};
    document.addEventListener("pointerdown",outside,true);
    window.addEventListener("scroll",scrolling,true);
    document.addEventListener("keydown",escape);
    return()=>{document.removeEventListener("pointerdown",outside,true);window.removeEventListener("scroll",scrolling,true);document.removeEventListener("keydown",escape);};
  },[menu,triggerRef]);

  return <div ref={root} data-translation-affordance className="relative grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-1">
    <div ref={text} data-translation-press-target className="min-w-0"
      onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerCancel={pointerEnd}
      onContextMenu={event=>{if(press.current||suppressClick.current||menu){event.preventDefault();if(!menu)reveal();}}}
      onClickCapture={event=>{if(suppressClick.current){event.preventDefault();event.stopPropagation();clearClick();}}}>
      {children}
    </div>
    <button ref={triggerRef} type="button" data-translation-edit-trigger aria-label={label} title={label}
      className={actionButtonClass("quiet", true)}
      onClick={()=>{setMenu(false);onEdit();}}><Pencil aria-hidden="true" className="size-4"/></button>
    {/* The menu opens under the finger that is still holding the verse: lifting it is not a choice. */}
    {menu&&<div role="group" aria-label="Translation actions" data-verse-action onPointerDown={clearClick}
      onClickCapture={event=>{if(suppressClick.current){event.preventDefault();event.stopPropagation();clearClick();}}}
      className="absolute end-0 top-0 z-20 flex items-center gap-1 rounded-xl border border-border-subtle bg-md-dialog p-1 shadow-lg">
      <button type="button" className={actionButtonClass("quiet")}
        onClick={()=>{setMenu(false);clearClick();onEdit();}}><Pencil aria-hidden="true" className="size-4"/>{action}</button>
      <button type="button" className={actionButtonClass("quiet")}
        onClick={()=>{setMenu(false);clearClick();}}><X aria-hidden="true" className="size-4"/>Cancel</button>
    </div>}
  </div>;
}
