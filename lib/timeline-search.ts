// Finding events on the research timeline by words or by year, in either calendar (#695).
import {normalizeEntityQuery} from "./research-entities";
import {timelineEventTypes,timelineRegions,type TimelineEventType,type TimelineRegion} from "./timeline-facets";
import {type EventInventory,type TimelineTag} from "./event-inventory";

export type Calendar="common"|"hebrew";
export type TimelineSource={label:string;url:string;license?:string};
/** Years follow the usual signs: -1 is 1 BCE, 1 is 1 CE, and there is no 0. Null means no year is claimed. */
export type TimelineIndexEvent={id:string;title:string;startYear:number|null;endYear:number|null;approximate?:boolean;/** A tradition's own dating, not settled history. */traditional?:boolean;tradition?:string|null;regions?:readonly TimelineRegion[];types?:readonly TimelineEventType[];
 /** Years from creation, where the tradition counts them itself. */hebrewYear?:number;/** For an event whose year is unknown: the earliest and latest year it can belong to, or no latest year where the sources give none. Only for its place in the order. */around?:readonly [number,number|null];/** Known only as a matter of belief. */theology?:boolean;/** Shown apart, with no date and no order. */beforeCreation?:boolean;/** Ids of the same event as others date it. */differs?:readonly string[]};
/** An event with its texts and sources, as the server has it. */
export type TimelineEvent=TimelineIndexEvent&{approximate:boolean;traditional:boolean;tradition:string|null;period:string|null;description:string;detail?:string;tags?:readonly TimelineTag[];placeName:string|null;sources:TimelineSource[]};
const traditions={jewish:"Jewish",christian:"Christian",islamic:"Islamic","latter-day-saint":"Latter-day Saint"} as const;

/** Reviewed inventory events (#495) in the shape of the timeline. */
export function inventoryEvents({sources,events}:EventInventory):(TimelineEvent&{refs:string[]})[]{
 return events.map(e=>({id:e.id,title:e.title,startYear:e.startYear,endYear:e.endYear,approximate:e.dating==="approximate",traditional:e.dating==="traditional",tradition:e.tradition===null?null:traditions[e.tradition],period:null,description:e.description,detail:e.detail,tags:e.tags,placeName:e.place,
  hebrewYear:e.hebrewYear,around:e.around,theology:e.theology,beforeCreation:e.beforeCreation,differs:e.differs,
  sources:[...new Set(e.evidence.flatMap(x=>"source" in x?x.source:[]))].map(id=>({label:`${sources[id].author}, ${sources[id].title}${e.evidence.flatMap(x=>"source" in x&&x.source===id&&x.locator?[` · ${x.locator}`]:[])[0]??""}`,url:sources[id].url,license:sources[id].license})),refs:e.refs}));
}
/** Years counted without the missing year 0, so distances across it are right. */
const steady=(year:number)=>year<0?year+1:year;
/** An event whose year is unknown goes just before the last year it can belong to. Events without even that come last. */
export function inDateOrder<T extends Pick<TimelineEvent,"startYear"|"endYear"|"around">>(events:readonly T[]):T[]{
 const order=(e:T):[number,number,number]=>e.startYear!==null?[e.startYear,1,e.endYear!]:e.around?(e.around[1]===null?[e.around[0],2,0]:[e.around[1],0,0]):[Infinity,0,0];
 return events.map(e=>({e,at:order(e)})).sort((a,b)=>a.at[0]===b.at[0]?a.at[1]-b.at[1]||a.at[2]-b.at[2]:a.at[0]-b.at[0]).map(({e})=>e);
}
/** The Hebrew year turns in autumn, so a year alone always falls in two of them. */
export const hebrewYears=(start:number,end:number):[number,number]=>[Math.max(1,steady(start)+3760),Math.max(1,steady(end)+3761)];
const common=(year:number)=>`${Math.abs(year)} ${year<0?"BCE":"CE"}`;
export function eventDate({startYear,endYear,approximate,hebrewYear}:Pick<TimelineIndexEvent,"startYear"|"endYear"|"approximate"|"hebrewYear">,calendar:Calendar){
 if(startYear===null||endYear===null)return "Unknown";
 if(calendar==="hebrew"&&hebrewYear!==undefined)return hebrewYear?`${hebrewYear} AM`:"Year 0";
 if(calendar==="hebrew"){const [from,to]=hebrewYears(startYear,endYear);return `${approximate?"c. ":""}${from}${to>from?`–${to}`:""} AM`;}
 return `${approximate?"c. ":""}${startYear===endYear?common(startYear):startYear<0===endYear<0?`${Math.abs(startYear)}–${common(endYear)}`:`${common(startYear)}–${common(endYear)}`}`;
}
export type YearQuery={label:string;/** Possible spans, counted without a year 0. */spans:[number,number][];/** A Hebrew year, to match exactly where an event has its own. */hebrew?:number};
/** "70", "587 BCE", "AD 70", "3830 AM". A bare number may be either era; in the Hebrew calendar it is a Hebrew year. */
export function parseYear(raw:string,calendar:Calendar):YearQuery|null{
 const match=/^(bce?|ce|ad|am)?(\d{1,4})(bce?|ce|ad|am)?$/.exec(raw.toLowerCase().replace(/[\s.,]/g,""));
 if(!match||(match[1]&&match[3]))return null;
 const year=Number(match[2]),era=match[1]??match[3]??(calendar==="hebrew"?"am":"");if(!year)return null;
 if(era==="am")return {label:`${year} AM`,spans:[[year-3761,year-3760]],hebrew:year};
 const before:[number,number]=[1-year,1-year],after:[number,number]=[year,year];
 return era.startsWith("b")?{label:common(-year),spans:[before]}:era?{label:common(year),spans:[after]}:{label:String(year),spans:[after,before]};
}
/** The dated event closest to a year. For an overlapping interval and a specific
 * event dated within the queried year, jump to the specific event; otherwise
 * preserve timeline order on equal distances. */
