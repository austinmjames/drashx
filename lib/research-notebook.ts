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
