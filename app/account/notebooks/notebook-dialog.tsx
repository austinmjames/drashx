"use client";
import {useState} from "react";
import {savePersonalNotebook} from "@/app/actions/research-notebook";
import {actionButtonClass} from "@/app/components/action-button";
import {ButtonProgress} from "@/app/components/button-progress";
import {Field,inputClass} from "@/app/components/form-field";
import {ModalDialog} from "@/app/components/modal-dialog";
import {StatusNotice} from "@/app/components/status-notice";
import {notebookLimits,validNotebook,type Notebook} from "@/lib/research-notebook";

/** Names a new notebook, or renames one. Render it only while open. */
export function NotebookDialog({actor,notebook,onClose,onSaved}:{actor:string;notebook?:Notebook;onClose:()=>void;onSaved:(saved:Notebook)=>void}){
 const [id]=useState(()=>notebook?.id??crypto.randomUUID()),[values,setValues]=useState({title:notebook?.title??"",description:notebook?.description??""});
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[taken,setTaken]=useState(false);
 async function save(){
  if(busy||!validNotebook(values))return;
  setBusy(true);setError("");setTaken(false);
  const saved=await savePersonalNotebook(actor,id,values).catch(()=>null);
  setBusy(false);
  if(saved==="taken"){setTaken(true);return;}
  if(saved==="full"){setError("You have 200 notebooks, the most an account can have.");return;}
  if(!saved){setError("The notebook was not saved. Try again.");return;}
  onSaved({id:saved.id,title:saved.title,description:values.description.trim(),notes:notebook?.notes??0});
 }
 return <ModalDialog title={notebook?"Rename notebook":"New notebook"} busy={busy} onClose={onClose} className="text-start" footer={<>
   <button type="button" className={actionButtonClass("quiet")} disabled={busy} onClick={onClose}>Cancel</button>
   <button type="button" className={actionButtonClass("primary")} disabled={busy||!validNotebook(values)} aria-busy={busy} onClick={()=>void save()}><ButtonProgress pending={busy}>{notebook?"Save notebook":"Create notebook"}</ButtonProgress></button>
  </>}>
  {/* The buttons are in the footer, outside these fields, so Enter is answered here. */}
  <div className="grid min-w-0 gap-3 pt-1" onKeyDown={event=>{if(event.key==="Enter"&&event.target instanceof HTMLInputElement){event.preventDefault();event.stopPropagation();void save();}}}>
   {error&&<StatusNotice tone="error">{error}</StatusNotice>}
   <Field label="Name" error={taken?"You already have a notebook with this name.":undefined}><input autoFocus dir="auto" maxLength={notebookLimits.title} className={inputClass} value={values.title} disabled={busy} onChange={event=>{setTaken(false);setValues({...values,title:event.target.value});}}/></Field>
   <Field label="Description (optional)"><input dir="auto" maxLength={notebookLimits.description} className={inputClass} value={values.description} disabled={busy} onChange={event=>setValues({...values,description:event.target.value})}/></Field>
  </div>
 </ModalDialog>;
}
