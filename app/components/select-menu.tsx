"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal, useFormStatus } from "react-dom";

type Option<T extends string> = {value:T;label:string;/** Optional visual label on the closed control only; full label remains accessible and in the open list. */compactLabel?:string};
const base="flex min-h-11 min-w-0 max-w-full items-center gap-1.5 text-start text-sm text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-50";
const control=`${base} rounded-3xl border border-border-control bg-surface px-4`;
// No outline until pointed at: for filters and sorting beside content. Form fields keep their outline.
const quietControl=`${base} rounded-full px-3 font-medium`;

/** Select-only combobox: keyboard focus remains on the trigger; active option
 * is announced via aria-activedescendant. Native select for forced colors. */
export function SelectMenu<T extends string>({label,descriptionId,value,options,onChange,icon,disabled=false,fullWidth=false,oneLine=false,quiet=false,name,placeholder}:{
  label:string;descriptionId?:string;value:T;options:readonly Option<T>[];onChange:(value:T)=>void;icon?:ReactNode;disabled?:boolean;fullWidth?:boolean;/** Shorten a long choice on the closed control; the open list shows it whole. */oneLine?:boolean;/** No outline. For filters and sorting, not form fields. */quiet?:boolean;name?:string;placeholder?:string;
}){
  const id=useId(), trigger=useRef<HTMLButtonElement>(null), menu=useRef<HTMLDivElement>(null);
  const [open,setOpen]=useState(false);
  const [portal,setPortal]=useState<HTMLElement|null>(null);
  const [active,setActive]=useState(0);
  const search=useRef({text:"",last:0});
  const selected=options.findIndex(o=>o.value===value);
  const current=Math.min(active,Math.max(0,options.length-1));
  const valueDescription=`${id}-value`;
  const optionId=(index:number)=>`${id}-option-${index}`;
  function close(){setOpen(false);search.current={text:"",last:0};}
  function choose(index:number){
    const item=options[index];
    // A form that starts saving disables the control while its list may still be open.
    if(item&&!disabled&&!trigger.current?.matches(":disabled")){
      onChange(item.value);
      // Notify form-level live previews after React has updated the native
      // form control, including conditional dependent fields.
      if(name)requestAnimationFrame(()=>trigger.current?.dispatchEvent(new Event("dx-select-value-change",{bubbles:true})));
    }
    close();
  }
  function show(index=Math.max(0,selected)){if(disabled||!options.length)return;setActive(index);setPortal(trigger.current?.closest<HTMLElement>("[data-studio-expanded-editor]")??trigger.current?.closest<HTMLElement>("dialog,[data-word-popover],[data-reader-options]")??document.body);setOpen(true);}
  useLayoutEffect(()=>{
    if(!open||!trigger.current||!menu.current)return;
    const anchor=trigger.current,popup=menu.current;
    // A manual popover is top-layer and not clipped by collapsed-section
    // overflow. Fixed portal positioning is the fallback for older browsers.
    if(typeof popup.showPopover==="function")popup.showPopover();
    function place(){
      const r=anchor.getBoundingClientRect(), edge=8, gap=5;
      const w=Math.min(innerWidth-2*edge,Math.max(r.width,160));
      if(r.bottom<0||r.top>innerHeight){setOpen(false);return;}
      const below=innerHeight-r.bottom-gap-edge,above=r.top-gap-edge;
      const up=below<Math.min(popup.scrollHeight,240)&&above>below;
      const h=Math.max(44,Math.min(256,up?above:below));
      popup.style.width=`${w}px`;
      popup.style.maxHeight=`${h}px`;
      const rtl=getComputedStyle(anchor).direction==="rtl";
      popup.style.left=`${Math.max(edge,Math.min(rtl?r.right-w:r.left,innerWidth-w-edge))}px`;
      popup.style.top=`${Math.max(edge,up?r.top-gap-popup.offsetHeight:r.bottom+gap)}px`;
      popup.dir=rtl?"rtl":"ltr";
    }
    place();
    const outside=(event:Event)=>{
      const node=event.target;
      if(node instanceof Node&&!anchor.contains(node)&&!popup.contains(node))setOpen(false);
    };
    const reposition=(event:Event)=>{if(!(event.target instanceof Node&&popup.contains(event.target)))place();};
    document.addEventListener("pointerdown",outside);
    document.addEventListener("focusin",outside);
    window.addEventListener("resize",place);
    window.addEventListener("scroll",reposition,true);
    return()=>{
      if(typeof popup.hidePopover==="function"&&popup.matches(":popover-open"))popup.hidePopover();
      document.removeEventListener("pointerdown",outside);
      document.removeEventListener("focusin",outside);
      window.removeEventListener("resize",place);
      window.removeEventListener("scroll",reposition,true);
    };
  },[open]);
  useEffect(()=>{
    if(open&&menu.current){
      const option=document.getElementById(`${id}-option-${current}`),popup=menu.current;
      if(option){
        const r=option.getBoundingClientRect(),bounds=popup.getBoundingClientRect();
        if(r.top<bounds.top)popup.scrollTop-=bounds.top-r.top;
        else if(r.bottom>bounds.bottom)popup.scrollTop+=r.bottom-bounds.bottom;
      }
    }
  },[open,current,id]);
  function key(event:KeyboardEvent<HTMLButtonElement>){
    const k=event.key;
    if(k==="Tab"){if(open)choose(current);return;}
    if(k==="Escape"&&open){event.preventDefault();event.stopPropagation();close();return;}
    if(["ArrowDown","ArrowUp","Home","End","PageUp","PageDown","Enter"," "].includes(k)){
      event.preventDefault();
      if(!open){show(k==="Home"||k==="ArrowUp"?0:k==="End"?options.length-1:Math.max(0,selected));return;}
      if(k==="Enter"||k===" "||(k==="ArrowUp"&&event.altKey)){choose(current);return;}
      if(k==="Home"||k==="End"){setActive(k==="Home"?0:options.length-1);return;}
      const delta=k==="ArrowDown"?1:k==="ArrowUp"?-1:k==="PageDown"?10:-10;
      setActive(Math.min(options.length-1,Math.max(0,current+delta)));
      return;
    }
    if(k.length===1&&!event.ctrlKey&&!event.metaKey&&!event.altKey){
      event.preventDefault();
      const now=Date.now();
      const prior=now-search.current.last<700?search.current.text:"";
      const char=k.toLocaleLowerCase(), repeated=prior===char;
      const query=repeated?char:prior+char;
      const start=repeated?current+1:0;
      search.current={text:query,last:now};
      const ordered=options.map((_,i)=>(i+start)%options.length);
      const found=ordered.find(i=>(options[i].label.toLocaleLowerCase().startsWith(query)||options[i].compactLabel?.toLocaleLowerCase().startsWith(query)));
      if(!open)show(found??Math.max(0,selected));else if(found!==undefined)setActive(found);
    }
  }
  return <div className={`min-w-0 max-w-full ${fullWidth?"w-full":""}`}>
    <button data-select-menu data-value={value} type="button" ref={trigger} role="combobox" aria-label={label} aria-describedby={[descriptionId,valueDescription].filter(Boolean).join(" ")}
      aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-list`} aria-activedescendant={open&&options.length?optionId(current):undefined}
      disabled={disabled||!options.length} className={`${quiet?quietControl:control} ${fullWidth?"w-full":""} ${quiet?"":fullWidth?"bg-surface":"bg-canvas"} forced-colors:hidden`}
      onClick={()=>open?close():show()} onKeyDown={key}>
      {icon}<span className={`min-w-0 flex-1 ${oneLine?"truncate":"break-words"}`}>{options[selected]?.compactLabel??options[selected]?.label??placeholder??"Choose"}</span>
      <ChevronDown aria-hidden="true" className={`size-4 shrink-0 ${open?"rotate-180":""}`}/>
    </button>
    <span id={valueDescription} className="sr-only">Current selection: {options[selected]?.label??placeholder??"None"}</span>
    <select name={name} aria-label={label} aria-describedby={descriptionId} value={value} onChange={e=>onChange(e.target.value as T)}
      disabled={disabled||!options.length} className={`dx-select-filter hidden min-h-11 max-w-full rounded-3xl border border-border-control bg-canvas text-sm forced-colors:block ${fullWidth?"w-full":""}`}>
      {placeholder&&<option value="" disabled>{placeholder}</option>}
      {options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
    {open&&!disabled&&portal&&createPortal(<div id={`${id}-list`} ref={menu} popover="manual" role="listbox" aria-label={label}
      className="fixed inset-auto z-[70] m-0 overflow-y-auto overscroll-contain rounded-2xl border border-border-subtle bg-md-dialog p-1 text-fg-primary shadow-xl">
      {options.map((option,index)=><div role="option" id={optionId(index)} key={option.value} aria-selected={option.value===value}
        data-value={option.value} data-active={index===current} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3 py-1.5 text-start text-sm data-[active=true]:bg-md-surface-high aria-selected:bg-md-secondary-container aria-selected:text-md-on-secondary-container"
        onPointerMove={event=>{if(event.pointerType==="mouse")setActive(index);}}
        onMouseDown={event=>event.preventDefault()} onClick={()=>{choose(index);trigger.current?.focus({preventScroll:true});}}>
        <span className="min-w-0 flex-1 break-words">{option.label}</span>{option.value===value&&<Check aria-hidden="true" className="size-4 shrink-0"/>}
      </div>)}
    </div>,portal)}
  </div>;
}

/** Form-owned selection with the named native control for submission. Locked while its form saves. */
export function FormSelectMenu<T extends string>({initial,onChange,disabled=false,...props}:Omit<Parameters<typeof SelectMenu<T>>[0],"value"|"onChange">&{initial:T;onChange?:(value:T)=>void}){
 const [value,setValue]=useState(initial),{pending}=useFormStatus();
 return <SelectMenu {...props} disabled={disabled||pending} value={props.options.some(option=>option.value===value)?value:(props.options[0]?.value??initial)} onChange={next=>{setValue(next);onChange?.(next);}}/>;
}
