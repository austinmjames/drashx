import {type ResearchEntity, type PlaceLocation} from "./research-entities";
import {normalizeResearchDisplayQuery} from "./research-display";
export type ArchaeologyPhase={startYear:number;endYear:number;dateCertainty:string;timeMeaning:string;periodLabel:string;sources:string[]};
export type ArchaeologyEvidence={coordinateSource:{license:string;url:string;statement:string};phases:ArchaeologyPhase[]};
export type MapRegion={id:string;label:string;bounds:number[];width:number;height:number;paths:string[];lakes:string[];rivers:string[];waterNames:string[]};
export type MapPlace={id:string;name:string;description:string|null;aliases:string[];referenceCount:number;locations:PlaceLocation[];associationCount:number;geographyId:string|null;geographySlug:string|null;supplemental:boolean; archaeology?:ArchaeologyEvidence};
export type MapCatalog={places:MapPlace[];regions:MapRegion[]};
/** Places on one page of the map list. */
export const mapPageSize=16;
export const naturalEarthSource={title:"Natural Earth 1:50m physical geography",version:"ca96624a56bd078437bca8184e78163e5039ad19",attribution:"Made with Natural Earth",license:"Public domain",rightsEvidence:"https://www.naturalearthdata.com/about/terms-of-use/",url:"https://github.com/nvkelso/natural-earth-vector/blob/ca96624a56bd078437bca8184e78163e5039ad19/geojson/ne_50m_land.geojson"};
export const jerusalemCoordinateSource="https://www.wikidata.org/w/index.php?title=Q213274&oldid=2585320642";
// OpenBible a15257a explicitly associates m66c5b8 (the Old City article).
// Its modern point is independently verified against the exact structured
// Wikidata record Q213274, revision 2585320642, CC0; not a copied Wikipedia coordinate.
export function additionalJerusalemPoint(entity:ResearchEntity):PlaceLocation|null {
 if(entity.id!=="place:e8580642996e05d0e06de50b"||entity.geography?.id!=="a15257a"||entity.geography.identificationCount!==1||entity.geography.locations.length!==0)return null;
 return {modernId:"m66c5b8",name:"Old City of Jerusalem",latitude:31.776666666666667,longitude:35.23416666666667,wikidataId:"Q213274",score:null};
}
export function mapPlaces(entities:ResearchEntity[]):MapPlace[]{return entities.filter(e=>e.kind==="place").map(e=>{const extra=additionalJerusalemPoint(e);return {id:e.id,name:e.name,description:e.description||e.region||e.sourceType,aliases:[...e.aliases,...e.forms.map(f=>f.text)],referenceCount:e.references.length,locations:extra?[extra]:e.geography?.locations||[],associationCount:e.geography?.identificationCount||0,geographyId:e.geography?.id||null,geographySlug:e.geography?.slug||null,supplemental:Boolean(extra)};}).sort((a,b)=>b.referenceCount-a.referenceCount||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));}
export function mapPosition(region:MapRegion,point:Pick<PlaceLocation,"longitude"|"latitude">):[number,number]|null{
 const [west,south,east,north]=region.bounds;
 if(!Number.isFinite(point.latitude)||!Number.isFinite(point.longitude)||point.longitude<west||point.longitude>east||point.latitude<south||point.latitude>north)return null;
 return [(point.longitude-west)/(east-west)*region.width,(north-point.latitude)/(north-south)*region.height];
}
export function filterMapPlaces(places:MapPlace[],region:MapRegion,raw:string){
 const query=normalizeResearchDisplayQuery(raw);if(raw.trim()&&!query)return [];
 if(!query)return places.filter(p=>p.locations.some(l=>mapPosition(region,l)));
 const matches=places.flatMap(p=>{const name=normalizeResearchDisplayQuery(p.name),aliases=p.aliases.map(normalizeResearchDisplayQuery);const score=name===query?0:aliases.includes(query)?1:name.startsWith(query)?2:aliases.some(a=>a.startsWith(query))?3:name.includes(query)||aliases.some(a=>a.includes(query))?4:-1;return score<0?[]:[{p,score}];});
 return matches.sort((a,b)=>a.score-b.score).map(m=>m.p);
}
export function dateLabel(start:number,end:number,approximate=false){const year=(n:number)=>`${Math.abs(n)} ${n<0?"BCE":"CE"}`;return `${approximate?"c. ":""}${start===end?year(start):`${year(start)}–${year(end)}`}`;}
