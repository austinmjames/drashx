"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { ProfileAvatar } from "@/app/components/profile-avatar";
import { accountControlClass } from "@/app/components/account-fields";
import { activeMentionQuery, mentionChoices, mentionsInBody, type MentionTarget } from "@/lib/personal-review";

const emptyTargets:readonly MentionTarget[]=[];
/** Select a project member, not a string that happens to look like a handle. */
export function MentionTextarea({label,placeholder,rows=2,initialBody="",initialTargets=emptyTargets,candidates,inputRef,name="comment",disabled=false,allowMentions=true,descriptionId}:{label:string;placeholder?:string;rows?:number;initialBody?:string;initialTargets?:readonly MentionTarget[];candidates:readonly MentionTarget[];inputRef?:RefObject<HTMLTextAreaElement|null>;name?:string;disabled?:boolean;allowMentions?:boolean;descriptionId?:string}){
 const own=useRef<HTMLTextAreaElement>(null),id=useId();
 const [body,setBody]=useState(initialBody),[selected,setSelected]=useState<readonly MentionTarget[]>(initialTargets);
 const [caret,setCaret]=useState(0),[active,setActive]=useState(0),[focused,setFocused]=useState(false),[dismissed,setDismissed]=useState(false);
 const fragment=allowMentions&&focused&&!dismissed?activeMentionQuery(body,caret):null;
 const options=fragment?mentionChoices(candidates.filter(c=>selected.length<5||selected.some(s=>s.user_id===c.user_id)),fragment.query):[];
 const show=!disabled&&options.length>0;const selectedIndex=Math.min(active,Math.max(0,options.length-1));
 useEffect(()=>{const form=own.current?.closest("form");if(!form)return;const reset=()=>{setBody(initialBody);setSelected(initialTargets);setCaret(0);setDismissed(true);};form.addEventListener("reset",reset);return()=>form.removeEventListener("reset",reset);},[initialBody,initialTargets]);
 function update(value:string,position:number){setBody(value);setCaret(position);setSelected(old=>mentionsInBody(value,old));setActive(0);setDismissed(false);}
 function choose(target:MentionTarget){if(!fragment)return;const next=body.slice(0,fragment.start)+target.label+" "+body.slice(fragment.end);if(next.length>4000)return;const position=fragment.start+target.label.length+1;setBody(next);setSelected(old=>[...mentionsInBody(next,old).filter(x=>x.user_id!==target.user_id),{user_id:target.user_id,label:target.label}].slice(0,5));setCaret(position);setDismissed(true);requestAnimationFrame(()=>{own.current?.focus();own.current?.setSelectionRange(position,position);});}
 return <div className="relative grid min-w-0 gap-1">
  <textarea ref={element=>{own.current=element;if(inputRef)inputRef.current=element;}} name={name} rows={rows} required disabled={disabled} maxLength={4000} value={body} placeholder={placeholder} aria-label={label} aria-describedby={descriptionId}
    aria-autocomplete={allowMentions&&candidates.length?"list":undefined} aria-controls={show?`${id}-suggestions`:undefined} aria-activedescendant={show?`${id}-option-${selectedIndex}`:undefined}
    className={`${accountControlClass} resize-y py-2`} onChange={e=>update(e.target.value,e.target.selectionStart)} onFocus={e=>{setFocused(true);setCaret(e.target.selectionStart);}} onBlur={()=>setFocused(false)} onSelect={e=>{setCaret(e.currentTarget.selectionStart);}}
    onKeyDown={e=>{if(!show)return;if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();setActive(i=>(i+(e.key==="ArrowDown"?1:-1)+options.length)%options.length);}else if(e.key==="Enter"&&!e.nativeEvent.isComposing){e.preventDefault();choose(options[selectedIndex]);}else if(e.key==="Escape"){e.preventDefault();e.stopPropagation();setDismissed(true);}}}/>
  <input type="hidden" name="mentionTargets" value={JSON.stringify(allowMentions?mentionsInBody(body,selected):[])}/>
  {show&&<div role="listbox" aria-label="Mention project member" id={`${id}-suggestions`} className="z-10 grid gap-0.5 rounded-xl border border-border-subtle bg-md-dialog p-1 shadow-lg">
    {options.map((option,index)=><button type="button" role="option" id={`${id}-option-${index}`} key={option.user_id} aria-selected={index===selectedIndex} onPointerDown={e=>e.preventDefault()} onClick={()=>choose(option)} className="min-h-11 min-w-0 rounded-lg px-2 text-start text-sm wrap-anywhere hover:bg-md-surface-high aria-selected:bg-md-secondary-container focus-visible:outline-2 focus-visible:outline-focus-ring"><span className="flex min-w-0 items-center gap-2"><ProfileAvatar style={option.avatar_look}/><span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2"><span className="wrap-anywhere font-medium">{option.display_name??option.label}</span>{option.display_name&&<span className="text-xs text-fg-secondary wrap-anywhere">{option.label}</span>}</span></span></button>)}
  </div>}
  {allowMentions&&selected.length>0&&<span className="text-xs text-fg-secondary" role="status">{selected.length} tagged {selected.length===1?"member":"members"}</span>}
 </div>;
}
