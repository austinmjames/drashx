"use client";
import {useRef,useState} from "react";
import {BookOpen,ChevronRight,Lock} from "lucide-react";
import {AddAction,actionButtonClass} from "@/app/components/action-button";
import {PageHeader} from "@/app/components/page-header";
import {SearchField} from "@/app/components/search-field";
import {StatusNotice} from "@/app/components/status-notice";
import {NOTE_PAGE_SIZE,newNote,openedNote,type NoteDraft,type NoteSummary} from "@/lib/research-notebook";
import {listPersonalNotes,readPersonalNote} from "@/app/actions/research-notebook";
import {NoteEditor} from "./note-editor";

const date=new Intl.DateTimeFormat("en",{dateStyle:"medium",timeZone:"UTC"});
export function NotebookWorkspace({actor,initial}:{actor:string;initial:NoteSummary[]|null}){
 const [rows,setRows]=useState(initial),[query,setQuery]=useState(""),[applied,setApplied]=useState(""),[offset,setOffset]=useState(0);
 const [editor,setEditor]=useState<NoteDraft|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const locked=useRef(false),heading=useRef<HTMLDivElement>(null);
 function focus(){requestAnimationFrame(()=>heading.current?.focus());}
 async function run(work:()=>Promise<void>){if(locked.current)return;locked.current=true;setBusy(true);setError("");try{await work();}catch{setError("That did not work. Your unsaved note has not been discarded. Try again.");}finally{locked.current=false;setBusy(false);}}
 async function load(nextQuery:string,nextOffset:number){
  const found=await listPersonalNotes(actor,nextQuery,nextOffset);
  if(found===null){setError("Could not load your notes. Try again.");return;}
  setRows(found);setApplied(nextQuery);setOffset(nextOffset);
 }
 function start(){
  if(locked.current)return;
  setEditor(newNote());setError("");focus();
 }
 function open(id:string){void run(async()=>{
  const note=await readPersonalNote(actor,id);if(!note){setError("This note could not be opened. Refresh your list and try again.");return;}
  setEditor(openedNote(note));focus();
 });}
 function done(){setEditor(null);focus();void run(()=>load(applied,0));}
 return <>
  <PageHeader title="Private notebooks" back={{href:"/research/resources",label:"Back to Resources",guarded:true}} actions={!editor?<AddAction label="New note" variant="primary" disabled={busy} onClick={start}/>:undefined}/>
  <p className="flex min-w-0 items-start gap-2 text-sm text-fg-secondary"><Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true"/>Only you can access these notes in DrashX. They do not appear in project discussions, public shares or book exports.</p>
  <div tabIndex={-1} ref={heading} className="grid min-w-0 gap-3 outline-none" aria-label={editor?"Private note editor":"Private note list"}>
   {error&&<StatusNotice tone="error">{error}</StatusNotice>}
   {editor?<NoteEditor key={editor.id} actor={actor} draft={editor} onEdit={values=>setEditor(current=>current?{...current,values}:null)} onClose={()=>{setEditor(null);focus();}} onSaved={done} onDeleted={done}/>:<>
    <form role="search" aria-label="Private notebooks" onSubmit={e=>{e.preventDefault();void run(()=>load(query.trim(),0));}}><SearchField label="Find a note" value={query} pending={busy} disabled={busy} onChange={e=>setQuery(e.target.value)}/></form>
    {rows===null?<StatusNotice tone="error" retry={()=>void run(()=>load(applied,offset))} retrying={busy}>Your notebooks could not be loaded.</StatusNotice>:rows.length===0?<div className="rounded-xl bg-md-surface-container p-4 text-sm text-fg-secondary">{applied?"No matching notes. Try another search.":"No notes yet. Create a private note to get started."}</div>:<ul aria-label="Private notes" className="divide-y divide-border-subtle rounded-xl bg-md-surface-container p-1">
      {rows.slice(0,NOTE_PAGE_SIZE).map(note=><li key={note.id}><button type="button" onClick={()=>open(note.id)} disabled={busy} className="flex min-h-12 w-full min-w-0 items-center gap-3 rounded-lg p-3 text-start hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:cursor-not-allowed disabled:text-fg-secondary">
       <BookOpen aria-hidden="true" className="size-5 shrink-0 text-fg-secondary"/><span className="grid min-w-0 flex-1 gap-1"><bdi className="wrap-anywhere font-medium">{note.title}</bdi><span className="text-xs text-fg-secondary"><bdi className="wrap-anywhere">{note.notebook}</bdi>{note.reference&&<> · <bdi className="wrap-anywhere">{note.reference}</bdi></>}</span><time dateTime={note.updated_at} className="text-xs text-fg-secondary">{date.format(new Date(note.updated_at))}</time></span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/>
      </button></li>)}</ul>}
    {rows&&<div className="flex flex-wrap justify-between gap-2">{offset>0&&<button className={actionButtonClass("quiet")} disabled={busy} onClick={()=>void run(()=>load(applied,Math.max(0,offset-NOTE_PAGE_SIZE)))}>Previous</button>}{rows.length>NOTE_PAGE_SIZE&&<button className={actionButtonClass("tonal")+" ms-auto"} disabled={busy} onClick={()=>void run(()=>load(applied,offset+NOTE_PAGE_SIZE))}>Next</button>}</div>}
   </>}
  </div>
 </>;
}
