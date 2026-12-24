import {normalizeEntityQuery,type ResearchEntity} from "./research-entities";
import {normalizeResearchDisplayQuery} from "./research-display";
import {additionalJerusalemPoint,type MapRegion,mapPosition} from "./research-maps";
import {parseReference} from "./references";
import {historicalEvents,narrativeSections} from "./research-timelines";
export type Icon="pin"|"city"|"event"|"mountain";
type Base={id:string;label:string;note:string;icon:Icon};
export type CatalogPoint=Base&{kind:"catalog";catalogId:string;modernId:string};
export type CustomPoint=Base&{kind:"custom";latitude:number;longitude:number;certainty:"approximate"|"user-entered";source:string};
export type Point=CatalogPoint|CustomPoint;
export type Route={id:string;label:string;waypoints:string[];style:"solid"|"dash"|"dot";note:string};
/** Without `display`, markers are numbered and named in a legend. */
export type MapDocument={points:Point[];routes:Route[];display?:"labels"};
export type ProjectMap={id:string;title:string;revision:number;document:MapDocument};
export type Evidence={catalogId:string;modernId:string;name:string;candidate:string;latitude:number;longitude:number;source:string;association:string|null;refs:string[];search:string};
export const emptyMap=():MapDocument=>({points:[],routes:[]});
export function mapEvidence(entities:ResearchEntity[]):Evidence[]{
 return entities.filter(e=>e.kind==="place").flatMap(e=>{
  const extra=additionalJerusalemPoint(e),locations=extra?[extra]:e.geography?.locations??[];
  return locations.map(p=>({catalogId:e.id,modernId:p.modernId,name:e.name,candidate:p.name,latitude:p.latitude,longitude:p.longitude,source:extra?"https://www.wikidata.org/w/index.php?title=Q213274&oldid=2585320642":"https://www.wikidata.org/wiki/"+p.wikidataId,association:e.geography?"https://www.openbible.info/geo/ancient/"+e.geography.id+"/"+e.geography.slug:null,refs:e.references.map(r=>r[1]),search:normalizeEntityQuery([e.name,...e.aliases,...e.forms.map(f=>f.text),p.name,...e.references.map(r=>r.join(" "))].join(" "))}));
 });
}
export function pointEvidence(point:Point,evidence:Evidence[]){return point.kind==="catalog"?evidence.find(e=>e.catalogId===point.catalogId&&e.modernId===point.modernId):null;}
export function pointPosition(point:Point,evidence:Evidence[],region:MapRegion){const location=point.kind==="custom"?point:pointEvidence(point,evidence);return location?mapPosition(region,location):null;}
export function searchMapEvidence(evidence:Evidence[],q:string){
 const query=normalizeResearchDisplayQuery(q);if(!query)return [];
 const parsed=parseReference(q);
 const eventRefs:string[]=[...historicalEvents,...narrativeSections].filter(e=>normalizeEntityQuery(e.title).includes(query)).flatMap(e=>[...e.refs]);
 const eventPlaces=historicalEvents.filter(e=>normalizeEntityQuery(e.title).includes(query)).map(e=>String(e.place));
 // A passage-linked search, not a new location assertion: no result if the
 // verified catalog has no eligible associated coordinate.
 if(["wedding miracle","wedding at cana","water into wine"].includes(query))eventRefs.push("John.2.1","John.2.2","John.2.11");
 return evidence.filter(e=>normalizeResearchDisplayQuery(e.search).includes(query)||eventPlaces.includes(e.catalogId)||e.refs.some(ref=>{
  if(eventRefs.includes(ref))return true;
  if(!parsed||parsed.chapter===null)return false;
  const [book,chapter,verse]=ref.split(".");
  return book===parsed.osis&&Number(chapter)===parsed.chapter&&(parsed.verseStart===null||Number(verse)>=parsed.verseStart&&Number(verse)<=(parsed.verseEnd??parsed.verseStart));
 })).slice(0,60);
}
export function removePoint(doc:MapDocument,id:string):MapDocument{return {...doc,points:doc.points.filter(p=>p.id!==id),routes:doc.routes.map(r=>({...r,waypoints:r.waypoints.filter(p=>p!==id)})).filter(r=>r.waypoints.length>=2)};}
/** Numbered is the stored default, so choosing it removes the key and older maps stay unchanged. */
export function withMapDisplay({points,routes}:MapDocument,labels:boolean):MapDocument{return labels?{points,routes,display:"labels"}:{points,routes};}
/** The first free "Pin 3" style name, so a dropped pin can be saved before it is named. */
export function newPinLabel(points:readonly Point[]){const used=new Set(points.map(p=>p.label));let n=points.length+1;while(used.has(`Pin ${n}`))n++;return `Pin ${n}`;}
export function routeSegments(route:Route,positions:Map<string,[number,number]>){const segments:[number,number][][]=[];let current:[number,number][]=[];for(const id of route.waypoints){const xy=positions.get(id);if(xy)current.push(xy);else{if(current.length>1)segments.push(current);current=[];}}if(current.length>1)segments.push(current);return segments;}
