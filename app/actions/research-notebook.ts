"use server";
import {currentUser} from "@/lib/supabase/server";
import {notePlaces} from "@/lib/note-places";
import {NOTE_PAGE_SIZE,decodeNote,decodeNoteList,decodeNoteSummary,noteId,validNote,validRevision,type LinkedNote,type NoteValues} from "@/lib/research-notebook";

async function authorized(expectedActor:string){
 const {supabase,user}=await currentUser();
 return supabase&&user&&user.id===expectedActor?supabase:null;
}
export async function listPersonalNotes(actor:string,query:string,offset:number){
 if(typeof query!=="string"||query.length>100||query.includes("\0")||!Number.isInteger(offset)||offset<0||offset>100000)return null;
 const supabase=await authorized(actor);if(!supabase)return null;
 const {data,error}=await supabase.rpc("my_research_notebook_notes",{p_query:query,p_offset:offset});
 return error?null:decodeNoteList(data);
}
/** The most recent notes that name a passage, for the reader's Notes tab. `more` when older ones were not read. */
export async function linkedPersonalNotes(actor:string):Promise<{notes:LinkedNote[];more:boolean}|null>{
 const supabase=await authorized(actor);if(!supabase)return null;
 const notes=new Map<string,LinkedNote>();
 for(let page=0;page<5;page++){
  const {data,error}=await supabase.rpc("my_research_notebook_notes",{p_query:"",p_offset:page*NOTE_PAGE_SIZE});
  const rows=error?null:decodeNoteList(data);if(!rows)return null;
  for(const row of rows.slice(0,NOTE_PAGE_SIZE)){const places=notePlaces(row.reference);if(places.length)notes.set(row.id,{...row,places});}
  if(rows.length<=NOTE_PAGE_SIZE)return {notes:[...notes.values()],more:false};
 }
 return {notes:[...notes.values()],more:true};
}
export async function readPersonalNote(actor:string,id:string){
 if(!noteId(id))return null;
 const supabase=await authorized(actor);if(!supabase)return null;
 const {data,error}=await supabase.rpc("my_research_notebook_note",{p_id:id});
 return error?null:decodeNote(data);
}
export async function savePersonalNote(actor:string,id:string,revision:number,values:NoteValues){
 if(!noteId(id)||!validRevision(revision,true)||!validNote(values))return null;
 const supabase=await authorized(actor);if(!supabase)return null;
 const {data,error}=await supabase.rpc("save_my_research_notebook_note",{p_id:id,p_revision:revision,p_notebook:values.notebook,p_title:values.title,p_reference:values.reference,p_body:values.body});
 return error?null:decodeNoteSummary(data);
}
export async function deletePersonalNote(actor:string,id:string,revision:number){
 if(!noteId(id)||!validRevision(revision))return false;
 const supabase=await authorized(actor);if(!supabase)return false;
 const {data,error}=await supabase.rpc("delete_my_research_notebook_note",{p_id:id,p_revision:revision});
 return !error&&data===true;
}