export function nearestEvent<T extends Pick<TimelineEvent,"startYear"|"endYear"|"hebrewYear">>(events:readonly T[],{spans,hebrew}:YearQuery):T|null{
 let best:T|null=null,gap=Infinity,exactPoint=false;
 for(const event of events){
  if(event.startYear===null||event.endYear===null)continue;
  if(hebrew!==undefined&&event.hebrewYear===hebrew)return event;
  const from=steady(event.startYear),to=steady(event.endYear);
  for(const [low,high] of spans){const away=Math.max(0,from-high,low-to),point=away===0&&from===to;if(away<gap||(away===gap&&point&&!exactPoint)){best=event;gap=away;exactPoint=point;}}
 }
 return best;
}
/** Marks each event that others date differently, from both sides. */
export function linkDates<T extends TimelineEvent>(events:readonly T[]):T[]{
 const links=new Map<string,Set<string>>(),add=(a:string,b:string)=>links.set(a,(links.get(a)??new Set()).add(b)),known=new Set(events.map(e=>e.id));
 for(const e of events)for(const id of e.differs??[])if(known.has(id)){add(e.id,id);add(id,e.id);}
 return events.map(e=>({...e,differs:[...links.get(e.id)??[]]}));
}
/** Dating system is independent of the calendar used to display a year. */
export type DateBasis="jewish"|"historical";
export type DateChoice="both"|DateBasis;
export const dateBasisLabels:Record<DateBasis,string>={jewish:"Jewish tradition",historical:"Historical"};
export const timelineDateChoices:readonly {value:DateChoice;label:string}[]=[{value:"both",label:"Both"},{value:"jewish",label:dateBasisLabels.jewish},{value:"historical",label:dateBasisLabels.historical}];
/** Only explicitly linked alternatives with opposite dating systems form a pair.
 * A calendar conversion is never a traditional date. Unlinked events, unknown dates
 * and matters of belief do not acquire a dating-system label or disappear. */
export function timelineDateBases(events:readonly TimelineIndexEvent[]):ReadonlyMap<string,DateBasis>{
 const byId=new Map(events.map(e=>[e.id,e])),paired=new Map<string,DateBasis>();
 const basis=(e:TimelineIndexEvent):DateBasis|null=>{
  if(e.theology||e.beforeCreation||e.startYear===null||e.endYear===null)return null;
  if(e.tradition==="Jewish"&&e.traditional&&e.hebrewYear!==undefined)return "jewish";
  if(!e.traditional&&e.hebrewYear===undefined&&(!e.tradition||e.tradition==="Jewish"))return "historical";
  return null;
 };
 for(const e of events){const a=basis(e);if(!a)continue;
  for(const id of e.differs??[]){const other=byId.get(id);if(!other||id===e.id)continue;const b=basis(other);if(b&&a!==b){paired.set(e.id,a);paired.set(other.id,b);}}
 }
 return paired;
}
/** Events that belong to no one religion. */
export const worldHistory="World history";
/** What the timeline shows. Any of the picked religions, regions and types, all three together; an empty list means all. `time` is a key of `timelineTimes`; `beliefs` keeps events known only as a matter of belief. */
export type TimelineFilters={traditions:readonly string[];time:string;beliefs:boolean;regions:readonly TimelineRegion[];types:readonly TimelineEventType[];dates?:DateChoice};
export const timelineAvailableTraditions=(events:readonly TimelineIndexEvent[])=>[...new Set(events.flatMap(e=>e.tradition??[])),...(events.some(e=>!e.tradition)?[worldHistory]:[])];
export const timelineAvailableRegions=(events:readonly TimelineIndexEvent[])=>timelineRegions.flatMap(({id})=>events.some(e=>e.regions?.includes(id))?[id]:[]);
export const timelineAvailableTypes=(events:readonly TimelineIndexEvent[])=>timelineEventTypes.flatMap(({id})=>events.some(e=>e.types?.includes(id))?[id]:[]);
/** Only source-reviewed extra text is projected; do not repeat the short line. */
export function timelineLongDetail(e:Pick<TimelineEvent,"description"|"detail">){
 const detail=typeof e.detail==="string"?e.detail.trim():"";
 return detail&&detail!==e.description.trim()?detail:null;
}
export const everyEvent:TimelineFilters={traditions:[],time:"",beliefs:true,regions:[],types:[],dates:"both"};
export const timelineTimes:readonly {value:string;label:string;span:readonly [number,number]}[]=[
 {value:"bce",label:"Before 1 CE",span:[-Infinity,-1]},{value:"early",label:"1–500 CE",span:[1,500]},{value:"middle",label:"501–1500 CE",span:[501,1500]},{value:"modern",label:"After 1500 CE",span:[1501,Infinity]}];
