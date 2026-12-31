import assert from "node:assert/strict";
import {decodeNote,decodeNoteList,decodeShelf,validNote,validNotebook,noteLimits,newNote,noteChanged,finishedNote,noteNearness} from "../lib/research-notebook";
import {notPassages,notePlaces,placedNote} from "../lib/note-places";
import {readerBookName} from "../lib/reader-names";
import {quranSurahsByOsis} from "../lib/quran-reference";
import {ALL_BOOKS} from "./catalog";
import {analyticsPage} from "../lib/analytics-tag";
import {nonIndexableRoutes} from "../lib/indexing-routes";
const value={notebook_id:null,title:"Background",reference:"Job 1:1",source:"Rashi on Job",body:"בְּרֵאשִׁית Ἐν ἀρχῇ"};
const row={...value,notebook:"My notes",id:"16100000-0000-4000-8000-000000000101",revision:1,updated_at:"2026-12-28T19:00:00Z",user_id:"another id"};
assert(validNote(value));assert(!validNote({...value,title:"  "}));assert(!validNote({...value,body:"\0"}));assert(!validNote({...value,body:"a".repeat(noteLimits.body+1)}));
assert.equal(decodeNote(row)?.body,value.body);assert.equal(decodeNote({...row,revision:0}),null);
const summary=decodeNoteList([row]);assert(summary&&!("body" in summary[0])&&!("user_id" in summary[0]));
assert.equal(decodeNoteList(Array(32).fill(row)),null);assert.equal(decodeNoteList([null]),null);
const container={id:row.id,title:"Job",description:"",notes:2};
assert(validNote({...value,notebook_id:row.id}));assert(!validNote({...value,notebook_id:"Job"}));assert(!validNote({...value,source:"a".repeat(noteLimits.source+1)}));assert(!validNotebook({title:" ",description:""}));
// A notebook is a container: nothing about passages or sources gets through (AUS-300).
assert.deepEqual(decodeShelf({unfiled:1,notebooks:[{...container,reference:"Job 1:1",source:"x"}]}),{unfiled:1,notebooks:[container]});assert.equal(decodeShelf({unfiled:1,notebooks:[{...container,id:"x"}]}),null);assert.equal(decodeShelf(null),null);
// Older notes kept a source with the passage. Each opens in its own field, and nothing is dropped.
assert.deepEqual(notPassages("Job 1:1; Graetz, volume 6; Gen 2:3-5"),["Graetz, volume 6"]);assert.deepEqual(notPassages(""),[]);assert.deepEqual(notPassages("Job"),[]);
assert.deepEqual(placedNote({reference:"Job 1:1; Graetz, volume 6",source:""}),{reference:"Job 1:1",source:"Graetz, volume 6"});assert.deepEqual(placedNote({reference:"Graetz",source:"Rashi"}),{reference:"Graetz",source:"Rashi"});assert.deepEqual(placedNote({reference:"Gen 2:3; Job 1:1",source:""}),{reference:"Gen 2:3; Job 1:1",source:""});
assert.equal(analyticsPage("/account/notebooks"),null);assert(nonIndexableRoutes.includes("/account"));
const surah=(osis:string)=>quranSurahsByOsis.get(osis)?.number??1;
// Notes find their verse by the passage written on them, in the names the reader shows (AUS-296).
for(const book of ALL_BOOKS)for(const naming of ["neutral","jewish","christian"] as const){
 const chapter=surah(book.osis),label=`${readerBookName(naming,book.slug,book.title)} ${chapter}:1`;
 assert.deepEqual(notePlaces(label).map(at=>[at.book,at.chapter,at.verse]),[[book.slug,chapter,1]],label+" "+book.osis);
}
const job={book:"job",chapter:1,verse:4};
assert.equal(noteNearness(notePlaces("Job 1:4"),job),2);assert.equal(noteNearness(notePlaces("Gen 2:3; Job 1:3-5"),job),2);assert.equal(noteNearness(notePlaces("Job 1:40"),job),1);assert.equal(noteNearness(notePlaces("Job 1"),job),1);assert.equal(noteNearness(notePlaces("Job 2:4"),job),0);
assert.deepEqual(notePlaces("Graetz, volume 6"),[]);assert.deepEqual(notePlaces(""),[]);
const draft=newNote({reference:"Job 1:4"});assert(!noteChanged(draft));assert(noteChanged({...draft,values:{...draft.values,body:"x"}}));
assert.equal(finishedNote({...draft.values,body:"\n  First line\nSecond"}).title,"First line");assert.equal(finishedNote({...draft.values,title:"Mine",body:"x"}).title,"Mine");assert.equal([...finishedNote({...draft.values,body:"א".repeat(200)}).title].length,80);assert(!validNote(finishedNote(draft.values)));
console.log("Private notebook validation, allowlisted summary and analytics/index exclusion pass.");
