export const NOTE_PAGE_SIZE=30;
export const noteLimits={title:160,reference:160,source:300,body:20000} as const;
export const notebookLimits={title:80,description:300} as const;
/** Where a note is when it has no notebook. */
export const UNFILED="My notes";
/** A notebook holds notes and says nothing about passages or sources (AUS-300). */
export type NotebookValues={title:string;description:string};
export type Notebook=NotebookValues&{id:string;notes:number};
export type NotebookShelf={unfiled:number;notebooks:Notebook[]};
/** `notebook_id` null is the account's own "My notes". */
export type NoteValues={notebook_id:string|null;title:string;reference:string;source:string;body:string};
/** `notebook` is the title, for showing. */
export type NoteSummary=Omit<NoteValues,"body">&{notebook:string;id:string;revision:number;updated_at:string};
export type Note=NoteSummary&{body:string};
export const noteId=(value:unknown):value is string=>typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const within=(value:unknown,limit:number):value is string=>typeof value==="string"&&[...value].length<=limit&&!value.includes("\0");
const record=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==="object"&&!Array.isArray(value);
const inNotebook=(value:unknown):value is string|null=>value===null||noteId(value);
export const validNote=(value:unknown):value is NoteValues=>record(value)&&inNotebook(value.notebook_id)&&within(value.title,noteLimits.title)&&!!value.title.trim()&&within(value.reference,noteLimits.reference)&&within(value.source,noteLimits.source)&&within(value.body,noteLimits.body);
export const validNotebook=(value:unknown):value is NotebookValues=>record(value)&&within(value.title,notebookLimits.title)&&!!value.title.trim()&&within(value.description,notebookLimits.description);
const count=(value:unknown):value is number=>typeof value==="number"&&Number.isSafeInteger(value)&&value>=0;
export function decodeShelf(value:unknown):NotebookShelf|null{
 if(!record(value)||!count(value.unfiled)||!Array.isArray(value.notebooks))return null;
 const notebooks=value.notebooks.map((row:unknown):Notebook|null=>{
  if(!record(row))return null;
  const {id,notes,title,description}=row,named={title,description};
  return noteId(id)&&count(notes)&&validNotebook(named)?{id,notes,...named}:null;
 });
 return notebooks.every((row):row is Notebook=>row!==null)?{unfiled:value.unfiled,notebooks}:null;
}
export const validRevision=(value:unknown,allowNew=false):value is number=>typeof value==="number"&&Number.isSafeInteger(value)&&value>=(allowNew?0:1);
export function decodeNoteSummary(value:unknown):NoteSummary|null{
 if(!record(value)||!noteId(value.id)||!validRevision(value.revision)||!inNotebook(value.notebook_id)||!within(value.notebook,80)||!within(value.title,noteLimits.title)||!value.title.trim()||!within(value.reference,noteLimits.reference)||!within(value.source,noteLimits.source)||typeof value.updated_at!=="string"||!Number.isFinite(Date.parse(value.updated_at)))return null;
 return {id:value.id,revision:value.revision,notebook_id:value.notebook_id,notebook:value.notebook,title:value.title,reference:value.reference,source:value.source,updated_at:value.updated_at};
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
export function newNote(given:Partial<NoteValues>={}):NoteDraft{const values={notebook_id:null,title:"",reference:"",source:"",body:"",...given};return {id:crypto.randomUUID(),revision:0,original:values,values};}
export function openedNote({id,revision,notebook_id,title,reference,source,body}:Note):NoteDraft{const values={notebook_id,title,reference,source,body};return {id,revision,original:values,values};}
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
/** The notebook last saved into on this device, while it still exists. */
const LAST="drashx:last-notebook";
export function lastNotebook(notebooks:readonly {id:string}[]):string|null{
 try{const id=localStorage.getItem(LAST);return notebooks.some(notebook=>notebook.id===id)?id:null;}catch{return null;}
}
export function rememberNotebook(id:string|null){try{if(id)localStorage.setItem(LAST,id);else localStorage.removeItem(LAST);}catch{/* Storage can be off. */}}
