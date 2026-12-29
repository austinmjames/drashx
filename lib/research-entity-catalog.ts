import "server-only";
import {normalizeResearchDisplayQuery} from "@/lib/research-display";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {gunzipSync} from "node:zlib";
import {entityIdPattern,type ResearchCatalog,type ResearchEntity,type ResearchEntitySummary,type EntityKind} from "@/lib/research-entities";
import {encyclopediaEntry,indexEncyclopedia,searchEncyclopedia,type EncyclopediaSummary} from "@/lib/encyclopedia";
import {additionalJerusalemPoint} from "@/lib/research-maps";
const file=join(process.cwd(),"data","research","entities.json.gz");
const pageSize=24;
type Entry={entity:ResearchEntity;name:string;aliases:string[];description:string};
let cached:{data:ResearchCatalog;byId:Map<string,ResearchEntity>;entries:Entry[]}|null=null;
function loaded(){
 if(cached)return cached;
 const bytes=readFileSync(file);
 if(bytes.length>2*1024*1024)throw Error("Invalid research catalog");
 const data=JSON.parse(gunzipSync(bytes,{maxOutputLength:16*1024*1024}).toString("utf8")) as ResearchCatalog;
 if(data.schemaVersion!==1||!Array.isArray(data.entities)||data.entities.length>10000||
   !data.sources?.step||!data.sources?.geography||!data.sources?.coordinates)throw Error("Invalid research catalog");
 const byId=new Map<string,ResearchEntity>();
 const entries=data.entities.map(entity=>{
  if(!entityIdPattern.test(entity.id)||byId.has(entity.id)||!["person","place"].includes(entity.kind)||
    typeof entity.name!=="string"||!Array.isArray(entity.aliases)||!Array.isArray(entity.forms)||!Array.isArray(entity.references))throw Error("Invalid research entity");
  byId.set(entity.id,entity);
  return {entity,name:normalizeResearchDisplayQuery(entity.name),aliases:[...entity.aliases,...entity.forms.map(form=>form.text)].map(normalizeResearchDisplayQuery),description:normalizeResearchDisplayQuery([entity.description,entity.region,entity.sourceType].filter(Boolean).join(" "))};
 });
 cached={data,byId,entries};return cached;
}
export function researchCatalog(){return loaded().data;}
export function readResearchEntity(id:unknown){return typeof id==="string"&&entityIdPattern.test(id)?loaded().byId.get(id)??null:null;}
export type ResearchSearchKind="all"|EntityKind;
function summarize(entity:ResearchEntity):ResearchEntitySummary{
 return {id:entity.id,kind:entity.kind,name:entity.name,aliases:entity.aliases.slice(0,6),forms:entity.forms.slice(0,4),
  description:entity.description,region:entity.region,sourceType:entity.sourceType,referenceCount:entity.references.length,hasLocations:Boolean(entity.geography?.locations.length||additionalJerusalemPoint(entity)),firstReference:entity.references[0]?.[0]??null};
}
function rank(entry:Entry,query:string){
 if(entry.name===query)return 0;
 if(entry.aliases.includes(query))return 1;
 if(entry.name.startsWith(query))return 2;
 if(entry.aliases.some(value=>value.startsWith(query)))return 3;
 if(entry.name.includes(query))return 4;
 if(entry.aliases.some(value=>value.includes(query)))return 5;
 if(entry.description.includes(query))return 6;
 return -1;
}
export function researchEntitySearch(raw:unknown,kind:unknown,page:unknown){
 if(typeof raw!=="string"||raw.length>100||typeof kind!=="string"||!["all","person","place"].includes(kind)||!Number.isSafeInteger(page)||Number(page)<1||Number(page)>1000)return null;
 const query=normalizeResearchDisplayQuery(raw);
 if(raw.trim()&&!query)return {total:0,items:[],page:Number(page),pageSize};
 const matches=loaded().entries.filter(entry=>kind==="all"||entry.entity.kind===kind).flatMap(entry=>{
  const score=query?rank(entry,query):0;return score<0?[]:[{entity:entry.entity,score}];
 });
 // Stable canonical catalog order for equal relevance; no personalized rank.
 matches.sort((a,b)=>a.score-b.score);
 if(Number(page)>Math.max(1,Math.ceil(matches.length/pageSize)))return null;
 const offset=(Number(page)-1)*pageSize;
 return {total:matches.length,items:matches.slice(offset,offset+pageSize).map(row=>summarize(row.entity)),page:Number(page),pageSize};
}

/** Server-only search projection retains all source aliases for matching, not API display. */
export function researchResourceEntities(raw:string):EncyclopediaSummary[]{
 const result=researchEncyclopediaSearch(raw,"all","all",1);
 return (result?.items??[]).map(item=>{
  const entity=readResearchEntity(item.id);
  return entity?{...item,aliases:[...entity.aliases,...(encyclopediaEntry(item.id)?.aliases??[])],forms:entity.forms}:item;
 });
}

let encyclopediaIndex:ReturnType<typeof indexEncyclopedia>|null=null;
export function researchEncyclopediaSearch(raw:unknown,kind:unknown,perspective:unknown,page:unknown){
 return searchEncyclopedia(encyclopediaIndex??=indexEncyclopedia(researchCatalog().entities,summarize),raw,kind,perspective,page);
}
