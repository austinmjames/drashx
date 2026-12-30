"use client";
import Link from "next/link";
import {useEffect,useMemo,useState,useSyncExternalStore} from "react";
import {FolderPlus,Scan,Trash2,X} from "lucide-react";
import {actionButtonClass} from "@/app/components/action-button";
import {useActionConfirmation} from "@/app/components/action-confirmation";
import {DisclosureSummary} from "@/app/components/disclosure-summary";
import {fieldClass,inputClass} from "@/app/components/form-field";
import {IconAction} from "@/app/components/icon-action";
import {ModalDialog} from "@/app/components/modal-dialog";
import {SelectMenu} from "@/app/components/select-menu";
import {Skeleton} from "@/app/components/skeleton";
import {StatusLine} from "@/app/components/status-line";
import {addToDraft,draftDetails,draftDocument,mapDraftKey,parseDraft,type DraftPlace} from "@/lib/map-draft";
import type {MapPlace} from "@/lib/research-maps";
import {mapProjects,saveResearchMap,type MapProjects} from "./actions";

// Kept in this browser, so signing in or leaving the page does not lose it. Memory alone when storage is blocked.
let memory:string|null=null;const listeners=new Set<()=>void>();
const read=()=>{try{return localStorage.getItem(mapDraftKey);}catch{return memory;}};
function write(next:DraftPlace[]){memory=next.length?JSON.stringify(next):null;try{if(memory)localStorage.setItem(mapDraftKey,memory);else localStorage.removeItem(mapDraftKey);}catch{}listeners.forEach(run=>run());}
function subscribe(run:()=>void){listeners.add(run);window.addEventListener("storage",run);return ()=>{listeners.delete(run);window.removeEventListener("storage",run);};}
export function useMapDraft(places:MapPlace[]){
 const raw=useSyncExternalStore(subscribe,read,()=>null),items=useMemo(()=>draftDetails(parseDraft(raw),places),[raw,places]);
 return {items,add:(catalogId:string,modernId:string)=>write(addToDraft(parseDraft(read()),{id:crypto.randomUUID(),catalogId,modernId})),
  remove:(id:string)=>write(parseDraft(read()).filter(p=>p.id!==id)),replace:write};
}
export type MapDraft=ReturnType<typeof useMapDraft>;

export function AddedPlaces({draft,onChoose,onFit}:{draft:MapDraft;onChoose:(place:MapPlace)=>void;/** Moves the map until every added place is in view. */onFit:()=>void}){
 const {items}=draft,[saving,setSaving]=useState(false),[before,setBefore]=useState<DraftPlace[]|null>(null),[saved,setSaved]=useState<{slug:string;title:string}|null>(null);
 const {confirm,confirmationDialog}=useActionConfirmation();
 const plain=items.map(({id,catalogId,modernId})=>({id,catalogId,modernId}));
 const note=saved?<StatusLine>Saved to <bdi>{saved.title}</bdi>. <Link className="text-md-primary underline" href={`/projects/${encodeURIComponent(saved.slug)}/maps`}>Open map</Link></StatusLine>
  :before&&<StatusLine>Removed. <button type="button" className="text-md-primary underline focus-visible:outline-2 focus-visible:outline-focus-ring" onClick={()=>{draft.replace(before);setBefore(null);}}>Undo</button></StatusLine>;
 if(!items.length)return <>{confirmationDialog}{note}</>;
 return <section aria-label="Added places" className="grid min-w-0 gap-1">{confirmationDialog}
  <div className="flex min-w-0 items-start gap-1 rounded-2xl bg-md-surface-container ps-3 pe-1">
   <details className="min-w-0 flex-1"><DisclosureSummary>Added places ({items.length})</DisclosureSummary>
    <ul className="divide-y divide-border-subtle pb-1">{items.map(item=><li key={item.id} className="flex min-w-0 items-center gap-1 text-sm"><button type="button" className="min-h-11 min-w-0 flex-1 rounded-lg text-start wrap-anywhere focus-visible:outline-2 focus-visible:outline-focus-ring" onClick={()=>onChoose(item.place)}>{item.label}</button><button type="button" aria-label={`Remove ${item.label}`} title="Remove" className={actionButtonClass("quiet",true)} onClick={()=>{setSaved(null);setBefore(plain);draft.remove(item.id);}}><X className="size-4" aria-hidden="true"/></button></li>)}</ul>
    {items.length>1&&<div className="mb-1 flex flex-wrap"><button type="button" className={actionButtonClass("quiet")} onClick={onFit}><Scan className="size-4" aria-hidden="true"/>Show all</button><button type="button" className={actionButtonClass("quiet")} onClick={async()=>{if(await confirm({title:"Remove all added places?",description:"They leave this list only.",action:"Remove all",destructive:true})){setBefore(plain);draft.replace([]);}}}><Trash2 className="size-4" aria-hidden="true"/>Remove all</button></div>}
   </details>
   <button type="button" aria-label="Save to project" title="Save to project" className={actionButtonClass("quiet",true)} onClick={()=>{setSaved(null);setSaving(true);}}><FolderPlus className="size-5" aria-hidden="true"/></button>
  </div>
  {note}
  {saving&&<SaveMap items={items} onClose={()=>setSaving(false)} onSaved={project=>{setSaving(false);setBefore(null);setSaved(project);draft.replace([]);}}/>}
 </section>;
}

