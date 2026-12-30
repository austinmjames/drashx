"use client";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {Check,Download,Trash2,X} from "lucide-react";
import {useActionConfirmation} from "@/app/components/action-confirmation";
import {actionButtonClass} from "@/app/components/action-button";
import {ButtonProgress} from "@/app/components/button-progress";
import {DisclosureSummary} from "@/app/components/disclosure-summary";
import {Field,inputClass} from "@/app/components/form-field";
import {StatusNotice} from "@/app/components/status-notice";
import {showActionToast} from "@/app/components/action-toast";
import {deletePersonalNote,savePersonalNote} from "@/app/actions/research-notebook";
import {finishedNote,noteChanged,noteLimits,validNote,type NoteDraft,type NoteSummary,type NoteValues} from "@/lib/research-notebook";

/** One private note, open for writing. The caller keeps the draft, so it can outlive this form.
 * `beside` is the short form for the reader's panel: writing comes first, and closing with unsaved words is the only thing that asks. */
export function NoteEditor({actor,draft,heading,beside=false,onEdit,onClose,onSaved,onDeleted}:{actor:string;draft:NoteDraft;heading?:ReactNode;beside?:boolean;onEdit:(values:NoteValues)=>void;onClose:()=>void;onSaved:(saved:NoteSummary,sent:NoteDraft)=>void;onDeleted:(id:string)=>void}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),locked=useRef(false),{confirm,confirmationDialog}=useActionConfirmation();
 const {values}=draft,dirty=noteChanged(draft),ready=finishedNote(values);
 // Beside the text the draft is kept by the page, which has its own warning.
 useEffect(()=>{if(beside||!dirty&&!busy)return;const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue="";};window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn);},[beside,dirty,busy]);
 async function run(work:()=>Promise<void>){if(locked.current)return;locked.current=true;setBusy(true);setError("");try{await work();}catch{setError("That did not work. Your unsaved note has not been discarded. Try again.");}finally{locked.current=false;setBusy(false);}}
 const change=<K extends keyof NoteValues>(key:K,value:NoteValues[K])=>onEdit({...values,[key]:value});
 async function close(){
  if(locked.current)return;
  if(dirty&&!(await confirm({title:"Discard unsaved changes?",description:"Your last saved note stays in your private notebook.",action:"Discard changes",destructive:true})))return;
  onClose();
 }
 const save=()=>{if(validNote(ready))void run(async()=>{
  const saved=await savePersonalNote(actor,draft.id,draft.revision,ready);
  if(!saved){setError("Your changes were not saved. Another tab may have changed this note, or your session may have expired. Keep this draft open and try again or download a copy before reopening.");return;}
  showActionToast("Private note saved");onSaved(saved,draft);
 });};
 async function remove(){
  if(!draft.revision||locked.current)return;
  if(!(await confirm({title:"Delete this private note?",description:"This removes the saved note from your own notebook. It cannot be restored.",action:"Delete note",destructive:true})))return;
  void run(async()=>{
   if(!(await deletePersonalNote(actor,draft.id,draft.revision))){setError("The note could not be deleted. It may have changed in another tab.");return;}
   showActionToast("Private note deleted");onDeleted(draft.id);
  });
 }
 function download(){
  const {notebook,title,reference,body}=ready;
  const url=URL.createObjectURL(new Blob([notebook+"\n"+title+"\n"+(reference?reference+"\n":"")+"\n"+body+"\n"],{type:"text/plain;charset=utf-8"}));
  const link=document.createElement("a");link.href=url;link.download="drashx-private-note.txt";link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 const notebook=<Field label="Notebook"><input dir="auto" required maxLength={noteLimits.notebook} className={inputClass} value={values.notebook} disabled={busy} onChange={e=>change("notebook",e.target.value)} placeholder="e.g. Historical research"/></Field>;
 const title=<Field label={beside?"Title (optional)":"Title"}><input dir="auto" required={!beside} maxLength={noteLimits.title} className={inputClass} value={values.title} disabled={busy} onChange={e=>change("title",e.target.value)}/></Field>;
 const reference=<Field label="Passage or source (optional)"><input dir="auto" maxLength={noteLimits.reference} className={inputClass} value={values.reference} disabled={busy} onChange={e=>change("reference",e.target.value)} placeholder="e.g. Job 1:1"/></Field>;
 const body=<Field label="Research note"><textarea aria-label="Research note" dir="auto" autoFocus={beside&&!draft.revision} maxLength={noteLimits.body} rows={8} className={inputClass+" resize-y rounded-xl"} value={values.body} disabled={busy} onChange={e=>change("body",e.target.value)}/></Field>;
 return <>
  {error&&<StatusNotice tone="error">{error}</StatusNotice>}
  <form {...(beside?{}:{"data-dx-authoring-editor":"","data-dx-authoring-dirty":dirty?"true":"false"})} aria-label={beside?"Private note":undefined} aria-busy={busy} onSubmit={e=>{e.preventDefault();save();}} onKeyDown={e=>{if(e.key==="Enter"&&(e.metaKey||e.ctrlKey)){e.preventDefault();save();}}} className="grid min-w-0 gap-3">
   <div className="flex items-center justify-between gap-2">
    {heading??<h2 className="font-semibold">{draft.revision?"Edit note":"New note"}</h2>}
    <button type="button" aria-label="Download a text copy of this note" title="Download text copy" className={actionButtonClass("quiet",true)} onClick={download}><Download aria-hidden="true" className="size-5"/></button>
   </div>
   {beside?<>{body}{title}<details className="min-w-0"><DisclosureSummary>Notebook and passage</DisclosureSummary><div className="grid min-w-0 gap-3 pt-1">{notebook}{reference}</div></details></>:<>{notebook}{title}{reference}{body}</>}
   <div className="flex min-w-0 flex-wrap items-center gap-2">
    {draft.revision>0&&<button type="button" className={actionButtonClass("quiet",true)+" text-status-error"} aria-label="Delete note" disabled={busy} onClick={()=>void remove()}><Trash2 aria-hidden="true" className="size-5"/></button>}
    <div className="ms-auto flex flex-wrap gap-2">
     <button type="button" aria-label="Cancel" title={beside?"Cancel":undefined} className={actionButtonClass("quiet",beside)} disabled={busy} onClick={()=>void close()}>{beside?<X aria-hidden="true" strokeWidth={1.5} className="size-5"/>:"Cancel"}</button>
     <button type="submit" aria-label="Save note" title={beside?"Save note":undefined} className={actionButtonClass("primary",beside)} disabled={busy||!validNote(ready)} aria-busy={busy}><ButtonProgress pending={busy}>{beside?<Check aria-hidden="true" strokeWidth={1.5} className="size-5"/>:"Save note"}</ButtonProgress></button>
    </div>
   </div>
  </form>
  {confirmationDialog}
 </>;
}
