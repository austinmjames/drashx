"use client";

import { Check, Pencil, Undo2, X } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { accountControlClass } from "@/app/components/account-fields";
import type { AccountNameResult, AccountNameSnapshot } from "@/lib/account-name";

type SaveName = (expected:AccountNameSnapshot,value:string|null,undo?:boolean)=>Promise<AccountNameResult>;
type Edit = {base:AccountNameSnapshot;draft:string;conflict?:AccountNameSnapshot};
const small="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-md-primary hover:bg-md-secondary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-45";
export function InlineAccountName({initial,save}:{initial:AccountNameSnapshot;save:SaveName}){
 const id=useId();
 const [local,setLocal]=useState<{from:string|null;snapshot:AccountNameSnapshot}|null>(null);
 const visible=local&&(local.from===initial.revision||local.snapshot.revision===initial.revision)?local.snapshot:initial;
 const [edit,setEdit]=useState<Edit|null>(null);
 const [undo,setUndo]=useState<{before:string|null;after:AccountNameSnapshot}|null>(null);
 const [pending,setPending]=useState(false);
 const [status,setStatus]=useState<{message:string;error:boolean}|null>(null);
 const running=useRef(false), pencil=useRef<HTMLButtonElement>(null), input=useRef<HTMLInputElement>(null), editingRoot=useRef<HTMLDivElement>(null);
 const editing=Boolean(edit);
 useLayoutEffect(()=>{if(editing)input.current?.focus({preventScroll:true});},[editing]);
 function remember(snapshot:AccountNameSnapshot){setLocal({from:initial.revision,snapshot});}
 function stopEdit(restore:boolean){
   setEdit(null);
   if(restore)requestAnimationFrame(()=>pencil.current?.focus({preventScroll:true}));
 }
 function cancel(){
   if(running.current)return;
   if(edit?.conflict)remember(edit.conflict);
   setStatus(null);stopEdit(true);
 }
 function start(){
   if(running.current)return;
   setEdit({base:visible,draft:visible.name??""});setStatus(null);setUndo(null);
 }
 async function commit(restore:boolean, explicitConflict=false){
   if(!edit||running.current||edit.conflict&&!explicitConflict)return;
   const expected=explicitConflict&&edit.conflict?edit.conflict:edit.base;
   if(edit.draft.trim().replace(/\s+/g," ")===(expected.name??"")){setStatus(null);stopEdit(restore);return;}
   running.current=true;setPending(true);setStatus(null);
   try{
     const result=await save(expected,edit.draft);
     if(result.ok){
       remember(result.snapshot);
       setUndo({before:expected.name,after:result.snapshot});setStatus({message:"Full name saved.",error:false});stopEdit(restore);
     }else{
       if(result.kind==="conflict"&&result.snapshot)setEdit(prev=>prev?{...prev,conflict:result.snapshot}:prev);
       setStatus({message:result.message,error:true});
     }
   }catch{setStatus({message:"Your full name could not be saved. Try again.",error:true});}
   finally{running.current=false;setPending(false);}
 }
 async function restoreName(){
   if(!undo||running.current)return;
   running.current=true;setPending(true);setStatus(null);
   try{
     const result=await save(undo.after,undo.before,true);
     if(result.ok){remember(result.snapshot);setUndo(null);setStatus({message:"Full name restored.",error:false});}
     else{if(result.snapshot){remember(result.snapshot);setUndo(null);}setStatus({message:result.message,error:true});}
   }catch{setStatus({message:"Undo could not be completed. Try again.",error:true});}
   finally{running.current=false;setPending(false);}
 }
 return <div className="grid min-w-0 gap-1">
    {edit?<div ref={editingRoot} className="grid gap-1" aria-busy={pending||undefined}>
      <label htmlFor={id} className="text-sm font-medium">Full name</label>
      <div className="flex items-center gap-1">
        <input ref={input} id={id} className={accountControlClass} type="text" autoComplete="name" maxLength={80} value={edit.draft} readOnly={pending}
          aria-invalid={status?.error||undefined} aria-describedby={status?id+"-status":undefined}
          onChange={e=>{setEdit(prev=>prev?{...prev,draft:e.target.value}:prev);if(!edit.conflict)setStatus(null);}}
          onBlur={e=>{if(e.relatedTarget instanceof Node&&editingRoot.current?.contains(e.relatedTarget))return;if(!status?.error&&!edit.conflict)void commit(false);}}
          onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();cancel();}else if(e.key==="Enter"){e.preventDefault();if(!edit.conflict)void commit(true);}}}/>
        {!edit.conflict&&<button type="button" aria-label="Done editing full name" title="Done" className={small} disabled={pending} onClick={()=>void commit(true)}><Check aria-hidden="true" className="size-5"/></button>}
        <button type="button" aria-label="Cancel editing full name" title="Cancel" className={small} disabled={pending} onClick={cancel}><X aria-hidden="true" className="size-5"/></button>
      </div>
      {edit.conflict&&<div className="grid gap-1 rounded-xl bg-md-surface-container p-2 text-sm">
        <p>Current name: {edit.conflict.name??"Not set"}</p>
        <button type="button" className="min-h-11 w-fit rounded-full px-3 text-md-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring" disabled={pending} onClick={()=>void commit(true,true)}>Apply my edit</button>
      </div>}
    </div>:<div className="grid gap-1">
      <span className="text-sm font-medium">Full name</span>
      <div className="flex min-w-0 items-center gap-1">
        <p className="min-w-0 wrap-anywhere text-base leading-[1.65]">{visible.name??"Not set"}</p>
        <button ref={pencil} type="button" aria-label="Edit full name" title="Edit full name" className={small} disabled={pending} onClick={start}><Pencil aria-hidden="true" className="size-4"/></button>
      </div>
    </div>}
    {pending?<p role="status" className="text-sm text-fg-secondary">Saving…</p>:status&&<p id={id+"-status"} role={status.error?"alert":"status"} className={status.error?"text-sm text-fg-primary":"text-sm text-fg-secondary"}>{status.message}</p>}
    {undo&&!editing&&<button type="button" className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full px-3 text-sm font-medium text-md-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-45" disabled={pending} aria-busy={pending||undefined} onClick={()=>void restoreName()}><Undo2 className="size-4" aria-hidden="true"/>Undo<span className="sr-only"> full name change</span></button>}
 </div>;
}
