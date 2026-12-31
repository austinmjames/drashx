"use server";
import {currentUser} from "@/lib/supabase/server";
import {notPassages,notePlaces,placedNote} from "@/lib/note-places";
import {NOTE_PAGE_SIZE,decodeNote,decodeNoteList,decodeNoteSummary,decodeShelf,noteId,validNote,validNotebook,validRevision,type LinkedNote,type Notebook,type NoteSummary,type NotebookValues,type NoteValues} from "@/lib/research-notebook";

/** One notebook, the notes without one, or all of them. */
type NotesWithin=string|"unfiled"|null;
async function authorized(expectedActor:string){
 const {supabase,user}=await currentUser();
 return supabase&&user&&user.id===expectedActor?supabase:null;
}
export async function listPersonalNotes(actor:string,query:string,offset:number,within:NotesWithin=null){
 if(typeof query!=="string"||query.length>100||query.includes("\0")||!Number.isInteger(offset)||offset<0||offset>100000||within!==null&&within!=="unfiled"&&!noteId(within))return null;
 const supabase=await authorized(actor);if(!supabase)return null;
 const {data,error}=await supabase.rpc("my_research_notes",{p_query:query,p_offset:offset,p_notebook:within==="unfiled"?null:within,p_unfiled:within==="unfiled"});
 return error?null:decodeNoteList(data);
}
/** The most recent notes that name a passage, for the reader's Notes tab. `more` when older ones were not read. */
export async function linkedPersonalNotes(actor:string):Promise<{notes:LinkedNote[];more:boolean;notebooks:Notebook[]}|null>{
 const supabase=await authorized(actor);if(!supabase)return null;
 const notes=new Map<string,LinkedNote>(),shelf=supabase.rpc("my_research_notebooks").then(({data,error})=>error?null:decodeShelf(data)?.notebooks??null);
 const answer=async(more:boolean)=>{const notebooks=await shelf;return notebooks&&{notes:[...notes.values()],more,notebooks};};
 for(let page=0;page<5;page++){
  const {data,error}=await supabase.rpc("my_research_notes",{p_query:"",p_offset:page*NOTE_PAGE_SIZE,p_notebook:null,p_unfiled:false});
  const rows=error?null:decodeNoteList(data);if(!rows)return null;
  for(const row of rows.slice(0,NOTE_PAGE_SIZE)){const places=notePlaces(row.reference);if(places.length)notes.set(row.id,{...row,places});}
  if(rows.length<=NOTE_PAGE_SIZE)return answer(false);
 }
 return answer(true);
}
export async function readPersonalNote(actor:string,id:string){
 if(!noteId(id))return null;
 const supabase=await authorized(actor);if(!supabase)return null;
 const {data,error}=await supabase.rpc("my_research_notebook_note",{p_id:id});
 const note=error?null:decodeNote(data);return note&&placedNote(note);
}
/** `unknown` lists what was written as a passage but is not one; nothing was saved then. */
export async function savePersonalNote(actor:string,id:string,revision:number,values:NoteValues):Promise<{saved:NoteSummary}|{unknown:string[]}|null>{
 if(!noteId(id)||!validRevision(revision,true)||!validNote(values))return null;
 const supabase=await authorized(actor);if(!supabase)return null;
 const unknown=notPassages(values.reference);
 if(unknown.length){
  // Older screens allowed non-verse citations in this field. Keep an
  // unchanged stored value editable without accepting new invalid passages.
  // The owner-only read and exact note revision prevent stale/foreign bypass.
  if(revision===0)return {unknown};
  const {data,error}=await supabase.rpc("my_research_notebook_note",{p_id:id});
  const previous=error?null:decodeNote(data);
  if(!previous||previous.id!==id||previous.revision!==revision)return null;
  if(previous.reference!==values.reference)return {unknown};
 }
 const {data,error}=await supabase.rpc("save_my_research_note",{p_id:id,p_revision:revision,p_notebook:values.notebook_id,p_title:values.title,p_reference:values.reference,p_source:values.source,p_body:values.body});
 const saved=error?null:decodeNoteSummary(data);return saved&&{saved};
}
export async function deletePersonalNote(actor:string,id:string,revision:number){
 if(!noteId(id)||!validRevision(revision))return false;
 const supabase=await authorized(actor);if(!supabase)return false;
 const {data,error}=await supabase.rpc("delete_my_research_notebook_note",{p_id:id,p_revision:revision});
 return !error&&data===true;
}
/** Makes the notebook, or renames it when the id is known. */
export async function savePersonalNotebook(actor:string,id:string,values:NotebookValues):Promise<{id:string;title:string}|"taken"|"full"|null>{
 if(!noteId(id)||!validNotebook(values))return null;
 const supabase=await authorized(actor);if(!supabase)return null;
 const {data,error}=await supabase.rpc("save_my_research_notebook",{p_id:id,p_title:values.title.trim(),p_description:values.description.trim()});
 if(error||!data||typeof data!=="object")return null;
 const {problem,title}=data as {problem?:unknown;title?:unknown};
 return problem==="taken"||problem==="full"?problem:typeof title==="string"?{id,title}:null;
}
/** Its notes stay, in "My notes". */
export async function deletePersonalNotebook(actor:string,id:string){
 if(!noteId(id))return false;
 const supabase=await authorized(actor);if(!supabase)return false;
 const {data,error}=await supabase.rpc("delete_my_research_notebook",{p_id:id});
 return !error&&data===true;
}
