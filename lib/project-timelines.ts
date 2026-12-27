import {historicalEvents,narrativeSections} from './research-timelines';
export type TimelineEvent={id:string;title:string;group:string;opinion:string;startYear:number|null;endYear:number|null;hebrewYear:number|null;approximate:boolean;note:string;catalogId:string|null};
export type ProjectTimeline={id:string;title:string;revision:number;events:TimelineEvent[]};
export type TimelineData={editable:boolean;items:ProjectTimeline[]};
export const timelineCatalog=[...historicalEvents.map(e=>({id:e.id,title:e.title,startYear:e.startYear,endYear:e.endYear,approximate:'approximate' in e&&e.approximate===true,citation:`${e.citation.attribution} · ${e.citation.title}`,sourceVersion:e.citation.version,license:e.citation.license,rightsEvidence:e.citation.rightsEvidence,url:e.citation.url,refs:e.refs,description:e.description})),...narrativeSections.map((e,i)=>({id:`narrative:${i}`,title:e.title,startYear:null,endYear:null,approximate:false,citation:'Scripture sequence (undated)',sourceVersion:'DrashX narrative index',license:'Original editorial description with Scripture references',rightsEvidence:'No translation text reproduced',url:null,refs:e.refs,description:e.description}))];
export type CatalogEntry={id:string;title:string;startYear:number|null;endYear:number|null;approximate:boolean;citation:string;sourceVersion:string;license:string;rightsEvidence:string;url:string|null;refs:readonly string[];description:string};
/** Events of the research timeline (#695). The server knows which exist; see `lib/research-events-server.ts`. */
const eventReference=(v:unknown)=>typeof v==='string'&&v.length<=100&&/^event:[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);
export const calendarLabels={modern:'Gregorian (BCE/CE)',hebrew:'Hebrew year (AM)'} as const;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const text=(v:unknown,n:number)=>typeof v==='string'&&Array.from(v).length<=n;
const year=(v:unknown)=>v===null||typeof v==='number'&&Number.isInteger(v)&&v!==0&&v>=-10000&&v<=10000;
export function validTimelineEvent(v:unknown):v is TimelineEvent{if(!v||typeof v!=='object')return false;const e=v as TimelineEvent;return Object.keys(e).length===10&&typeof e.id==='string'&&uuid.test(e.id)&&text(e.title,120)&&!!e.title.trim()&&text(e.group,120)&&text(e.opinion,120)&&year(e.startYear)&&year(e.endYear)&&(e.startYear===null)===(e.endYear===null)&&(e.startYear===null||e.endYear===null||e.startYear<=e.endYear)&&(e.hebrewYear===null||Number.isInteger(e.hebrewYear)&&e.hebrewYear>=1&&e.hebrewYear<=20000)&&typeof e.approximate==='boolean'&&text(e.note,800)&&(e.catalogId===null||timelineCatalog.some(c=>c.id===e.catalogId)||eventReference(e.catalogId));}
export function validEvents(v:unknown):v is TimelineEvent[]{return Array.isArray(v)&&v.length<=100&&v.every(validTimelineEvent)&&new Set(v.map(e=>e.id)).size===v.length;}
export function decodeTimeline(v:unknown):ProjectTimeline|null{if(!v||typeof v!=='object')return null;const t=v as ProjectTimeline;return typeof t.id==='string'&&uuid.test(t.id)&&text(t.title,120)&&!!t.title.trim()&&Number.isSafeInteger(t.revision)&&t.revision>0&&validEvents(t.events)?{id:t.id,title:t.title,revision:t.revision,events:t.events}:null;}
export function decodeTimelineData(v:unknown):TimelineData|null{if(!v||typeof v!=='object')return null;const d=v as TimelineData;if(typeof d.editable!=='boolean'||!Array.isArray(d.items)||d.items.length>20)return null;const items=d.items.map(decodeTimeline);return items.every((x):x is ProjectTimeline=>x!==null)?{editable:d.editable,items}:null;}
export function emptyEvent(id:string):TimelineEvent{return {id,title:'',group:'',opinion:'',startYear:null,endYear:null,hebrewYear:null,approximate:false,note:'',catalogId:null};}
export function fromCatalog(id:string,catalogId:string):TimelineEvent|null{const e=timelineCatalog.find(c=>c.id===catalogId);return e?{...emptyEvent(id),title:e.title,startYear:e.startYear,endYear:e.endYear,approximate:e.approximate,catalogId}:null;}
export function modernYear(y:number){return `${Math.abs(y)} ${y<0?'BCE':'CE'}`;}
function hebrewApprox(y:number):[number,number]|null{const astronomical=y<0?y+1:y,first=astronomical+3760;return first>0?[first,first+1]:null;}
export function timelineDate(e:TimelineEvent,calendar:keyof typeof calendarLabels){if(calendar==='hebrew'){if(e.hebrewYear!==null)return `${e.hebrewYear} AM (entered Hebrew year${e.approximate?', approximate':''})`;if(e.startYear===null||e.endYear===null)return 'Undated';const a=hebrewApprox(e.startYear),b=hebrewApprox(e.endYear);return a&&b?`${a[0]}–${b[1]} AM (proleptic estimate, not a verified conversion)`:'Hebrew year not available';}if(e.startYear===null||e.endYear===null)return e.hebrewYear!==null?'Gregorian year not supplied':'Undated';return `${e.approximate?'Approx. ':''}${modernYear(e.startYear)}${e.startYear===e.endYear?'':` – ${modernYear(e.endYear)}`}`;}
/** The same dates, short enough for a printed timeline. "c." marks an approximate or converted year. */
export function printedTimelineDates(e:TimelineEvent):{modern:string;hebrew:string}{
 const c=e.approximate?'c. ':'',{startYear:a,endYear:b}=e;
 const modern=a===null||b===null?'':c+(a===b?modernYear(a):a<0===b<0?`${Math.abs(a)}–${modernYear(b)}`:`${modernYear(a)} – ${modernYear(b)}`);
 const from=a===null?null:hebrewApprox(a),to=b===null?null:hebrewApprox(b);
 const hebrew=e.hebrewYear!==null?`${c}${e.hebrewYear} AM`:from&&to?`c. ${from[0]}–${to[1]} AM`:'';
 return modern?{modern,hebrew}:{modern:hebrew||'Undated',hebrew:''};
}
export function sortedTimeline(events:TimelineEvent[]){return [...events].sort((a,b)=>(a.startYear??Infinity)-(b.startYear??Infinity)||a.title.localeCompare(b.title));}
