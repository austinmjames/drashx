import "server-only";
import facetData from "@/data/research/timeline-facets.json";
import {readerBookName,type ReaderNaming} from "./reader-names";
import {shownInventories} from "./research-events-server";
import {historicalEvents} from "./research-timelines";
import {findCatalogBook} from "./scripture";
import {timelineEventKind} from "./timeline-event-kind";
import {timelineFacets} from "./timeline-facets";
import {eventText,inDateOrder,inventoryEvents,linkDates,timelineLongDetail,timelineWords,type TimelineEvent} from "./timeline-search";
import type {TimelineDetail,TimelineListEvent,TimelineMatches} from "./timeline-client";

type Listed=TimelineEvent&{refs:readonly string[];place:string|null};
let line:Listed[]|undefined,byId:Map<string,Listed>|undefined,texts:Map<string,string>|undefined,list:TimelineListEvent[]|undefined;
/** Every event on the timeline with everything known about it. It stays on the server; pages get `timelineList`. */
const allEvents=()=>line??=linkDates(inDateOrder<Listed>([...historicalEvents.map(e=>({id:e.id,title:e.title,startYear:e.startYear,endYear:e.endYear,approximate:"approximate" in e&&e.approximate,traditional:false,tradition:null,period:e.period,description:e.description,placeName:null,place:e.place,sources:[{label:`${e.citation.attribution}, ${e.citation.title}`,url:e.citation.url,license:e.citation.license}],refs:e.refs as readonly string[]})),
 ...shownInventories().flatMap(inventoryEvents).map(e=>({...e,place:null}))]));
/** What a closed card, the filters and the year search need (AUS-323). Empty fields are left out: every byte is sent once per event. */
export const timelineList=():TimelineListEvent[]=>list??=allEvents().map(e=>{
 const {regions,types}=timelineFacets(e,facetData),kind=timelineEventKind(e.title,e.tags);
 return {id:e.id,title:e.title,startYear:e.startYear,endYear:e.endYear,description:e.description,
  ...(e.tradition&&{tradition:e.tradition}),...(e.approximate&&{approximate:true}),...(e.traditional&&{traditional:true}),...(e.theology&&{theology:true}),...(e.beforeCreation&&{beforeCreation:true}),...(e.hebrewYear!==undefined&&{hebrewYear:e.hebrewYear}),
  ...(e.around&&{around:e.around}),...(e.differs?.length&&{differs:e.differs}),...(kind!=="event"&&{kind}),...(regions.length&&{regions}),...(types.length&&{types}),...(e.placeName&&{placeName:e.placeName}),...(e.place&&{place:e.place})};
});
/** The rest of one event, for an open card. Null when there is no such event. */
export function timelineDetail(id:string,naming:ReaderNaming):TimelineDetail|null{
 const e=(byId??=new Map(allEvents().map(e=>[e.id,e]))).get(id);
 return e?{detail:timelineLongDetail(e),tags:[...e.tags??[]],sources:e.sources,refs:e.refs.flatMap(id=>{const [code,ch,verse]=id.split("."),book=findCatalogBook(code);return !book?[]:[{id,href:`/read/${book.slug}/${ch}?v=${verse}&resume=0`,label:`${readerBookName(naming,book.slug,book.title)} ${ch}:${verse}`}];})}:null;
}
/** Ids of the events with every word somewhere in their text or sources. */
export function timelineMatches(raw:string):TimelineMatches{
 const words=timelineWords(raw);if(!words.length)return {ids:[]};
 texts??=new Map(allEvents().map(e=>[e.id,eventText(e)]));
 return {ids:[...texts].flatMap(([id,text])=>words.every(word=>text.includes(word))?[id]:[])};
}
