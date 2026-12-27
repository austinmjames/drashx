"use server";
import {loadEditableProjects,type EditableProject} from "@/lib/editable-projects-server";
import {currentProjectResume} from "@/lib/project-resume";
import {decodeTimeline,decodeTimelineData} from "@/lib/project-timelines";
import {copyResearchEvent} from "@/lib/research-events-server";
import {currentUser} from "@/lib/supabase/server";

const enabled=()=>process.env.DRASHX_PROJECT_TIMELINES_ENABLED==="1";
const goodProject=(id:unknown)=>typeof id==="number"&&Number.isSafeInteger(id)&&id>0;
export type TimelineProjects={state:"ready";projects:EditableProject[];/** Where the person is working now. */current:number|null}|{state:"signed-out"|"unavailable"};
export async function timelineProjects():Promise<TimelineProjects>{
 if(!enabled())return {state:"unavailable"};
 const {supabase,user}=await currentUser();
 if(!supabase||!user)return {state:"signed-out"};
 const [projects,available,resume]=await Promise.all([loadEditableProjects(supabase,user.id),supabase.rpc("project_timelines_available"),currentProjectResume()]);
 return !projects||available.data!==true?{state:"unavailable"}:{state:"ready",projects,current:projects.find(p=>p.slug===resume?.project.slug)?.id??null};
}
export type TimelineChoice={id:string;title:string;has:boolean};
/** A project's timelines, and which already hold the event. Null when they could not be read. */
export async function timelineChoices(project:number,event:string):Promise<TimelineChoice[]|null>{
 if(!enabled()||!goodProject(project)||typeof event!=="string")return null;
 const {supabase,user}=await currentUser();if(!supabase||!user)return null;
 const {data,error}=await supabase.rpc("my_project_timelines",{p_project:project}),found=error?null:decodeTimelineData(data);
 return found?.editable?found.items.map(t=>({id:t.id,title:t.title,has:t.events.some(e=>e.catalogId===event)})):null;
}
/** Adds a copy of a research event to a timeline, or to a new one. Doing it again changes nothing. */
export async function addTimelineEvent(project:number,event:string,target:{id:string}|{title:string}):Promise<{error:string|null}>{
 const failed={error:"The event was not added. Try again."};
 const title=target&&"title" in target&&typeof target.title==="string"?target.title.trim():null,id=target&&"id" in target&&typeof target.id==="string"?target.id:null;
 if(!enabled()||!goodProject(project)||typeof event!=="string"||(id===null&&(!title||title.length>120)))return failed;
 const copy=copyResearchEvent(crypto.randomUUID(),event);if(!copy)return failed;
 const {supabase,user}=await currentUser();if(!supabase||!user)return {error:"Sign in to add the event."};
 // Someone else may save the same timeline in between: read it again, once.
 for(let attempt=0;attempt<2;attempt++){
  const read=await supabase.rpc("my_project_timelines",{p_project:project}),found=read.error?null:decodeTimelineData(read.data);
  if(!found?.editable)return failed;
  const into=found.items.find(t=>id!==null?t.id===id:t.title===title);
  if(into?.events.some(e=>e.catalogId===event))return {error:null};
  if(id!==null&&!into)return {error:"That timeline was removed. Choose another."};
  if(id===null&&into)return {error:"A timeline with this name exists. Choose it from the list."};
  if(!into&&found.items.length>=20)return {error:"This project already has 20 timelines. Choose one of them."};
  if(into&&into.events.length>=100)return {error:"This timeline is full. Choose another."};
  const {data,error}=await supabase.rpc("set_project_timeline",{p_project:project,p_id:into?.id??null,p_revision:into?.revision??0,p_mode:"save",p_title:into?.title??title,p_events:[...into?.events??[],copy]});
  if(!error)return decodeTimeline(data)?{error:null}:failed;
  if(error.code!=="40001")return failed;
 }
 return failed;
}
