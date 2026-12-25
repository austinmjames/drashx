"use client";

import { Check, Pencil, Undo2, X } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { pageTitleClass } from "@/app/components/page-header";
import { accountControlClass } from "@/app/components/account-fields";
import { normalizeProjectDetail, type ProjectDetailField, type ProjectDetailResult, type ProjectDetailSnapshot } from "@/lib/project-detail-edit";

type Save = (expected: ProjectDetailSnapshot, value: string) => Promise<ProjectDetailResult>;
type Edit = { base: ProjectDetailSnapshot; draft: string; conflict?: ProjectDetailSnapshot };
const button = "inline-grid size-11 shrink-0 place-items-center rounded-full text-fg-secondary hover:bg-md-surface-high hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-45";

export function InlineProjectDetail({ field, initial, save, publicIdentity=false, heading=false }: { field: ProjectDetailField; initial: ProjectDetailSnapshot; save?: Save; publicIdentity?:boolean; heading?:boolean }) {
  const label = field === "title" ? "Project name" : "About";
  const id = useId();
  const [local, setLocal] = useState<{from:string;snapshot:ProjectDetailSnapshot}|null>(null);
  const visible = local && (local.from === initial.revision || local.snapshot.revision === initial.revision) ? local.snapshot : initial;
  const [edit,setEdit] = useState<Edit|null>(null);
  const [undo,setUndo] = useState<{before:string;after:ProjectDetailSnapshot}|null>(null);
  const [pending,setPending] = useState(false);
  const [status,setStatus] = useState<{message:string;error:boolean}|null>(null);
  const running=useRef(false), pencil=useRef<HTMLButtonElement>(null), editor=useRef<HTMLDivElement>(null);
  const editing=Boolean(edit);
  useLayoutEffect(()=>{ if(editing)editor.current?.querySelector<HTMLInputElement|HTMLTextAreaElement>("input,textarea")?.focus({preventScroll:true}); },[editing]);
  const remember=(snapshot:ProjectDetailSnapshot)=>setLocal({from:initial.revision,snapshot});
  const stop=(restore:boolean)=>{setEdit(null);if(restore)requestAnimationFrame(()=>pencil.current?.focus({preventScroll:true}));};
  function cancel(){if(running.current)return;if(edit?.conflict)remember(edit.conflict);setStatus(null);stop(true);}
  async function commit(restore:boolean,retry=false){
    if(!edit||!save||running.current||edit.conflict&&!retry)return;
    const expected=retry&&edit.conflict?edit.conflict:edit.base;
    if(normalizeProjectDetail(field,edit.draft)===expected.value&&(!restore||!publicIdentity)){setStatus(null);stop(restore);return;}
    running.current=true;setPending(true);setStatus(null);
    try{
      const result=await save(expected,edit.draft);
      if(result.ok){remember(result.snapshot);setUndo(expected.value===result.snapshot.value?null:{before:expected.value,after:result.snapshot});setStatus({message:"Saved.",error:false});stop(restore);}
      else{if(result.kind==="conflict"&&result.snapshot)setEdit(old=>old?{...old,conflict:result.snapshot}:old);setStatus({message:result.message,error:true});}
    }catch{setStatus({message:"Could not save your edit. Try again.",error:true});}
    finally{running.current=false;setPending(false);}
  }
  async function restore(){
    if(!undo||!save||running.current)return;
    running.current=true;setPending(true);setStatus(null);
    try{
      const result=await save(undo.after,undo.before);
      if(result.ok){remember(result.snapshot);setUndo(null);setStatus({message:"Restored.",error:false});}
      else{if(result.snapshot){remember(result.snapshot);setUndo(null);}setStatus({message:result.message,error:true});}
    }catch{setStatus({message:"Undo failed. Try again.",error:true});}
    finally{running.current=false;setPending(false);}
  }
  const inputProps={id,value:edit?.draft??"",readOnly:pending,dir:"auto" as const,"aria-invalid":status?.error||undefined,"aria-describedby":status?id+"-status":undefined,
    onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>{setEdit(old=>old?{...old,draft:e.target.value}:old);if(!edit?.conflict)setStatus(null);},
    onBlur:(e:React.FocusEvent<HTMLInputElement|HTMLTextAreaElement>)=>{if(e.relatedTarget instanceof Node&&editor.current?.contains(e.relatedTarget))return;if(!status?.error&&!edit?.conflict)void commit(false);},
    onKeyDown:(e:React.KeyboardEvent<HTMLInputElement|HTMLTextAreaElement>)=>{if(e.nativeEvent.isComposing)return;if(e.key==="Escape"){e.preventDefault();cancel();}else if(e.key==="Enter"&&(field==="title"||e.ctrlKey||e.metaKey)){e.preventDefault();if(!edit?.conflict)void commit(true);}}};
  return <div className="grid min-w-0 gap-1">
    {edit?<div ref={editor} className="grid min-w-0 gap-1" aria-busy={pending||undefined}>
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <div className="grid min-w-0 gap-1 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-start">
        {field==="title"?<input {...inputProps} className={accountControlClass}/>:<textarea {...inputProps} className={accountControlClass+" min-h-24 py-2"} rows={3}/>}
        <div className="flex justify-end gap-1 sm:contents">
        {!edit.conflict&&<button type="button" aria-label={"Done editing "+label} title="Done" className={button} disabled={pending} onClick={()=>void commit(true)}><Check aria-hidden="true" className="size-5"/></button>}
        <button type="button" aria-label={"Cancel editing "+label} title="Cancel" className={button} disabled={pending} onClick={cancel}><X aria-hidden="true" className="size-5"/></button>
        </div>
      </div>
      {edit.conflict&&<div className="grid gap-1 rounded-xl bg-md-surface-container p-2 text-sm"><p className="whitespace-pre-wrap wrap-anywhere">Current value: {edit.conflict.value||"Not set"}</p><button type="button" className="min-h-11 w-fit rounded-full px-3 text-md-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring" disabled={pending} onClick={()=>void commit(true,true)}>Apply my edit</button></div>}
    </div>:<div className="grid min-w-0">
      {!heading&&<span className="sr-only">{label}</span>}
      <div className="flex min-h-11 min-w-0 items-center gap-1">
        {heading?<h1 dir="auto" className={pageTitleClass}>{visible.value}</h1>:<p dir="auto" className="min-w-0 flex-1 whitespace-pre-wrap text-sm leading-normal wrap-anywhere">{visible.value||"No description"}</p>}
        {save&&<button ref={pencil} type="button" aria-label={"Edit "+label} title={"Edit "+label} className={button} disabled={pending} onClick={()=>{setEdit({base:visible,draft:visible.value});setUndo(null);setStatus(null);}}><Pencil aria-hidden="true" className="size-4"/></button>}
      </div>
    </div>}
    {pending?<p role="status" className="text-xs text-fg-secondary">Saving…</p>:status&&<p id={id+"-status"} role={status.error?"alert":"status"} className="text-xs text-fg-secondary">{status.message}</p>}
    {undo&&!edit&&<button type="button" className="flex min-h-11 w-fit items-center gap-1 rounded-full px-2 text-sm text-md-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring" disabled={pending} onClick={()=>void restore()}><Undo2 aria-hidden="true" className="size-4"/>Undo<span className="sr-only"> {label} change</span></button>}
  </div>;
}
