"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {actionButtonClass} from "@/app/components/action-button";
import {fieldClass,inputClass} from "@/app/components/form-field";
import {IconAction} from "@/app/components/icon-action";
import {ModalDialog} from "@/app/components/modal-dialog";
import {SelectMenu} from "@/app/components/select-menu";
import {Skeleton} from "@/app/components/skeleton";
import {StatusLine} from "@/app/components/status-line";
import {addTimelineEvent,timelineChoices,timelineProjects,type TimelineChoice,type TimelineProjects} from "./timeline-actions";

const unavailable="Projects could not be loaded. Try again later.",link="text-md-primary underline";
export type AddedTo={slug:string;title:string};
/** Copies one research event to a timeline of any project the person may edit. The project they work in stays the same. */
export function AddToTimeline({event,onClose,onAdded}:{event:{id:string;title:string};onClose:()=>void;onAdded:(project:AddedTo)=>void}){
 const [found,setFound]=useState<TimelineProjects|null>(null),[picked,setPicked]=useState<number|null>(null),[lists,setLists]=useState<{project:number;items:TimelineChoice[]|null}|null>(null),[choice,setChoice]=useState<string|null>(null),[title,setTitle]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{let open=true;timelineProjects().then(result=>{if(open){setFound(result);if(result.state==="ready")setPicked(result.current??(result.projects.length===1?result.projects[0].id:null));}},()=>{if(open)setFound({state:"unavailable"});});return ()=>{open=false;};},[]);
 useEffect(()=>{if(picked===null)return;let open=true;const done=(items:TimelineChoice[]|null)=>{if(open)setLists({project:picked,items});};timelineChoices(picked,event.id).then(done,()=>done(null));return ()=>{open=false;};},[picked,event.id]);
 const projects=found?.state==="ready"?found.projects:[],project=projects.find(p=>p.id===picked),list=lists?.project===picked?lists.items:undefined;
 // The last used timeline comes first.
 const into=choice??list?.[0]?.id??"new",isNew=into==="new",has=!!list?.find(t=>t.id===into)?.has,ready=!!project&&!!list&&!has&&(!isNew||!!title.trim());
 async function save(){
  if(!project||!ready||busy)return;setBusy(true);setError("");
  const result=await addTimelineEvent(project.id,event.id,isNew?{title}:{id:into}).catch(()=>({error:"The event was not added. Try again."}));
  setBusy(false);if(result.error)setError(result.error);else onAdded(project);
 }
 return <ModalDialog title="Add to project" description={event.title} busy={busy} onClose={onClose} footer={<><button type="button" className={actionButtonClass("quiet")} disabled={busy} onClick={onClose}>{projects.length?"Cancel":"Close"}</button>{projects.length>0&&<IconAction type="submit" form="add-to-timeline" action="save" label="Add event" pending={busy} disabled={!ready}/>}</>}>
  {!found?<div className="grid gap-3" role="status" aria-label="Loading projects"><Skeleton className="h-11 w-full"/><Skeleton className="h-11 w-full"/></div>
  :found.state==="signed-out"?<p className="text-sm"><Link className={link} href={`/login?next=${encodeURIComponent("/research/maps-timelines?view=timeline")}`}>Sign in</Link> to add events to a project.</p>
  :found.state==="unavailable"?<StatusLine error>{unavailable}</StatusLine>
  :!projects.length?<p className="text-sm">You have no project you can edit. <Link className={link} href="/projects/new">Create a project</Link></p>
  :<form id="add-to-timeline" className="grid min-w-0 gap-3" onSubmit={e=>{e.preventDefault();void save();}}>
   <SelectMenu fullWidth label="Project" placeholder="Choose a project" disabled={busy} value={project?String(project.id):""} options={projects.map(p=>({value:String(p.id),label:p.title}))} onChange={value=>{setPicked(Number(value));setChoice(null);setError("");}}/>
   {project&&(list===undefined?<div role="status" aria-label="Loading timelines"><Skeleton className="h-11 w-full"/></div>:list===null?<StatusLine error>Timelines could not be loaded. Try again later.</StatusLine>:<>
    {list.length>0&&<SelectMenu fullWidth label="Timeline" disabled={busy} value={into} options={[...list.map(t=>({value:t.id,label:t.title})),{value:"new",label:"New timeline"}]} onChange={value=>{setChoice(value);setError("");}}/>}
    {isNew&&<label className={fieldClass}>Timeline name<input className={inputClass} dir="auto" maxLength={120} disabled={busy} value={title} onChange={e=>setTitle(e.target.value)}/></label>}
    {has&&<StatusLine>Already in this timeline.</StatusLine>}</>)}
   {error&&<StatusLine error>{error}</StatusLine>}
  </form>}
 </ModalDialog>;
}
