import type {ResearchSnapshot} from "./public-research";
import {isPublicWorkId} from "./public-work-publication";
import {printedTimelineDates,sortedTimeline} from "./project-timelines";
import {clipShareText,publicShareHashtag,type PublicShareData} from "./public-work-sharing";

export const publicResearchPath=(id:string)=>"/published-research/"+id;
const count=(n:number,one:string,many:string)=>`${n} ${n===1?one:many}`;

/** What a reviewed map or timeline holds, in one line. Only fields already on its public page. */
export function researchSummary(snapshot:ResearchSnapshot):string{
 if(snapshot.kind==="map")return [count(snapshot.points.length,"place","places"),snapshot.routes.length?count(snapshot.routes.length,"route","routes"):""].filter(Boolean).join(", ");
 return count(snapshot.events.length,"event","events");
}
/** The first few entries for a card or a post: places in map order, events in date order. */
export function researchHighlights(snapshot:ResearchSnapshot,max:number):{label:string;date:string}[]{
 if(snapshot.kind==="map")return snapshot.points.slice(0,max).map(point=>({label:point.label,date:""}));
 return sortedTimeline(snapshot.events.map(event=>event.value)).slice(0,max).map(event=>({label:event.title,date:printedTimelineDates(event).modern}));
}
/** Up to `max` dated events to draw on a timeline's card, in date order: the first, the last and others spread between them.
 * Undated events have no place on the line, so they are only in the count. */
export function timelineCardEvents(snapshot:Extract<ResearchSnapshot,{kind:"timeline"}>,max:number):{label:string;date:string}[]{
 const dated=sortedTimeline(snapshot.events.map(event=>event.value)).filter(event=>event.startYear!==null&&event.endYear!==null),shown=Math.min(max,dated.length);
 return Array.from({length:shown},(_,i)=>dated[shown<2?0:Math.round(i*(dated.length-1)/(shown-1))]).map(event=>({label:event.title,date:printedTimelineDates(event).modern}));
}
export function approvedResearchShareData(id:string,snapshot:ResearchSnapshot,origin:string,approvedProjectTitle?:string|null):PublicShareData|null{
 if(!isPublicWorkId(id))return null;
 let url:URL;try{const parsed=new URL(origin);if(!["https:","http:"].includes(parsed.protocol)||parsed.username||parsed.password)return null;url=new URL(publicResearchPath(id),parsed.origin);}catch{return null;}
 const names=researchHighlights(snapshot,3).map(item=>item.date?`${item.label} (${item.date})`:item.label).join("; ");
 return {url:url.href,title:clipShareText(snapshot.title,120),kind:snapshot.kind,reference:"",excerpt:clipShareText([researchSummary(snapshot),names].filter(Boolean).join(": "),140),projectTag:publicShareHashtag(approvedProjectTitle)};
}
