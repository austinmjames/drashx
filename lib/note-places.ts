import {parseReference} from "./references";
import type {NotePlace} from "./research-notebook";

/** Passages named in a note's own reference, such as "Job 1:1; Gen 2:3-5". Sources that are not passages give nothing. */
export function notePlaces(reference:string):NotePlace[]{
 return reference.split(";").flatMap(part=>{
  const found=parseReference(part);
  return found&&found.chapter!==null?[{book:found.slug,chapter:found.chapter,verse:found.verseStart,end:found.verseEnd}]:[];
 });
}
/** Parts of a passage field that are not passages. */
export const notPassages=(reference:string):string[]=>reference.split(";").map(part=>part.trim()).filter(part=>part&&!parseReference(part));
/** Notes written before a source had its own field kept it with the passage. Open them with each in its place. */
export function placedNote<T extends {reference:string;source:string}>(note:T):T{
 const other=note.source?[]:notPassages(note.reference);
 if(!other.length)return note;
 return {...note,source:other.join("; "),reference:note.reference.split(";").map(part=>part.trim()).filter(part=>part&&!other.includes(part)).join("; ")};
}
