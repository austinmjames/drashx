import type {ResearchEntitySummary} from "./research-entities";
import {encyclopediaHref,type EncyclopediaSummary} from "./encyclopedia";
import {normalizeResearchDisplayQuery,researchNameLabel} from "./research-display";
import {historicalEvents} from "./research-timelines";
import {normalizeStrongId,strongConcordanceHref} from "./strongs-lookup";
import type {SearchHit} from "./site-search";

const tools=[
 {title:"Research resources",aliases:["resources","research tools","resource directory"],href:"/research/resources",detail:"Browse the available public reference tools"},
 {title:"Related passages",aliases:["cross references","cross-references","parallels","gospel parallels","quotations","synopsis"],href:"/research/passages",detail:"Cross-references, quotations and Gospel parallels"},
 {title:"Topics",aliases:["topic","topics","subjects","topical index"],href:"/research/topics",detail:"Verses by subject"},
 {title:"Encyclopedia",aliases:["biblical people and places","people and places","biblical places","biblical people","places","people"],href:"/research/people-places",detail:"People, places, objects and events"},
 {title:"Biblical maps",aliases:["maps","map","biblical map","geography","biblical geography"],href:"/research/maps",detail:"Possible locations and geographic evidence"},
 {title:"Biblical timelines",aliases:["timeline","timelines","historical timeline","historical dates","biblical timeline"],href:"/research/timeline",detail:"Historical dates and Scripture sequence"},
 {title:"Strong’s concordance",aliases:["strongs","strong's","concordance","lexicon","dictionary","strong's concordance"],href:"/search/concordance",detail:"Hebrew and Greek occurrence lookup"},
 {title:"Offline library",aliases:["offline","offline reading","downloads"],href:"/offline/index.html",detail:"Download public Scripture for offline study"},
] as const;
const score=(raw:string,terms:readonly string[])=>{
 const norm=terms.map(normalizeResearchDisplayQuery);
 return norm.includes(raw)?0:norm.some(t=>t.startsWith(raw))?1:norm.some(t=>t.includes(raw))?2:-1;
};
export function resourceSearch(raw:string,entities:readonly (ResearchEntitySummary|EncyclopediaSummary)[],exactOnly=false):SearchHit[]{
 const term=normalizeResearchDisplayQuery(raw);
 if(term.length<2||raw.length>100)return [];
 const result:Array<{rank:number;hit:SearchHit}>=[];
 const push=(rank:number,title:string,href:string,detail:string)=>{
  if(rank<0||(exactOnly&&rank!==0))return;
  result.push({rank,hit:{kind:"resource",title,href,detail,exactResource:rank===0}});
 };
 const strong=normalizeStrongId(raw);
 if(strong)push(0,"Strong’s "+strong,strongConcordanceHref(strong)!,strong.startsWith("H")?"Hebrew concordance":"Greek concordance");
 for(const tool of tools)push(score(term,[tool.title,...tool.aliases]),tool.title,tool.href,tool.detail);
 const mapQuery=term.startsWith("map ")||term.startsWith("maps ")?term.replace(/^maps? /,""):null;
 for(const event of historicalEvents)push(score(term,[event.title,event.period]),event.title,"/research/timeline#"+event.id.replace(":","-"),"Historical timeline · "+event.period);
 for(const entity of entities){
  const rank=score(mapQuery??term,[entity.name,...entity.aliases,...entity.forms.map(f=>f.text)]);
  if(mapQuery&&(!entity.hasLocations||entity.kind!=="place"))continue;
  const href=mapQuery?"/research/maps?place="+entity.id.replace(":","-"):encyclopediaHref(entity.id);
  push(rank,researchNameLabel(entity.name),href,[mapQuery?"Map":entity.kind==="place"?"Biblical place":entity.kind==="person"?"Biblical person":entity.kind==="object"?"Encyclopedia object":"Encyclopedia event",entity.description??entity.region??entity.sourceType].filter(Boolean).join(" · "));
 }
 return result.sort((a,b)=>a.rank-b.rank).map(row=>row.hit).slice(0,4);
}
export function resourceEntityQuery(raw:string){return raw.trim().replace(/^maps?\s+/i,"");}
