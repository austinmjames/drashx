// Places a reader gathers on the research map before saving them to a project (#724). Only catalog ids are kept, so
// names, coordinates and sources always come from the catalog.
import {researchNameLabel} from "./research-display";
import type {MapPlace} from "./research-maps";
import type {MapDocument,ProjectMap} from "./project-maps";

/** `id` is the id the point keeps in the saved map. */
export type DraftPlace={id:string;catalogId:string;modernId:string};
export const mapDraftKey="drashx:map-draft",mapDraftLimit=80;
const same=(a:Pick<DraftPlace,"catalogId"|"modernId">,b:Pick<DraftPlace,"catalogId"|"modernId">)=>a.catalogId===b.catalogId&&a.modernId===b.modernId;
export const inDraft=(draft:readonly DraftPlace[],catalogId:string,modernId:string)=>draft.some(p=>same(p,{catalogId,modernId}));
export function addToDraft(draft:readonly DraftPlace[],place:DraftPlace):DraftPlace[]{return draft.length>=mapDraftLimit||draft.some(p=>same(p,place))?[...draft]:[...draft,place];}
/** What this browser stored. Anything malformed or repeated is dropped. */
export function parseDraft(raw:string|null):DraftPlace[]{
 let list:unknown;try{list=JSON.parse(raw??"[]");}catch{return [];}
 if(!Array.isArray(list))return [];
 return list.reduce<DraftPlace[]>((kept,p)=>typeof p?.id==="string"&&/^[a-f0-9-]{36}$/.test(p.id)&&typeof p.catalogId==="string"&&/^place:[a-f0-9]{24}$/.test(p.catalogId)&&typeof p.modernId==="string"&&/^[a-zA-Z0-9_-]{1,64}$/.test(p.modernId)&&!kept.some(k=>k.id===p.id)?addToDraft(kept,{id:p.id,catalogId:p.catalogId,modernId:p.modernId}):kept,[]);
}
/** Draft places the catalog still has, with their labels. */
export function draftDetails(draft:readonly DraftPlace[],places:readonly MapPlace[]){
 return draft.flatMap(item=>{const place=places.find(p=>p.id===item.catalogId),point=place?.locations.find(l=>l.modernId===item.modernId);if(!place||!point)return [];
  const name=researchNameLabel(place.name),candidate=researchNameLabel(point.name);return [{...item,place,point,label:(name===candidate?name:`${name}: ${candidate}`).slice(0,120)}];});
}
export function draftDocument(items:readonly {id:string;catalogId:string;modernId:string;label:string}[]):MapDocument{
 return {points:items.map(({id,catalogId,modernId,label})=>({id,kind:"catalog",catalogId,modernId,label,note:"",icon:"pin"})),routes:[]};
}
/** A map an earlier, unanswered try already saved, so trying again never makes a second copy. */
export function alreadySaved(maps:readonly ProjectMap[],title:string,document:MapDocument){
 const ids=document.points.map(p=>p.id).join();return maps.find(m=>m.title===title&&m.document.points.map(p=>p.id).join()===ids)??null;
}
