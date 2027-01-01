import "server-only";
import eventInventory from "@/data/research/event-inventory.json";
import jewishEvents from "@/data/research/jewish-events.json";
import moreJewishEvents from "@/data/research/jewish-events-2.json";
import laterJewishEvents from "@/data/research/jewish-events-3.json";
import bibleEvents from "@/data/research/jewish-events-4.json";
import laterKings from "@/data/research/jewish-events-5.json";
import secondTempleEvents from "@/data/research/jewish-events-6.json";
import laterJewishHistory from "@/data/research/jewish-events-7.json";
import jewishPolandRussia from "@/data/research/jewish-events-8.json";
import historicalKings from "@/data/research/historical-kings.json";
import kingsAndProphets from "@/data/research/kings-and-prophets.json";
import eventDetails from "@/data/research/event-details.json";
import christianEvents from "@/data/research/christian-events.json";
import islamicEvents from "@/data/research/islamic-events.json";
import laterIslamicEvents from "@/data/research/islamic-events-2.json";
import laterChurchEvents from "@/data/research/church-history-events-2.json";
import earlierChurchEvents from "@/data/research/church-history-events-3.json";
import moreLatterDaySaintEvents from "@/data/research/latter-day-saint-events-2.json";
import moreIslamicEvents from "@/data/research/islamic-events-3.json";
import laterIslamicEmpires from "@/data/research/islamic-events-4.json";
import jewishLateAntiquity from "@/data/research/jewish-events-9.json";
import earlyMedievalChurch from "@/data/research/christian-events-2.json";
import earlyChurchFathers from "@/data/research/christian-events-3.json";
import laterMedievalJewry from "@/data/research/jewish-events-10.json";
import laterMedievalChurch from "@/data/research/christian-events-4.json";
import earlierMedievalJewry from "@/data/research/jewish-events-11.json";
import medievalIslam from "@/data/research/islamic-events-5.json";
import earlyModernJewry from "@/data/research/jewish-events-12.json";
import laterOttomans from "@/data/research/islamic-events-6.json";
import mediaevalChurch from "@/data/research/church-history-events-4.json";
import mediaevalJewry from "@/data/research/jewish-events-13.json";
import lateMediaevalChurch from "@/data/research/church-history-events-5.json";
import reformationEra from "@/data/research/church-history-events-6.json";
import earlyChurch from "@/data/research/church-history-events-7.json";
import laterReformation from "@/data/research/church-history-events-8.json";
import bookOfMormonEvents from "@/data/research/latter-day-saint-events-3.json";
import jarediteEvents from "@/data/research/latter-day-saint-events-4.json";
import latterDaySaintEvents from "@/data/research/latter-day-saint-events.json";
import worldHistoryEvents from "@/data/research/world-history-events.json";
import churchHistoryEvents from "@/data/research/church-history-events.json";
import type {EventDetails,EventInventory} from "./event-inventory";
import {emptyEvent,timelineCatalog,type CatalogEntry,type TimelineEvent as ProjectEvent} from "./project-timelines";
import {inventoryEvents} from "./timeline-search";

/** The researched events shown on the timeline. Each batch is added here once the owner has approved it (#695). */
const details=eventDetails as EventDetails;
const shown=([eventInventory,jewishEvents,moreJewishEvents,laterJewishEvents,bibleEvents,laterKings,secondTempleEvents,laterJewishHistory,jewishPolandRussia,historicalKings,kingsAndProphets,christianEvents,islamicEvents,laterIslamicEvents,laterChurchEvents,earlierChurchEvents,moreLatterDaySaintEvents,moreIslamicEvents,laterIslamicEmpires,jewishLateAntiquity,earlyMedievalChurch,earlyChurchFathers,laterMedievalJewry,laterMedievalChurch,earlierMedievalJewry,medievalIslam,earlyModernJewry,laterOttomans,mediaevalChurch,mediaevalJewry,lateMediaevalChurch,reformationEra,earlyChurch,laterReformation,bookOfMormonEvents,jarediteEvents,latterDaySaintEvents,churchHistoryEvents,worldHistoryEvents] as EventInventory[])
 .map(({sources,events})=>({sources,events:events.map(e=>details[e.id]?{...e,detail:e.detail??details[e.id].text,refs:[...new Set([...e.refs,...details[e.id].refs])],evidence:[...e.evidence,...(details[e.id].evidence??[])]}:e)}));
export const shownInventories=():EventInventory[]=>shown;

type Known=CatalogEntry&{hebrewYear:number|null;/** Whose account this is, and how sure its date is. */label:string;beforeCreation:boolean};
let known:Map<string,Known>|undefined;
function events(){
 return known??=new Map([...timelineCatalog.map(e=>({...e,hebrewYear:null,label:"",beforeCreation:false})),...shownInventories().flatMap(inventoryEvents).map(e=>({
  id:e.id,title:e.title,startYear:e.startYear,endYear:e.endYear,approximate:e.approximate,description:e.description,refs:e.refs,
  citation:e.sources.map(s=>s.label).join(" · ")||"Scripture",url:e.sources[0]?.url??null,sourceVersion:"DrashX event research",license:e.sources.length?[...new Set(e.sources.flatMap(s=>s.license??[]))].join(" · ")||"See source attribution":"Original description with Scripture references",rightsEvidence:"Source-specific attribution; original DrashX descriptions",
  hebrewYear:e.hebrewYear||null,beforeCreation:!!e.beforeCreation,label:e.tradition===null?"World history":e.theology?`${e.tradition} theology`:`${e.tradition}${e.traditional?" · traditional date":""}`,
 }))].map(e=>[e.id,e]));
}
/** Any event a project timeline can point to. */
export const researchEvent=(id:string|null|undefined):CatalogEntry|undefined=>id?events().get(id):undefined;
/** Events told as happening before the world was made; they have no year. */
export const isBeforeCreation=(id:string|null|undefined)=>!!id&&!!events().get(id)?.beforeCreation;
/** The research behind a project's copies, for pages that cannot load the whole catalog. */
export const usedResearch=(items:readonly {events:readonly ProjectEvent[]}[]):CatalogEntry[]=>[...new Set(items.flatMap(t=>t.events.flatMap(e=>e.catalogId??[])))].flatMap(id=>researchEvent(id)??[]);
/** A project's own copy of an event. It keeps the event's id, tradition and uncertainty. */
export function copyResearchEvent(id:string,catalogId:string):ProjectEvent|null{
 const e=events().get(catalogId);
 return e?{...emptyEvent(id),title:e.title,opinion:e.label,startYear:e.startYear,endYear:e.endYear,hebrewYear:e.hebrewYear,approximate:e.approximate,catalogId}:null;
}
