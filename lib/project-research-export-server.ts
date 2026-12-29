import "server-only";
import {ExportProblem} from "./export-problem";
import {researchReferenceLabel} from "./research-display";
import type {currentUser} from "./supabase/server";
import {researchCatalog} from "./research-entity-catalog";
import land from "@/data/research/map-land.json";
import geography from "@/data/research/map-world.json";
import {type MapRegion} from "./research-maps";
import {mapEvidence,pointEvidence,type ProjectMap} from "./project-maps";
import {decodeTimelineData,printedTimelineDates,sortedTimeline,type ProjectTimeline,type TimelineEvent} from "./project-timelines";
import {isBeforeCreation,researchEvent} from "./research-events-server";
import {printMapSources,printProjectMap,printProjectTimeline,printTimelineSources,type PrintMapPoint,type ResearchPrintLayout} from "./project-research-print";
type DB=NonNullable<Awaited<ReturnType<typeof currentUser>>["supabase"]>;
export type ResearchExportChoice={key:string;title:string;kind:"map"|"timeline";revision:number};
export type ResearchPrintAppendix={title:string;blocks:string[];sources:string[];key:string;revision:number;empty?:boolean};
export const artifactKey=/^(map|timeline):[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
function isMap(v:unknown):v is ProjectMap{
 if(!record(v)||typeof v.id!=="string"||!artifactKey.test("map:"+v.id)||typeof v.title!=="string"||!v.title.trim()||v.title.length>240||!Number.isSafeInteger(v.revision)||!record(v.document))return false;
 return Array.isArray(v.document.points)&&v.document.points.length<=100&&Array.isArray(v.document.routes)&&v.document.routes.length<=40;
}
async function load(db:DB,p_project:number):Promise<{maps:ProjectMap[];timelines:ProjectTimeline[];failed:boolean}>{
 const [m,t]=await Promise.all([
  process.env.DRASHX_PROJECT_MAPS_ENABLED==="1"?db.rpc("list_project_maps",{p_project}):Promise.resolve({data:null,error:null}),
  process.env.DRASHX_PROJECT_TIMELINES_ENABLED==="1"?db.rpc("my_project_timelines",{p_project}):Promise.resolve({data:null,error:null})
 ]);
  const decoded=t.error?null:decodeTimelineData(t.data);
 return {failed:Boolean(m.error||t.error||t.data&&!decoded),maps:!m.error&&Array.isArray(m.data)?m.data.filter(isMap):[],timelines:decoded?.items??[]};
}
export async function loadResearchExportPicker(db:DB,project:number):Promise<ResearchExportChoice[]>{
 const {maps,timelines}=await load(db,project);
 return [...maps.map(x=>({key:"map:"+x.id,title:x.title,kind:"map" as const,revision:x.revision})),...timelines.map(x=>({key:"timeline:"+x.id,title:x.title,kind:"timeline" as const,revision:x.revision}))];
}
export async function loadResearchPrintAppendices(db:DB,project:number,keys:string[],layout:ResearchPrintLayout):Promise<ResearchPrintAppendix[]>{
 if(!keys.length)return [];
 const {maps,timelines,failed}=await load(db,project);
 const unavailable=keys.filter(key=>!maps.some(x=>"map:"+x.id===key)&&!timelines.some(x=>"timeline:"+x.id===key));
 // A read that failed is not a deleted map.
 if(unavailable.length&&failed)throw new ExportProblem("Your maps and timelines could not be loaded. Try again.",{status:503});
 if(unavailable.length)throw new ExportProblem(unavailable.length===1?"A selected map or timeline is no longer available. Remove it, then build again.":unavailable.length+" selected maps or timelines are no longer available. Remove them, then build again.",{unavailable});
 const unverified=(title:string,label:string,path:string)=>new ExportProblem("This entry has no verified source, so it cannot be printed. Remove or replace it in:",{places:[{label:title+" ("+label+")",href:path}]});
 const evidence=mapEvidence(researchCatalog().entities);
 return keys.map(key=>{
  if(key.startsWith("map:")){
   const map=maps.find(x=>"map:"+x.id===key)!;
   const points:PrintMapPoint[]=map.document.points.map(p=>{
    if(p.kind==="custom")return {id:p.id,label:p.label,latitude:p.latitude,longitude:p.longitude,certainty:p.certainty,source:p.source,note:p.note};
    const verified=pointEvidence(p,evidence);if(!verified)throw unverified(map.title,p.label,"maps");
    return {id:p.id,label:p.label,latitude:verified.latitude,longitude:verified.longitude,certainty:verified.association??"Catalog candidate; association uncertain",source:[verified.source,...verified.refs.map(researchReferenceLabel)].join(" · "),note:p.note};
   });
   const print={id:map.id,title:map.title,points,routes:map.document.routes,display:map.document.display==="labels"?"labels" as const:undefined};
   return {key,title:map.title,revision:map.revision,blocks:printProjectMap(print,land.regions as MapRegion[],geography.world as MapRegion,layout),sources:printMapSources(print),...(points.length||print.routes.length?{}:{empty:true})};
  }
  const t=timelines.find(x=>"timeline:"+x.id===key)!;
  const ordered=sortedTimeline(t.events),early=(e:TimelineEvent)=>isBeforeCreation(e.catalogId)&&e.startYear===null;
  const events=[...ordered.filter(early),...ordered.filter(e=>!early(e))].map(e=>{
   const source=researchEvent(e.catalogId);
   if(e.catalogId&&!source)throw unverified(t.title,e.title,"timelines");
   return {title:e.title,...(early(e)?{modern:"Before creation",hebrew:""}:printedTimelineDates(e)),description:source?.description,group:e.group,opinion:e.opinion,source:source?[source.citation,source.url,...source.refs.map(researchReferenceLabel)].filter(Boolean).join(" · "):"",note:e.note};
  });
  return {key,title:t.title,revision:t.revision,blocks:printProjectTimeline({id:t.id,title:t.title,events},layout.detail),sources:printTimelineSources({id:t.id,title:t.title,events}),...(events.length?{}:{empty:true})};
 });
}
export async function researchAppendicesUnchanged(db:DB,project:number,rows:ResearchPrintAppendix[]):Promise<boolean>{
 if(!rows.length)return true;
 const latest=await loadResearchExportPicker(db,project);
 return rows.every(row=>latest.some(x=>x.key===row.key&&x.revision===row.revision));
}
