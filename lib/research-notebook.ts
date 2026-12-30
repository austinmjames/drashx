export const NOTE_PAGE_SIZE=30;
export const noteLimits={notebook:80,title:160,reference:160,body:20000} as const;
export type NoteValues={notebook:string;title:string;reference:string;body:string};
export type NoteSummary=Omit<NoteValues,"body">&{id:string;revision:number;updated_at:string};
export type Note=NoteSummary&{body:string};
export const noteId=(value:unknown):value is string=>typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const within=(value:unknown,limit:number):value is string=>typeof value==="string"&&[...value].length<=limit&&!value.includes("\0");
const record=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==="object"&&!Array.isArray(value);
export const validNote=(value:unknown):value is NoteValues=>record(value)&&within(value.notebook,noteLimits.notebook)&&!!value.notebook.trim()&&within(value.title,noteLimits.title)&&!!value.title.trim()&&within(value.reference,noteLimits.reference)&&within(value.body,noteLimits.body);
export const validRevision=(value:unknown,allowNew=false):value is number=>typeof value==="number"&&Number.isSafeInteger(value)&&value>=(allowNew?0:1);
export function decodeNoteSummary(value:unknown):NoteSummary|null{
 if(!record(value)||!noteId(value.id)||!validRevision(value.revision)||!within(value.notebook,80)||!value.notebook.trim()||!within(value.title,160)||!value.title.trim()||!within(value.reference,160)||typeof value.updated_at!=="string"||!Number.isFinite(Date.parse(value.updated_at)))return null;
 return {id:value.id,revision:value.revision,notebook:value.notebook,title:value.title,reference:value.reference,updated_at:value.updated_at};
}
export function decodeNote(value:unknown):Note|null{
 const summary=decodeNoteSummary(value);return summary&&record(value)&&within(value.body,noteLimits.body)?{...summary,body:value.body}:null;
}
export function decodeNoteList(value:unknown):NoteSummary[]|null{
 if(!Array.isArray(value)||value.length>NOTE_PAGE_SIZE+1)return null;
 const rows=value.map(decodeNoteSummary);return rows.every((row):row is NoteSummary=>row!==null)?rows:null;
}

/** A note open for writing, with the words last saved. */
export type NoteDraft={id:string;revision:number;original:NoteValues;values:NoteValues};
export function newNote(given:Partial<NoteValues>={}):NoteDraft{const values={notebook:"General",title:"",reference:"",body:"",...given};return {id:crypto.randomUUID(),revision:0,original:values,values};}
export function openedNote({id,revision,notebook,title,reference,body}:Note):NoteDraft{const values={notebook,title,reference,body};return {id,revision,original:values,values};}
export const noteChanged=({original,values}:NoteDraft)=>(Object.keys(values) as (keyof NoteValues)[]).some(key=>values[key]!==original[key]);
/** A note written without a title takes its first line, so it can be told apart in a list. */
export function finishedNote(values:NoteValues):NoteValues{
 if(values.title.trim())return values;
 const line=[...values.body.split("\n").find(text=>text.trim())?.trim()??""];
 return {...values,title:line.length>80?line.slice(0,79).join("")+"…":line.join("")};
}
/** The passages a note names, in any spelling the reader's search knows. */
export type NotePlace={book:string;chapter:number;verse:number|null;end:number|null};
export type LinkedNote=NoteSummary&{places:NotePlace[]};
/** 2: names this verse. 1: names its chapter. 0: neither. */
export function noteNearness(places:readonly NotePlace[],at:{book:string;chapter:number;verse:number}):0|1|2{
 const here=places.filter(place=>place.book===at.book&&place.chapter===at.chapter);
 return !here.length?0:here.some(place=>place.verse!==null&&place.verse<=at.verse&&at.verse<=(place.end??place.verse))?2:1;
}
