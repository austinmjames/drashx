"use client";
import {Check,Pencil,X} from "lucide-react";
import {useId,useRef,useState} from "react";
import {accountControlClass} from "@/app/components/account-fields";
import {normalizeNamedTranslation,originalNamedTranslationLabel,type NamedProjectTranslation} from "@/lib/named-project-translations";

export type NameSaveResult={ok:true;item:NamedProjectTranslation}|{ok:false;message:string};
type Save=(expected:NamedProjectTranslation,name:string)=>Promise<NameSaveResult>;
const iconButton="inline-grid size-11 shrink-0 place-items-center rounded-full text-md-primary hover:bg-md-secondary-container focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-45";

export function NamedTranslationName({initial,save}:{initial:NamedProjectTranslation;save?:Save}){
 const id=useId(),[snapshot,setSnapshot]=useState(initial),[draft,setDraft]=useState<string|null>(null);
 const [pending,setPending]=useState(false),[message,setMessage]=useState<{error:boolean;text:string}|null>(null);
 const running=useRef(false),pencil=useRef<HTMLButtonElement>(null),input=useRef<HTMLInputElement>(null);
 function close(){setDraft(null);requestAnimationFrame(()=>pencil.current?.focus({preventScroll:true}));}
 async function commit(){
   if(draft===null||!save||running.current)return;
   const normalized=normalizeNamedTranslation(draft);
   if(!normalized){setMessage({error:true,text:"Enter a name of up to 120 characters."});return;}
   if(normalized===snapshot.name){setMessage(null);close();return;}
   running.current=true;setPending(true);setMessage(null);
   try{
     const result=await save(snapshot,normalized);
     if(result.ok){setSnapshot(result.item);setMessage({error:false,text:"Saved."});close();}
     else setMessage({error:true,text:result.message});
   }catch{setMessage({error:true,text:"Name could not be saved. Try again."});}
   finally{setPending(false);running.current=false;}
 }
 return <div className="grid min-w-0 gap-1 border-b border-border-control pb-3 last:border-0 last:pb-0">
  <span className="text-sm font-medium">{snapshot.workTitle}</span>
  <span className="text-xs text-fg-secondary">Original: {originalNamedTranslationLabel(snapshot)}</span>
  {draft!==null?<div className="grid min-w-0 gap-1" aria-busy={pending||undefined}>
    <label htmlFor={id} className="text-xs text-fg-secondary">Edited translation name</label>
    <div className="flex min-w-0 items-start gap-1">
     <input id={id} ref={input} value={draft} dir="auto" className={accountControlClass} maxLength={240} readOnly={pending}
       onChange={e=>{setDraft(e.target.value);setMessage(null);}} aria-invalid={message?.error||undefined}
       onKeyDown={e=>{if(e.nativeEvent.isComposing)return;if(e.key==="Escape"&&!pending){e.preventDefault();setMessage(null);close();}else if(e.key==="Enter"){e.preventDefault();void commit();}}}/>
     <button type="button" className={iconButton} onClick={()=>void commit()} disabled={pending} title="Save name" aria-label={"Save "+snapshot.workTitle+" translation name"}><Check aria-hidden="true" className="size-5"/></button>
     <button type="button" className={iconButton} disabled={pending} title="Cancel" aria-label="Cancel editing name" onClick={()=>{setMessage(null);close();}}><X aria-hidden="true" className="size-5"/></button>
    </div>
   </div>:<div className="flex min-w-0 items-center gap-1">
    <p dir="auto" className="min-w-0 wrap-anywhere">{snapshot.name??"Unnamed edited translation"}</p>
    {save&&snapshot.consistent&&<button ref={pencil} type="button" className={iconButton} title="Edit name" aria-label={"Edit "+snapshot.workTitle+" translation name"}
     onClick={()=>{setDraft(snapshot.name??"");setMessage(null);requestAnimationFrame(()=>input.current?.focus({preventScroll:true}));}}><Pencil aria-hidden="true" className="size-4"/></button>}
   </div>}
   {!snapshot.consistent&&<p role="status" className="text-xs text-fg-secondary">Source provenance needs review before naming.</p>}
   {pending?<p role="status" className="text-xs text-fg-secondary">Saving…</p>:message&&<p role={message.error?"alert":"status"} className="text-xs text-fg-secondary">{message.text}</p>}
 </div>;
}