/** Keep the chronology navigable without mounting every date card. Searches
 * and filters always use the complete catalog, never just the current page. */
export const timelinePageSize=64;
export function isDatedEvent(e:Pick<TimelineEvent,"beforeCreation"|"startYear"|"endYear">){return !e.beforeCreation&&e.startYear!==null&&e.endYear!==null;}
/** Shown in the order of time: dated, or with an unknown year inside a known period. */
export function isPlacedEvent(e:Pick<TimelineEvent,"beforeCreation"|"startYear"|"endYear"|"around">){return isDatedEvent(e)||!e.beforeCreation&&!!e.around;}
/** Every shown event is in exactly one of these, so none is counted without being on the page. Reviewed events always have a place;
 * `undated` keeps any other one visible. */
export function timelineGroups<T extends TimelineIndexEvent>(shown:readonly T[]){
 return {dated:shown.filter(isPlacedEvent),before:shown.filter(e=>e.beforeCreation),undated:shown.filter(e=>!e.beforeCreation&&!isPlacedEvent(e))};
}
/** The period an event with an unknown year belongs to, in words. */
export function eventPeriod({around}:Pick<TimelineIndexEvent,"around">,calendar:Calendar){
 if(around&&around[1]===null)return `${eventDate({startYear:around[0],endYear:around[0]},calendar)} or later`;
 return around?`Between ${eventDate({startYear:around[0],endYear:around[0]},calendar)} and ${eventDate({startYear:around[1]!,endYear:around[1]!},calendar)}`:null;
}
export function timelineDatePage(events:readonly Pick<TimelineEvent,"id">[],id:string|null):number{
 const index=id===null?-1:events.findIndex(e=>e.id===id);
 return index<0?0:Math.floor(index/timelinePageSize);
}
export function timelineDateWindow<T>(events:readonly T[],requested:number){
 const pages=Math.max(1,Math.ceil(events.length/timelinePageSize));
 const page=Math.max(0,Math.min(pages-1,Number.isSafeInteger(requested)?requested:0));
 const start=page*timelinePageSize,end=Math.min(start+timelinePageSize,events.length);
 return {page,pages,start,end,items:events.slice(start,end)};
}
export const filtersOn=({traditions,time,beliefs,regions,types,dates="both"}:TimelineFilters)=>[traditions.length,time,!beliefs,regions.length,types.length,dates!=="both"].filter(Boolean).length;
/** The events the filters keep. A time leaves out events with neither a year nor a period. */
export function filterEvents<T extends TimelineIndexEvent>(events:readonly T[],{traditions,time,beliefs,regions,types,dates="both"}:TimelineFilters=everyEvent):T[]{
 const span=timelineTimes.find(t=>t.value===time)?.span,outside=(e:T)=>{const from=e.startYear??e.around?.[0],to=e.endYear??e.around?.[1]??e.around?.[0];return !!span&&(from===undefined||to===undefined||to<span[0]||from>span[1]);},bases=timelineDateBases(events);
 return events.filter(e=>{const basis=bases.get(e.id);if(dates!=="both"&&basis&&basis!==dates)return false;const matchesTradition=traditions.includes(e.tradition??worldHistory)||traditions.includes("Jewish")&&basis==="historical";return !(traditions.length&&!matchesTradition||regions.length&&!regions.some(region=>e.regions?.includes(region))||types.length&&!types.some(type=>e.types?.includes(type))||!beliefs&&e.theology||outside(e));});
}
export const timelineWords=(raw:string)=>normalizeEntityQuery(raw).split(/\s+/).filter(Boolean);
/** What the words of a search are looked for in. */
export const eventText=(e:TimelineEvent)=>normalizeEntityQuery([e.title,e.description,e.detail,...(e.tags??[]),e.period,e.placeName,e.tradition,e.beforeCreation?"before creation":null,e.theology?"theology":null,...e.sources.map(source=>source.label)].filter(Boolean).join(" "));
/** Filters and words together, where the texts are at hand. Every word must appear. */
export function findEvents<T extends TimelineEvent>(events:readonly T[],raw:string,filters:TimelineFilters=everyEvent):T[]{
 const words=timelineWords(raw);if(raw.trim()&&!words.length)return [];
 const kept=filterEvents(events,filters);
 return words.length?kept.filter(e=>{const text=eventText(e);return words.every(word=>text.includes(word));}):kept;
}
