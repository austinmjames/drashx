// Regions and event types for the timeline's filters (AUS-279). An event may have several of each.
// The assignments are in data/research/timeline-facets.json; they group events and state nothing about them.
import type {TimelineTag} from "./event-inventory";

export const timelineRegionGroups=[
 {id:"levant",label:"Levant and Near East",regions:[{id:"judea",label:"Judea"},{id:"galilee",label:"Galilee and Samaria"},{id:"syria",label:"Phoenicia and Syria"},{id:"arabia",label:"Arabia"},{id:"transjordan",label:"Transjordan"},{id:"sinai",label:"Sinai and Negev"}]},
 {id:"mesopotamia",label:"Mesopotamia and Persia",regions:[{id:"babylonia",label:"Babylonia"},{id:"persia",label:"Persia"},{id:"elam",label:"Elam and Susa"}]},
 {id:"africa",label:"Egypt and Africa",regions:[{id:"egypt",label:"Egypt"},{id:"alexandria",label:"Alexandria"},{id:"north-africa",label:"Carthage and North Africa"},{id:"ethiopia",label:"Nubia and Ethiopia"},{id:"west-africa",label:"West Africa"}]},
 {id:"europe",label:"Mediterranean and Europe",regions:[{id:"italy",label:"Rome and Italy"},{id:"greece",label:"Greece and Aegean"},{id:"asia-minor",label:"Asia Minor and Constantinople"},{id:"france-spain",label:"France and Spain"},{id:"britain",label:"Britain and Ireland"},{id:"north-europe",label:"Central and Northern Europe"}]},
 {id:"asia",label:"Central and East Asia",regions:[{id:"india",label:"India"},{id:"central-asia",label:"Central Asia"},{id:"china",label:"China"},{id:"japan-southeast",label:"Japan and Southeast Asia"}]},
 {id:"americas",label:"Americas",regions:[{id:"north-america",label:"North America"},{id:"central-south-america",label:"Central and South America"}]},
] as const;
export type TimelineRegion=(typeof timelineRegionGroups)[number]["regions"][number]["id"];
export const timelineRegions=timelineRegionGroups.flatMap((group):readonly {id:TimelineRegion;label:string}[]=>group.regions);

export const timelineEventTypes=[{id:"people",label:"People"},{id:"politics",label:"Politics and empire"},{id:"religion",label:"Religion and thought"},{id:"literature",label:"Literature and texts"},{id:"society",label:"Society and culture"},{id:"archaeology",label:"Archaeology and sites"},{id:"science",label:"Science, nature and disasters"}] as const;
export type TimelineEventType=(typeof timelineEventTypes)[number]["id"];
const typeOfTag:Readonly<Partial<Record<TimelineTag,TimelineEventType>>>={law:"politics",theology:"religion",political:"politics",birth:"people",death:"people","military & conflict":"politics","economic & trade":"society","science & tech":"science",religious:"religion","disasters & crisis":"science","cultural & social":"society"};

export type TimelineFacetData={/** Places no region is claimed for. */unplaced:readonly string[];places:Readonly<Record<string,readonly string[]>>;/** Events placed by themselves. */regions:Readonly<Record<string,readonly string[]>>;/** Events without reviewed categories. */types:Readonly<Record<string,readonly string[]>>};
export type TimelineFacets={regions:TimelineRegion[];types:TimelineEventType[]};
const own=<T,>(record:Readonly<Record<string,T>>,key:string|null)=>key!==null&&Object.hasOwn(record,key)?record[key]:undefined;
/** Reviewed categories decide the types where an event has them. */
export function timelineFacets(event:{id:string;placeName:string|null;tags?:readonly TimelineTag[]},data:TimelineFacetData):TimelineFacets{
 const regions=own(data.regions,event.id)??own(data.places,event.placeName)??[],tagged=(event.tags??[]).flatMap(tag=>typeOfTag[tag]??[]),types:readonly string[]=tagged.length?tagged:own(data.types,event.id)??[];
 return {regions:timelineRegions.flatMap(({id})=>regions.includes(id)?[id]:[]),types:timelineEventTypes.flatMap(({id})=>types.includes(id)?[id]:[])};
}
/** The picked regions as few names as possible: a whole group reads as one. `available` leaves out regions with no events. */
export function regionNames(picked:readonly TimelineRegion[],available:readonly TimelineRegion[]):{id:string;label:string;regions:TimelineRegion[]}[]{
 return timelineRegionGroups.flatMap((group):{id:string;label:string;regions:TimelineRegion[]}[]=>{const inside=(group.regions as readonly {id:TimelineRegion;label:string}[]).filter(({id})=>available.includes(id)),on=inside.filter(({id})=>picked.includes(id));
  return on.length>1&&on.length===inside.length?[{id:group.id,label:group.label,regions:on.map(({id})=>id)}]:on.map(({id,label})=>({id,label,regions:[id]}));});
}
/** Region or group ids back to regions. */
export const regionsNamed=(ids:ReadonlySet<string>,available:readonly TimelineRegion[]):TimelineRegion[]=>timelineRegionGroups.flatMap(group=>(group.regions as readonly {id:TimelineRegion}[]).flatMap(({id})=>available.includes(id)&&(ids.has(id)||ids.has(group.id))?[id]:[]));