function SaveMap({items,onClose,onSaved}:{items:MapDraft["items"];onClose:()=>void;onSaved:(project:{slug:string;title:string})=>void}){
 const [found,setFound]=useState<MapProjects|null>(null),[picked,setPicked]=useState(""),[title,setTitle]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{let open=true;mapProjects().then(result=>{if(open)setFound(result);},()=>{if(open)setFound({state:"unavailable"});});return ()=>{open=false;};},[]);
 const projects=found?.state==="ready"?found.projects:[],project=projects.find(p=>String(p.id)===picked)??(projects.length===1?projects[0]:undefined);
 async function save(){
  if(!project||!title.trim()||busy)return;setBusy(true);setError("");
  const result=await saveResearchMap(project.id,title,draftDocument(items)).catch(()=>({error:"The map was not saved. Your places are still here; try again."}));
  setBusy(false);if(result.error)setError(result.error);else onSaved(project);
 }
 const cancel=<button type="button" className={actionButtonClass("quiet")} disabled={busy} onClick={onClose}>{projects.length?"Cancel":"Close"}</button>;
 return <ModalDialog title="Save to project" busy={busy} onClose={onClose} footer={<>{cancel}{projects.length>0&&<IconAction type="submit" form="save-research-map" action="save" label="Save map" pending={busy} disabled={!project||!title.trim()}/>}</>}>
  {!found?<div className="grid gap-3" role="status" aria-label="Loading projects"><Skeleton className="h-11 w-full"/><Skeleton className="h-11 w-full"/></div>
  :found.state==="signed-out"?<p className="text-sm"><Link className="text-md-primary underline" href="/login?next=/research/maps">Sign in</Link> to save. Your places stay here.</p>
  :found.state==="unavailable"?<StatusLine error>Projects could not be loaded. Your places are still here; try again later.</StatusLine>
  :!projects.length?<p className="text-sm">You have no project you can add a map to. <Link className="text-md-primary underline" href="/projects/new">Create a project</Link></p>
  :<form id="save-research-map" className="grid min-w-0 gap-3" onSubmit={e=>{e.preventDefault();void save();}}>
   <SelectMenu fullWidth label="Project" placeholder="Choose a project" disabled={busy} value={project?String(project.id):""} options={projects.map(p=>({value:String(p.id),label:p.title}))} onChange={setPicked}/>
   <label className={fieldClass}>Map name<input className={inputClass} maxLength={120} disabled={busy} value={title} onChange={e=>setTitle(e.target.value)}/></label>
   <p className="text-[13px] text-fg-secondary">{items.length} {items.length===1?"place":"places"}. Private to the project.</p>
   {error&&<StatusLine error>{error}</StatusLine>}
  </form>}
 </ModalDialog>;
}
