"use client";
import {useRef,useState,type ReactNode} from "react";
import {useRouter} from "next/navigation";
import {ChevronRight,FileText,Lock,NotebookText,Pencil,Trash2} from "lucide-react";
import {useActionConfirmation} from "@/app/components/action-confirmation";
import {AddAction,actionButtonClass} from "@/app/components/action-button";
import {GuardedWorkspaceLink} from "@/app/components/guarded-workspace-link";
import {PageHeader} from "@/app/components/page-header";
import {SearchField} from "@/app/components/search-field";
import {StatusNotice} from "@/app/components/status-notice";
import {NOTE_PAGE_SIZE,UNFILED,lastNotebook,newNote,openedNote,type NoteDraft,type NoteSummary,type Notebook,type NotebookShelf} from "@/lib/research-notebook";
import {deletePersonalNotebook,listPersonalNotes,readPersonalNote} from "@/app/actions/research-notebook";
import {NotebookDialog} from "./notebook-dialog";
import {NoteEditor} from "./note-editor";
import {Facts} from "./note-facts";

const date=new Intl.DateTimeFormat("en",{dateStyle:"medium",timeZone:"UTC"});
const home="/account/notebooks";
const row="flex min-h-12 w-full min-w-0 items-center gap-3 rounded-lg p-3 text-start hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:cursor-not-allowed disabled:text-fg-secondary";
const list="divide-y divide-border-subtle rounded-xl bg-md-surface-container p-1";
const count=(notes:number)=>notes===1?"1 note":`${notes} notes`;
/** Notebooks and, under them, every note. `within` shows one notebook, or "unfiled" for the notes without one. */
export function NotebookWorkspace({actor,within,shelf,initial}:{actor:string;within:string|null;shelf:NotebookShelf|null;initial:NoteSummary[]|null}){
 const router=useRouter(),{confirm,confirmationDialog}=useActionConfirmation();
 const [rows,setRows]=useState(initial),[query,setQuery]=useState(""),[applied,setApplied]=useState(""),[offset,setOffset]=useState(0);
 const [editor,setEditor]=useState<NoteDraft|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[naming,setNaming]=useState(false),[made,setMade]=useState<Notebook[]>([]);
 const locked=useRef(false),heading=useRef<HTMLDivElement>(null);
 // A notebook just made shows before the page has read the list again.
 const notebooks=[...shelf?.notebooks??[],...made.filter(one=>!shelf?.notebooks.some(known=>known.id===one.id))];
 const here=within&&within!=="unfiled"?notebooks.find(notebook=>notebook.id===within):undefined;
 const title=within===null?"Private notebooks":here?.title??UNFILED;
 function focus(){requestAnimationFrame(()=>heading.current?.focus());}
 async function run(work:()=>Promise<void>){if(locked.current)return;locked.current=true;setBusy(true);setError("");try{await work();}catch{setError("That did not work. Your unsaved note has not been discarded. Try again.");}finally{locked.current=false;setBusy(false);}}
 async function load(nextQuery:string,nextOffset:number){
  const found=await listPersonalNotes(actor,nextQuery,nextOffset,within);
  if(found===null){setError("Could not load your notes. Try again.");return;}
  setRows(found);setApplied(nextQuery);setOffset(nextOffset);
 }
 function start(){
  if(locked.current)return;
  setEditor(newNote({notebook_id:within===null?lastNotebook(notebooks):here?.id??null}));setError("");focus();
 }
 function open(id:string){void run(async()=>{
  const note=await readPersonalNote(actor,id);if(!note){setError("This note could not be opened. Refresh your list and try again.");return;}
  setEditor(openedNote(note));focus();
 });}
 function done(){setEditor(null);focus();router.refresh();void run(()=>load(applied,0));}
 async function removeNotebook(){
  if(!here||locked.current)return;
  if(!(await confirm({title:"Delete this notebook?",description:here.notes?`Its ${count(here.notes)} will move to ${UNFILED}.`:"It has no notes.",action:"Delete notebook",destructive:true})))return;
  void run(async()=>{
   if(await deletePersonalNotebook(actor,here.id))router.replace(home);else setError("The notebook could not be deleted. Try again.");
  });
 }
 const notes=rows===null?<StatusNotice tone="error" retry={()=>void run(()=>load(applied,offset))} retrying={busy}>Your notes could not be loaded.</StatusNotice>:rows.length===0?<div className="rounded-xl bg-md-surface-container p-4 text-sm text-fg-secondary">{applied?"No matching notes. Try another search.":within===null?"No notes yet. Create a private note to get started.":"No notes in this notebook."}</div>:<ul aria-label="Private notes" className={list}>
  {rows.slice(0,NOTE_PAGE_SIZE).map(note=><li key={note.id}><button type="button" onClick={()=>open(note.id)} disabled={busy} className={row}>
   <FileText aria-hidden="true" strokeWidth={1.5} className="size-5 shrink-0 text-fg-secondary"/><span className="grid min-w-0 flex-1 gap-1"><bdi className="wrap-anywhere font-medium">{note.title}</bdi><Facts facts={[note.reference,note.source,within===null?note.notebook:""]}/><time dateTime={note.updated_at} className="text-xs text-fg-secondary">{date.format(new Date(note.updated_at))}</time></span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/>
  </button></li>)}</ul>;
 return <>
  <PageHeader title={title} back={within===null?{href:"/research/resources",label:"Back to Resources",guarded:true}:{href:home,label:"Back to Private notebooks",guarded:true}} actions={!editor?<>
   {here&&<><button type="button" aria-label="Rename notebook" title="Rename notebook" className={actionButtonClass("quiet",true)} disabled={busy} onClick={()=>setNaming(true)}><Pencil aria-hidden="true" strokeWidth={1.5} className="size-5"/></button>
   <button type="button" aria-label="Delete notebook" title="Delete notebook" className={actionButtonClass("quiet",true)} disabled={busy} onClick={()=>void removeNotebook()}><Trash2 aria-hidden="true" strokeWidth={1.5} className="size-5"/></button></>}
   <AddAction label="New note" variant="primary" disabled={busy} onClick={start}/>
  </>:undefined}/>
  {within===null?<p className="flex min-w-0 items-start gap-2 text-sm text-fg-secondary"><Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true"/>Only you can access these notes in DrashX. They do not appear in project discussions, public shares or book exports.</p>:here?.description&&!editor?<p className="text-sm text-fg-secondary wrap-anywhere"><bdi>{here.description}</bdi></p>:null}
  <div tabIndex={-1} ref={heading} className="grid min-w-0 gap-3 outline-none" aria-label={editor?"Private note editor":"Private note list"}>
   {error&&<StatusNotice tone="error">{error}</StatusNotice>}
   {editor?<NoteEditor key={editor.id} actor={actor} draft={editor} notebooks={notebooks} onNotebook={notebook=>{setMade(all=>[...all,notebook]);router.refresh();}} onEdit={values=>setEditor(current=>current?{...current,values}:null)} onClose={()=>{setEditor(null);focus();}} onSaved={done} onDeleted={done}/>:<>
    <form role="search" aria-label={title} onSubmit={e=>{e.preventDefault();void run(()=>load(query.trim(),0));}}><SearchField label="Find a note" value={query} pending={busy} disabled={busy} onChange={e=>setQuery(e.target.value)}/></form>
    {within===null&&!applied?<>
     <Part title="Notebooks" action={<AddAction label="New notebook" iconOnly variant="quiet" disabled={busy} onClick={()=>setNaming(true)}/>}>
      {shelf===null&&<StatusNotice tone="error" retry={()=>router.refresh()}>Your notebooks could not be loaded.</StatusNotice>}
      <ul aria-label="Notebooks" className={list}>{[...shelf?[{id:"unfiled",title:UNFILED,description:"",notes:shelf.unfiled}]:[],...notebooks].map(notebook=><li key={notebook.id}><GuardedWorkspaceLink prefetch={false} href={`${home}?in=${notebook.id}`} className={row}>
       <NotebookText aria-hidden="true" strokeWidth={1.5} className="size-5 shrink-0 text-fg-secondary"/><span className="grid min-w-0 flex-1 gap-1"><bdi className="wrap-anywhere font-medium">{notebook.title}</bdi><span className="text-xs text-fg-secondary">{count(notebook.notes)}</span></span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/>
      </GuardedWorkspaceLink></li>)}</ul>
     </Part>
     <Part title="All notes">{notes}</Part>
    </>:notes}
    {rows&&<div className="flex flex-wrap justify-between gap-2">{offset>0&&<button className={actionButtonClass("quiet")} disabled={busy} onClick={()=>void run(()=>load(applied,Math.max(0,offset-NOTE_PAGE_SIZE)))}>Previous</button>}{rows.length>NOTE_PAGE_SIZE&&<button className={actionButtonClass("tonal")+" ms-auto"} disabled={busy} onClick={()=>void run(()=>load(applied,offset+NOTE_PAGE_SIZE))}>Next</button>}</div>}
   </>}
  </div>
  {naming&&<NotebookDialog actor={actor} notebook={here} onClose={()=>setNaming(false)} onSaved={notebook=>{setNaming(false);if(!here)setMade(all=>[...all,notebook]);router.refresh();}}/>}
  {confirmationDialog}
 </>;
}
function Part({title,action,children}:{title:string;action?:ReactNode;children:ReactNode}){
 return <section aria-label={title} className="grid min-w-0 gap-1"><div className="flex min-h-11 items-center justify-between gap-2"><h2 className="text-base font-semibold">{title}</h2>{action}</div>{children}</section>;
}
