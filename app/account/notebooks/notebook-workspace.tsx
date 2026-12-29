"use client";
import {useEffect,useRef,useState} from "react";
import {BookOpen,ChevronRight,Download,Lock,Trash2} from "lucide-react";
import {useActionConfirmation} from "@/app/components/action-confirmation";
import {AddAction,actionButtonClass} from "@/app/components/action-button";
import {ButtonProgress} from "@/app/components/button-progress";
import {PageHeader} from "@/app/components/page-header";
import {SearchField} from "@/app/components/search-field";
import {Field,inputClass} from "@/app/components/form-field";
import {StatusNotice} from "@/app/components/status-notice";
import {showActionToast} from "@/app/components/action-toast";
import {NOTE_PAGE_SIZE,noteLimits,validNote,type Note,type NoteSummary,type NoteValues} from "@/lib/research-notebook";
import {listPersonalNotes,readPersonalNote,savePersonalNote,deletePersonalNote} from "@/app/actions/research-notebook";

const emptyValues:NoteValues={notebook:"General",title:"",reference:"",body:""};
const fromNote=(note:Note):NoteValues=>({notebook:note.notebook,title:note.title,reference:note.reference,body:note.body});
const date=new Intl.DateTimeFormat("en",{dateStyle:"medium",timeZone:"UTC"});
type Editor={id:string;revision:number;original:NoteValues;values:NoteValues};
export function NotebookWorkspace({actor,initial}:{actor:string;initial:NoteSummary[]|null}){
 const [rows,setRows]=useState(initial),[query,setQuery]=useState(""),[applied,setApplied]=useState(""),[offset,setOffset]=useState(0);
 const [editor,setEditor]=useState<Editor|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const locked=useRef(false),{confirm,confirmationDialog}=useActionConfirmation(),heading=useRef<HTMLDivElement>(null);
 const dirty=!!editor&&Object.keys(editor.values).some(key=>editor.values[key as keyof NoteValues]!==editor.original[key as keyof NoteValues]);
 useEffect(()=>{if(!dirty&&!busy)return;const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue="";};window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn);},[dirty,busy]);
 function focus(){requestAnimationFrame(()=>heading.current?.focus());}
 async function run(work:()=>Promise<void>){if(locked.current)return;locked.current=true;setBusy(true);setError("");try{await work();}catch{setError("That did not work. Your unsaved note has not been discarded. Try again.");}finally{locked.current=false;setBusy(false);}}
 async function load(nextQuery:string,nextOffset:number){
  const found=await listPersonalNotes(actor,nextQuery,nextOffset);
  if(found===null){setError("Could not load your notes. Try again.");return;}
  setRows(found);setApplied(nextQuery);setOffset(nextOffset);
 }
 function start(){
  if(locked.current)return;
  const values={...emptyValues};setEditor({id:crypto.randomUUID(),revision:0,original:values,values:{...values}});setError("");focus();
 }
 function open(id:string){void run(async()=>{
  const note=await readPersonalNote(actor,id);if(!note){setError("This note could not be opened. Refresh your list and try again.");return;}
  const values=fromNote(note);setEditor({id,revision:note.revision,original:values,values:{...values}});focus();
 });}
 function change<K extends keyof NoteValues>(key:K,value:NoteValues[K]){setEditor(current=>current?{...current,values:{...current.values,[key]:value}}:null);}
 async function close(){
  if(locked.current)return;
  if(dirty&&!(await confirm({title:"Discard unsaved changes?",description:"Your last saved note stays in your private notebook.",action:"Discard changes",destructive:true})))return;
  setEditor(null);setError("");focus();
 }
 function save(){
  if(!editor||!validNote(editor.values))return;
  void run(async()=>{
   const saved=await savePersonalNote(actor,editor.id,editor.revision,editor.values);
   if(!saved){setError("Your changes were not saved. Another tab may have changed this note, or your session may have expired. Keep this draft open and try again or download a copy before reopening.");return;}
   setEditor(null);showActionToast("Private note saved");focus();
   await load(applied,0);
  });
 }
 async function remove(){
  if(!editor||!editor.revision||locked.current)return;
  if(!(await confirm({title:"Delete this private note?",description:"This removes the saved note from your own notebook. It cannot be restored.",action:"Delete note",destructive:true})))return;
  void run(async()=>{
   if(!(await deletePersonalNote(actor,editor.id,editor.revision))){setError("The note could not be deleted. It may have changed in another tab.");return;}
   setEditor(null);showActionToast("Private note deleted");focus();await load(applied,0);
  });
 }
 function download(){
  if(!editor)return;
  const {notebook,title,reference,body}=editor.values;
  const url=URL.createObjectURL(new Blob([notebook+"\n"+title+"\n"+(reference?reference+"\n":"")+"\n"+body+"\n"],{type:"text/plain;charset=utf-8"}));
  const link=document.createElement("a");link.href=url;link.download="drashx-private-note.txt";link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <>
  <PageHeader title="Private notebooks" back={{href:"/research/resources",label:"Back to Resources",guarded:true}} actions={!editor?<AddAction label="New note" variant="primary" disabled={busy} onClick={start}/>:undefined}/>
  <p className="flex min-w-0 items-start gap-2 text-sm text-fg-secondary"><Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true"/>Only you can access these notes in DrashX. They do not appear in project discussions, public shares or book exports.</p>
  <div tabIndex={-1} ref={heading} className="grid min-w-0 gap-3 outline-none" aria-label={editor?"Private note editor":"Private note list"}>
   {error&&<StatusNotice tone="error">{error}</StatusNotice>}
   {editor?<form data-dx-authoring-editor data-dx-authoring-dirty={dirty?"true":"false"} aria-busy={busy} onSubmit={e=>{e.preventDefault();save();}} className="grid min-w-0 gap-3">
    <div className="flex items-center justify-between gap-2">
     <h2 className="font-semibold">{editor.revision?"Edit note":"New note"}</h2>
     <button type="button" aria-label="Download a text copy of this note" title="Download text copy" className={actionButtonClass("quiet",true)} onClick={download}><Download aria-hidden="true" className="size-5"/></button>
    </div>
    <Field label="Notebook"><input dir="auto" required maxLength={noteLimits.notebook} className={inputClass} value={editor.values.notebook} disabled={busy} onChange={e=>change("notebook",e.target.value)} placeholder="e.g. Historical research"/></Field>
    <Field label="Title"><input dir="auto" required maxLength={noteLimits.title} className={inputClass} value={editor.values.title} disabled={busy} onChange={e=>change("title",e.target.value)}/></Field>
    <Field label="Passage or source (optional)"><input dir="auto" maxLength={noteLimits.reference} className={inputClass} value={editor.values.reference} disabled={busy} onChange={e=>change("reference",e.target.value)} placeholder="e.g. Job 1:1"/></Field>
    <Field label="Research note"><textarea aria-label="Research note" dir="auto" maxLength={noteLimits.body} rows={8} className={inputClass+" resize-y rounded-xl"} value={editor.values.body} disabled={busy} onChange={e=>change("body",e.target.value)}/></Field>
    <div className="flex min-w-0 flex-wrap items-center gap-2">
     {editor.revision>0&&<button type="button" className={actionButtonClass("quiet",true)+" text-status-error"} aria-label="Delete note" disabled={busy} onClick={()=>void remove()}><Trash2 aria-hidden="true" className="size-5"/></button>}
     <div className="ms-auto flex flex-wrap gap-2">
      <button type="button" className={actionButtonClass("quiet")} disabled={busy} onClick={()=>void close()}>Cancel</button>
      <button type="submit" className={actionButtonClass("primary")} disabled={busy||!validNote(editor.values)} aria-busy={busy}><ButtonProgress pending={busy}>Save note</ButtonProgress></button>
     </div>
    </div>
   </form>:<>
    <form role="search" aria-label="Private notebooks" onSubmit={e=>{e.preventDefault();void run(()=>load(query.trim(),0));}}><SearchField label="Find a note" value={query} pending={busy} disabled={busy} onChange={e=>setQuery(e.target.value)}/></form>
    {rows===null?<StatusNotice tone="error" retry={()=>void run(()=>load(applied,offset))} retrying={busy}>Your notebooks could not be loaded.</StatusNotice>:rows.length===0?<div className="rounded-xl bg-md-surface-container p-4 text-sm text-fg-secondary">{applied?"No matching notes. Try another search.":"No notes yet. Create a private note to get started."}</div>:<ul aria-label="Private notes" className="divide-y divide-border-subtle rounded-xl bg-md-surface-container p-1">
      {rows.slice(0,NOTE_PAGE_SIZE).map(note=><li key={note.id}><button type="button" onClick={()=>open(note.id)} disabled={busy} className="flex min-h-12 w-full min-w-0 items-center gap-3 rounded-lg p-3 text-start hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:cursor-not-allowed disabled:text-fg-secondary">
       <BookOpen aria-hidden="true" className="size-5 shrink-0 text-fg-secondary"/><span className="grid min-w-0 flex-1 gap-1"><bdi className="wrap-anywhere font-medium">{note.title}</bdi><span className="text-xs text-fg-secondary"><bdi className="wrap-anywhere">{note.notebook}</bdi>{note.reference&&<> · <bdi className="wrap-anywhere">{note.reference}</bdi></>}</span><time dateTime={note.updated_at} className="text-xs text-fg-secondary">{date.format(new Date(note.updated_at))}</time></span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/>
      </button></li>)}</ul>}
    {rows&&<div className="flex flex-wrap justify-between gap-2">{offset>0&&<button className={actionButtonClass("quiet")} disabled={busy} onClick={()=>void run(()=>load(applied,Math.max(0,offset-NOTE_PAGE_SIZE)))}>Previous</button>}{rows.length>NOTE_PAGE_SIZE&&<button className={actionButtonClass("tonal")+" ms-auto"} disabled={busy} onClick={()=>void run(()=>load(applied,offset+NOTE_PAGE_SIZE))}>Next</button>}</div>}
   </>}
  </div>
  {confirmationDialog}
 </>;
}
