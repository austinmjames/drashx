"use client";

import { Check, ChevronDown } from "lucide-react";
import { createPortal } from "react-dom";
import { useEffect,useId,useLayoutEffect,useRef,useState,type KeyboardEvent } from "react";
import { creditRoleKey,EXPORT_CREDIT_CUSTOM_ROLE_LIMIT,normalizeCreditRole } from "@/lib/export-credits";

export function CreditRoleAutocomplete({label,value,suggestions,onChange,onCommit}:{
 label:string;value:string;suggestions:readonly string[];onChange:(value:string)=>void;onCommit:(value:string)=>void;
}){
 const id=useId(),anchor=useRef<HTMLDivElement>(null),input=useRef<HTMLInputElement>(null),popup=useRef<HTMLUListElement>(null);
 const [open,setOpen]=useState(false),[filtering,setFiltering]=useState(false),[active,setActive]=useState(-1);
 const query=filtering?creditRoleKey(value):"";
 const options=suggestions.filter(s=>!query||creditRoleKey(s).includes(query));
 const shown=open&&options.length>0;
 const cursor=active<0?-1:Math.min(active,options.length-1);
 const optionId=(index:number)=>id+"-option-"+index;
 function show(all=true){setFiltering(!all);setActive(-1);setOpen(true);}
 function close(){setOpen(false);setActive(-1);}
 function choose(option:string){onCommit(option);close();input.current?.focus({preventScroll:true});close();}
 function key(event:KeyboardEvent<HTMLInputElement>){
  if(event.nativeEvent.isComposing)return;
  if(event.key==="Escape"&&open){event.preventDefault();event.stopPropagation();close();return;}
  if(event.key==="ArrowDown"||event.key==="ArrowUp"){
   event.preventDefault();
   const delta=event.key==="ArrowDown"?1:-1;
   if(!shown){show(true);setActive(delta===1?0:suggestions.length-1);}
   else setActive(cursor<0?(delta===1?0:options.length-1):Math.min(options.length-1,Math.max(0,cursor+delta)));
   return;
  }
  if(event.key==="Enter"){
   event.preventDefault();
   if(shown&&cursor>=0)choose(options[cursor]);else{onCommit(normalizeCreditRole(value));close();}
  }
 }
 useLayoutEffect(()=>{
  if(!shown||!anchor.current||!popup.current)return;
  const control=anchor.current,menu=popup.current,visual=window.visualViewport;
  if(typeof menu.showPopover==="function")menu.showPopover();
  function place(){
   const r=control.getBoundingClientRect(),edge=8,gap=5;
   const viewport=window.visualViewport;
   const top=viewport?.offsetTop??0,left=viewport?.offsetLeft??0,height=viewport?.height??innerHeight,width=viewport?.width??innerWidth;
   if(r.bottom<top||r.top>top+height){setOpen(false);return;}
   const w=Math.min(width-edge*2,Math.max(r.width,160));
   const below=top+height-r.bottom-gap-edge,above=r.top-top-gap-edge;
   const up=below<Math.min(menu.scrollHeight,220)&&above>below;
   menu.style.width=w+"px";menu.style.maxHeight=Math.max(44,Math.min(240,up?above:below))+"px";
   const rtl=getComputedStyle(control).direction==="rtl";
   menu.style.left=Math.max(left+edge,Math.min(rtl?r.right-w:r.left,left+width-w-edge))+"px";
   menu.style.top=Math.max(top+edge,up?r.top-gap-menu.offsetHeight:r.bottom+gap)+"px";menu.dir=rtl?"rtl":"ltr";
  }
  place();
  const outside=(event:Event)=>{if(event.target instanceof Node&&!control.contains(event.target)&&!menu.contains(event.target))setOpen(false);};
  const scroll=(event:Event)=>{if(!(event.target instanceof Node&&menu.contains(event.target)))place();};
  document.addEventListener("pointerdown",outside);window.addEventListener("resize",place);window.addEventListener("scroll",scroll,true);
  visual?.addEventListener("resize",place);visual?.addEventListener("scroll",place);
  return ()=>{if(typeof menu.hidePopover==="function"&&menu.matches(":popover-open"))menu.hidePopover();document.removeEventListener("pointerdown",outside);window.removeEventListener("resize",place);window.removeEventListener("scroll",scroll,true);visual?.removeEventListener("resize",place);visual?.removeEventListener("scroll",place);};
 },[shown,options.length]);
 useEffect(()=>{
  if(shown&&cursor>=0&&popup.current){
   const node=document.getElementById(optionId(cursor)),list=popup.current;
   if(node){const item=node.getBoundingClientRect(),bounds=list.getBoundingClientRect();if(item.top<bounds.top)list.scrollTop-=bounds.top-item.top;else if(item.bottom>bounds.bottom)list.scrollTop+=item.bottom-bounds.bottom;}
  }
 // ID is stable across renders.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[shown,cursor,id]);
 return <div ref={anchor} className="flex min-w-0 items-center rounded-3xl border border-border-control bg-surface focus-within:outline-2 focus-within:outline-focus-ring">
   <input ref={input} role="combobox" aria-label={label} aria-autocomplete="list" aria-expanded={shown} aria-controls={shown?id+"-list":undefined}
    aria-activedescendant={shown&&cursor>=0?optionId(cursor):undefined} dir="auto" autoComplete="off" spellCheck={false} maxLength={EXPORT_CREDIT_CUSTOM_ROLE_LIMIT} value={value}
    placeholder="Role" className="min-h-11 min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
    onKeyDown={key} onFocus={()=>show(true)} onClick={()=>{if(!open)show(true);}} onChange={e=>{onChange(e.target.value);setActive(-1);setFiltering(true);setOpen(true);}}
    onBlur={()=>{onCommit(normalizeCreditRole(value));close();}}/>
   <button type="button" tabIndex={-1} aria-label={(shown?"Hide":"Show")+" suggestions for "+label.toLowerCase()} aria-expanded={shown}
    className="inline-flex size-11 shrink-0 items-center justify-center rounded-e-lg text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"
    onMouseDown={e=>e.preventDefault()} onClick={()=>{if(shown)close();else{input.current?.focus({preventScroll:true});show(true);}}}><ChevronDown className={shown?"size-4 rotate-180":"size-4"} aria-hidden="true"/></button>
    {shown&&typeof document!=="undefined"&&createPortal(<ul id={id+"-list"} aria-label={label+" suggestions"} ref={popup} role="listbox" popover="manual"
      className="fixed z-50 m-0 overflow-y-auto rounded-xl border border-border-subtle bg-md-surface-container p-1 text-sm text-fg-primary shadow-md"
      style={{position:"fixed",inset:"auto"}}>{options.map((option,index)=><li key={creditRoleKey(option)} role="option" id={optionId(index)}
         aria-selected={creditRoleKey(option)===creditRoleKey(value)} className={"flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 py-2 wrap-anywhere hover:bg-md-surface-high "+(index===cursor?"bg-md-secondary-container":"")}
        onMouseDown={e=>e.preventDefault()} onClick={()=>choose(option)}><span dir="auto" className="min-w-0 flex-1">{option}</span>{creditRoleKey(option)===creditRoleKey(value)&&<Check className="size-4 shrink-0" aria-hidden="true"/>}</li>)}</ul>,document.body)}
 </div>;
}
