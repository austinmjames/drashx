import {encyclopediaEntries,perspectives,type EncyclopediaEntry,type Perspective} from "./encyclopedia-data";
import {entityHref,type ResearchEntitySummary,type ResearchEntity} from "./research-entities";
import {normalizeResearchDisplayQuery} from "./research-display";

export const encyclopediaKinds=[
 {value:"all",label:"All types"},{value:"person",label:"People"},{value:"place",label:"Places"},{value:"object",label:"Objects"},{value:"event",label:"Events"},
 {value:"ruler",label:"Rulers"},{value:"prophet",label:"Prophets"},{value:"priest",label:"Priests"},{value:"city",label:"Cities"},{value:"mountain",label:"Mountains"}
] as const;
export const encyclopediaPerspectives=[{value:"all",label:"All perspectives"},...Object.entries(perspectives).map(([value,label])=>({value:value as Perspective,label}))] as const;
export type EncyclopediaKind=typeof encyclopediaKinds[number]["value"];
export type EncyclopediaPerspective="all"|Perspective;
export type EncyclopediaSummary=Omit<ResearchEntitySummary,"kind">&{kind:"person"|"place"|"object"|"event";category:string;era:string|null;reviewed:boolean};
const byId=new Map(encyclopediaEntries.map(entry=>[entry.id,entry]));
export const encyclopediaEntry=(id:string|null)=>id?byId.get(id)??null:null;
const standalone=/^article:[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function encyclopediaHref(id:string){return standalone.test(id)?"/research/people-places/entry-"+id.slice(8):entityHref(id);}
export function encyclopediaIdFromSlug(slug:string){return /^entry-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)?("article:"+slug.slice(6)):null;}
export function encyclopediaCategory(category:string){return encyclopediaKinds.find(item=>item.value===category)?.label??category;}
export function encyclopediaRollup(entry:EncyclopediaEntry):EncyclopediaSummary["kind"]{
 return ["ruler","prophet","priest","person"].includes(entry.category)?"person":entry.category==="city"||entry.category==="mountain"?"place":entry.category as "object"|"event";
}
const normalize=normalizeResearchDisplayQuery;
type Indexed={item:EncyclopediaSummary;name:string;aliases:string[];other:string;perspectives:readonly Perspective[]};
function searchDoc(entity:ResearchEntity,base:ResearchEntitySummary):Indexed {
 const enrichment=encyclopediaEntry(entity.id);
 const item:EncyclopediaSummary={...base,category:enrichment?.category??entity.kind,era:enrichment?.era??null,reviewed:!!enrichment};
 return {item,name:normalize(entity.name),aliases:[...entity.aliases,...entity.forms.map(f=>f.text),...(enrichment?.aliases??[])].map(normalize),
   other:normalize([entity.description,entity.region,entity.sourceType,item.category,encyclopediaCategory(item.category),item.era,...entity.references.flat(),...(enrichment?.claims.flatMap(c=>[c.text,...c.sources.flatMap(s=>[s.label,s.osis])])??[]),...(enrichment?.related?.map(r=>r.label)??[])].filter(Boolean).join(" ")),
   perspectives:enrichment?.claims.map(c=>c.perspective)??[]};
}
export function indexEncyclopedia(entities:readonly ResearchEntity[],summarize:(entity:ResearchEntity)=>ResearchEntitySummary){
 const indexed=entities.map(entity=>searchDoc(entity,summarize(entity)));
 for(const entry of encyclopediaEntries.filter(item=>standalone.test(item.id))){
  const refs=new Set(entry.claims.flatMap(claim=>claim.sources.flatMap(source=>source.osis?[source.osis]:[])));
  indexed.push({item:{id:entry.id,kind:encyclopediaRollup(entry),name:entry.name,aliases:[...entry.aliases],forms:[],description:entry.claims[0].text,region:null,sourceType:null,referenceCount:refs.size,hasLocations:false,firstReference:null,category:entry.category,era:entry.era,reviewed:true},name:normalize(entry.name),aliases:entry.aliases.map(normalize),other:normalize([entry.category,encyclopediaCategory(entry.category),entry.era,...entry.claims.flatMap(c=>[c.text,...c.sources.flatMap(s=>[s.label,s.osis])]),...(entry.related?.map(r=>r.label)??[])].filter(Boolean).join(" ")),perspectives:entry.claims.map(c=>c.perspective)});
 }
 return indexed;
}
export function searchEncyclopedia(index:readonly Indexed[],raw:unknown,kind:unknown,perspective:unknown,page:unknown){
 if(typeof raw!=="string"||raw.length>100||typeof kind!=="string"||!encyclopediaKinds.some(k=>k.value===kind)||typeof perspective!=="string"||!encyclopediaPerspectives.some(p=>p.value===perspective)||typeof page!=="number"||!Number.isSafeInteger(page)||page<1||page>1000)return null;
 const query=normalize(raw),size=24;
 if(raw.trim()&&!query)return {total:0,items:[],page,pageSize:size};
 const matches=index.flatMap(row=>{
  if(kind!=="all"&&kind!==row.item.kind&&kind!==row.item.category)return [];
  if(perspective!=="all"&&!row.perspectives.includes(perspective as Perspective))return [];
  const rank=!query||row.name===query?0:row.aliases.includes(query)?1:row.name.startsWith(query)?2:row.aliases.some(a=>a.startsWith(query))?3:row.name.includes(query)?4:row.aliases.some(a=>a.includes(query))?5:row.other.includes(query)?6:-1;
  return rank<0?[]:[{row,rank}];
 }).sort((a,b)=>a.rank-b.rank);
 if(page>Math.max(1,Math.ceil(matches.length/size)))return null;
 return {total:matches.length,items:matches.slice((page-1)*size,page*size).map(({row})=>row.item),page,pageSize:size};
}
