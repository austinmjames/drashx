import {parseReference} from "./references";
import type {NotePlace} from "./research-notebook";

/** Passages named in a note's own reference, such as "Job 1:1; Gen 2:3-5". Sources that are not passages give nothing. */
export function notePlaces(reference:string):NotePlace[]{
 return reference.split(";").flatMap(part=>{
  const found=parseReference(part);
  return found&&found.chapter!==null?[{book:found.slug,chapter:found.chapter,verse:found.verseStart,end:found.verseEnd}]:[];
 });
}
