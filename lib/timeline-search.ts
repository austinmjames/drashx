// Finding events on the research timeline by words or by year, in either calendar (#695).
import {normalizeEntityQuery} from "./research-entities";
import type {EventInventory} from "./event-inventory";

export type Calendar="common"|"hebrew";
export type TimelineSource={label:string;url:string};
/** Years follow the usual signs: -1 is 1 BCE, 1 is 1 CE, and there is no 0. Null means no year is claimed. */
export type TimelineEvent={id:string;title:string;startYear:number|null;endYear:number|null;approximate:boolean;/** A tradition's own dating, not settled history. */traditional:boolean;tradition:string|null;period:string|null;description:string;placeName:string|null;sources:TimelineSource[]};
const traditions={islamic:"Islamic","latter-day-saint":"Latter-day Saint"} as const;

/** Reviewed inventory events (#495) in the shape of the timeline. */
export function inventoryEvents({sources,events}:EventInventory):(TimelineEvent&{refs:string[]})[]{
 return events.map(e=>({id:e.id,title:e.title,startYear:e.startYear,endYear:e.endYear,approximate:e.dating==="approximate",traditional:e.dating==="traditional",tradition:traditions[e.tradition],period:null,description:e.description,placeName:e.place,
  sources:[...new Set(e.evidence.map(x=>x.source))].map(id=>({label:`${sources[id].author}, ${sources[id].title}`,url:sources[id].url})),refs:e.refs}));
}
/** Years counted without the missing year 0, so distances across it are right. */
const steady=(year:number)=>year<0?year+1:year;
/** Undated events come last: their place in the order is not known. */
export function inDateOrder<T extends Pick<TimelineEvent,"startYear"|"endYear">>(events:readonly T[]):T[]{
 return [...events].sort((a,b)=>a.startYear===null||b.startYear===null?Number(a.startYear===null)-Number(b.startYear===null):a.startYear-b.startYear||a.endYear!-b.endYear!);
}
/** The Hebrew year turns in autumn, so a year alone always falls in two of them. */
export const hebrewYears=(start:number,end:number):[number,number]=>[Math.max(1,steady(start)+3760),Math.max(1,steady(end)+3761)];
const common=(year:number)=>`${Math.abs(year)} ${year<0?"BCE":"CE"}`;
export function eventDate({startYear,endYear,approximate}:Pick<TimelineEvent,"startYear"|"endYear"|"approximate">,calendar:Calendar){
 if(startYear===null||endYear===null)return "Year not known";
 if(calendar==="hebrew"){const [from,to]=hebrewYears(startYear,endYear);return `${approximate?"c. ":""}${from}${to>from?`–${to}`:""} AM`;}
 return `${approximate?"c. ":""}${startYear===endYear?common(startYear):`${common(startYear)}–${common(endYear)}`}`;
}
export type YearQuery={label:string;/** Possible spans, counted without a year 0. */spans:[number,number][]};
/** "70", "587 BCE", "AD 70", "3830 AM". A bare number may be either era; in the Hebrew calendar it is a Hebrew year. */
export function parseYear(raw:string,calendar:Calendar):YearQuery|null{
 const match=/^(bce?|ce|ad|am)?(\d{1,4})(bce?|ce|ad|am)?$/.exec(raw.toLowerCase().replace(/[\s.,]/g,""));
 if(!match||(match[1]&&match[3]))return null;
 const year=Number(match[2]),era=match[1]??match[3]??(calendar==="hebrew"?"am":"");if(!year)return null;
 if(era==="am")return {label:`${year} AM`,spans:[[year-3761,year-3760]]};
 const before:[number,number]=[1-year,1-year],after:[number,number]=[year,year];
 return era.startsWith("b")?{label:common(-year),spans:[before]}:era?{label:common(year),spans:[after]}:{label:String(year),spans:[after,before]};
}
/** The dated event closest to a year; the earlier one when two are as close. */
export function nearestEvent<T extends Pick<TimelineEvent,"startYear"|"endYear">>(events:readonly T[],{spans}:YearQuery):T|null{
 let best:T|null=null,gap=Infinity;
 for(const event of events){
  if(event.startYear===null||event.endYear===null)continue;
  const from=steady(event.startYear),to=steady(event.endYear);
  for(const [low,high] of spans){const away=Math.max(0,from-high,low-to);if(away<gap){best=event;gap=away;}}
 }
 return best;
}
/** Every word must appear in the title, description, period, place or tradition. */
export function findEvents<T extends TimelineEvent>(events:readonly T[],raw:string,tradition=""):T[]{
 const words=normalizeEntityQuery(raw).split(/\s+/).filter(Boolean);if(raw.trim()&&!words.length)return [];
 return events.filter(e=>{if(tradition&&e.tradition!==tradition)return false;const text=normalizeEntityQuery([e.title,e.description,e.period,e.placeName,e.tradition].filter(Boolean).join(" "));return words.every(word=>text.includes(word));});
}
