// The timeline's filters in its address (#724), so a link, Back or a reload shows the same events.
import {regionNames,regionsNamed,type TimelineEventType,type TimelineRegion} from "./timeline-facets";
import {everyEvent,timelineDateChoices,timelineTimes,type Calendar,type DateChoice,type TimelineFilters} from "./timeline-search";

export type TimelineChoices=TimelineFilters&{calendar:Calendar};
type Available={traditions:readonly string[];regions:readonly TimelineRegion[];types:readonly TimelineEventType[];/** What opens when the address does not say, from the reader's own choice. */opening:readonly string[]};
const names=["religion","region","type","time","dates","calendar","beliefs"] as const;
const slug=(name:string)=>name.toLowerCase().replace(/[^a-z0-9]+/gu,"-").replace(/^-|-$/gu,"");
/** Keeps the list's own order and ignores anything it does not know. */
const listed=<T extends string>(raw:string,all:readonly T[])=>{const asked=new Set(raw.split(",").map(slug));return all.filter(name=>asked.has(slug(name)));};

export function readTimelineAddress(query:Pick<URLSearchParams,"get">,{traditions,regions,types,opening}:Available):TimelineChoices{
 const religion=query.get("religion"),dates=query.get("dates"),time=query.get("time"),picked=religion===null?[]:listed(religion,traditions);
 return {...everyEvent,
  // An unknown religion opens the usual way; "all" is a choice.
  traditions:picked.length||religion==="all"?picked:[...opening],
  regions:regionsNamed(new Set((query.get("region")??"").split(",")),regions),
  types:listed(query.get("type")??"",types),
  time:timelineTimes.some(t=>t.value===time)?time!:"",
  dates:timelineDateChoices.some(d=>d.value===dates)?dates as DateChoice:"both",
  beliefs:query.get("beliefs")!=="off",
  calendar:query.get("calendar")==="hebrew"?"hebrew":"common"};
}
/** The same address with these choices. Everything at its usual setting is left out, and other parts stay. */
export function writeTimelineAddress(search:string,view:TimelineChoices,{regions,opening}:Pick<Available,"regions"|"opening">):string{
 const query=new URLSearchParams(search);for(const name of names)query.delete(name);
 const same=view.traditions.length===opening.length&&view.traditions.every(name=>opening.includes(name));
 if(!same)query.set("religion",view.traditions.map(slug).join(",")||"all");
 if(view.regions.length)query.set("region",regionNames(view.regions,regions).map(({id})=>id).join(","));
 if(view.types.length)query.set("type",view.types.join(","));
 if(view.time)query.set("time",view.time);
 if(view.dates&&view.dates!=="both")query.set("dates",view.dates);
 if(view.calendar!=="common")query.set("calendar",view.calendar);
 if(!view.beliefs)query.set("beliefs","off");
 // Commas are safe in a query and easier to read.
 const text=query.toString().replace(/%2C/giu,",");return text?`?${text}`:"";
}
