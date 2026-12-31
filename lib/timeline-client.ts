// What the timeline asks the server for after the page is open (AUS-323). Public research only; no account or project data.
import type {ReaderNaming} from "./reader-names";
import type {TimelineEventKind} from "./timeline-event-kind";
import type {TimelineIndexEvent,TimelineSource} from "./timeline-search";

/** One event as the page gets it: enough for its closed card, the filters and a year. `kind` is left out for a plain event. */
export type TimelineListEvent=TimelineIndexEvent&{description:string;kind?:TimelineEventKind;placeName?:string;/** Catalog place, when it has one. */place?:string};
export type TimelineDetail={detail:string|null;tags:string[];sources:TimelineSource[];refs:{id:string;href:string;label:string}[]};
export type TimelineMatches={ids:string[]};
export const timelineSearchLimit=100;

const kept=new Map<string,Promise<unknown>>();
const cacheLimit=256; // Bound arbitrary search/detail keys to this browser session.
/** Asked once and kept while the site is open. A failure is not kept, so trying again asks again. */
function ask<T>(query:string,valid:(value:unknown)=>value is T):Promise<T>{
 const old=kept.get(query);if(old)return old as Promise<T>;
 const next=fetch(`/api/research/timeline?${query}`,{signal:AbortSignal.timeout(15000)}).then(async response=>{
  const value:unknown=response.ok?await response.json():null;
  if(!valid(value))throw new Error("timeline");
  return value;
 });
 kept.set(query,next);
 if(kept.size>cacheLimit){const oldest=kept.keys().next().value;if(oldest!==undefined)kept.delete(oldest);}
 next.catch(()=>{if(kept.get(query)===next)kept.delete(query);});
 return next;
}
const isDetail=(value:unknown):value is TimelineDetail=>!!value&&typeof value==="object"&&Array.isArray((value as TimelineDetail).sources)&&Array.isArray((value as TimelineDetail).refs);
const isMatches=(value:unknown):value is TimelineMatches=>!!value&&typeof value==="object"&&Array.isArray((value as TimelineMatches).ids);
export const loadTimelineDetail=(event:string,names:ReaderNaming)=>ask(new URLSearchParams({event,names}).toString(),isDetail);
export const searchTimeline=(words:string)=>ask(new URLSearchParams({q:words}).toString(),isMatches);
