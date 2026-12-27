import "server-only";
import {createHash} from "node:crypto";
import {researchCatalog} from "./research-entity-catalog";
import {mapEvidence} from "./project-maps";
import {researchEvent} from "./research-events-server";
import {timelineCatalog,validTimelineEvent,type TimelineEvent} from "./project-timelines";
import mapLand from "@/data/research/map-land.json";
export type Kind="map"|"timeline";
export const researchIdPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const researchKind=(v:unknown):v is Kind=>v==="map"||v==="timeline";
const evidence=()=>mapEvidence(researchCatalog().entities);
function safeCatalogUrl(raw:string|null){if(!raw)return null;try{const url=new URL(raw);return url.protocol==="https:"&&!url.username&&!url.password?url.href:null;}catch{return null;}}
let evidenceVersion:string|undefined;
export function catalogVersion(){
 return evidenceVersion??=createHash("sha256").update(JSON.stringify([evidence(),timelineCatalog,mapLand])).digest("hex");
}
type Point={label:string;icon:string;latitude:number;longitude:number;attribution:string};
type Route={label:string;style:"solid"|"dash"|"dot";waypoints:number[]};
type Event={value:TimelineEvent;attribution:string;sourceUrl:string|null};
type MapSnapshot={kind:"map";title:string;sourceRevision:number;points:Point[];routes:Route[]};
type TimelineSnapshot={kind:"timeline";title:string;sourceRevision:number;events:Event[]};
export type ResearchSnapshot=MapSnapshot|TimelineSnapshot;
const obj=(v:unknown):v is Record<string,unknown>=>typeof v==="object"&&v!==null&&!Array.isArray(v);
const text=(v:unknown,n:number)=>typeof v==="string"&&v.trim().length>0&&Array.from(v).length<=n;
const bound=(v:unknown,n:number):v is number=>typeof v==="number"&&Number.isFinite(v)&&Math.abs(v)<=n;
const keys=(v:Record<string,unknown>,allowed:string[])=>Object.keys(v).length===allowed.length&&allowed.every(k=>Object.hasOwn(v,k));
export function decodeResearchSnapshot(kind:Kind,raw:unknown):ResearchSnapshot|null{
 if(!obj(raw)||typeof raw.title!=="string"||!text(raw.title,120)||typeof raw.sourceRevision!=="number"||!Number.isSafeInteger(raw.sourceRevision)||raw.sourceRevision<1||raw.catalogVersion!==catalogVersion())return null;
 const base={title:raw.title,sourceRevision:raw.sourceRevision};
 if(kind==="timeline"){
  if(!keys(raw,["title","sourceRevision","catalogVersion","events"])||!Array.isArray(raw.events)||raw.events.length>100)return null;
  const events:Event[]=[];
  for(const x of raw.events){
   if(!obj(x)||!keys(x,["title","group","opinion","startYear","endYear","hebrewYear","approximate","catalogId"]))return null;
   const value={...x,id:"00000000-0000-0000-0000-000000000000",note:""};
   if(!validTimelineEvent(value))return null;
   const catalog=researchEvent(value.catalogId);
   if(value.catalogId&&!catalog)return null;
   events.push({value,attribution:catalog?catalog.title+" · "+catalog.citation+" · "+catalog.sourceVersion+" · "+catalog.license+" · Catalog reference; dates may be adapted by project.":"Project-entered event",sourceUrl:safeCatalogUrl(catalog?.url??null)});
  }
  return {...base,kind,events};
 }
 if(!keys(raw,["title","sourceRevision","catalogVersion","points","routes"])||!Array.isArray(raw.points)||raw.points.length>80||!Array.isArray(raw.routes)||raw.routes.length>10)return null;
 const points:Point[]=[],routes:Route[]=[],catalog=evidence();
 for(const p of raw.points){
  if(!obj(p)||typeof p.label!=="string"||!text(p.label,120)||typeof p.icon!=="string"||!["pin","event","city","mountain"].includes(p.icon))return null;
  const basePoint={label:p.label,icon:p.icon};
  if(p.kind==="catalog"){
   if(!keys(p,["label","icon","kind","catalogId","modernId"]))return null;
   const entry=catalog.find(e=>e.catalogId===p.catalogId&&e.modernId===p.modernId);
   if(!entry)return null;
   points.push({...basePoint,latitude:entry.latitude,longitude:entry.longitude,attribution:entry.candidate+" · Possible identification; OpenBible geography (CC BY 4.0) / Wikidata coordinates (CC0)"});
  }else if(p.kind==="custom"){
   if(!keys(p,["label","icon","kind","latitude","longitude","certainty"])||!bound(p.latitude,90)||!bound(p.longitude,180)||!(p.certainty==="approximate"||p.certainty==="user-entered"))return null;
   points.push({...basePoint,latitude:p.latitude,longitude:p.longitude,attribution:p.certainty==="approximate"?"Project-entered approximate location":"Project-entered location (not independently verified)"});
  }else return null;
 }
 for(const r of raw.routes){
  if(!obj(r)||!keys(r,["label","style","waypoints"])||typeof r.label!=="string"||!text(r.label,120)||!(r.style==="solid"||r.style==="dash"||r.style==="dot")||!Array.isArray(r.waypoints)||r.waypoints.length<2||r.waypoints.length>40||r.waypoints.some(w=>!Number.isInteger(w)||w<0||w>=points.length))return null;
  routes.push({label:r.label,style:r.style,waypoints:r.waypoints});
 }
 return {...base,kind,points,routes};
}
export function decodePublishedResearch(raw:unknown){
 if(!obj(raw)||typeof raw.publicId!=="string"||!researchIdPattern.test(raw.publicId)||typeof raw.projectPublicId!=="string"||!researchIdPattern.test(raw.projectPublicId)||!researchKind(raw.kind))return null;
 const snapshot=decodeResearchSnapshot(raw.kind,raw.snapshot);
 return snapshot?{publicId:raw.publicId,projectPublicId:raw.projectPublicId,snapshot}:null;
}
