import assert from "node:assert/strict";
import {appendDxtPrintFootnotes,decodeCanonicalDxtChapter} from "../lib/project-dxt-base";

const expected=[{id:1,osis_id:"Gen.1.1"},{id:2,osis_id:"Gen.1.2"}];
const note={id:"note1",ordinal:1,label:"a",title:"Source title",anchor:"word in the supplied edition",sourceId:null,type:"historical-context",body:"Original source note.",sources:["Historical witness"]};
const raw={chapterId:9,editionSlug:"dxt-2026",verses:[
  {verseId:1,osisId:"Gen.1.1",sourceUnitKey:"dxt-unit-1",sourceRef:"Genesis 1:1",body:"DXT wording one",notes:[note]},
  {verseId:2,osisId:"Gen.1.2",sourceUnitKey:"dxt-unit-2",sourceRef:"Genesis 1:2",body:"DXT wording two",notes:[]}
]};
const valid=decodeCanonicalDxtChapter(raw,9,expected);
assert(valid);assert.equal(valid.verses[0].body,"DXT wording one");assert.deepEqual(valid.verses[0].notes,[note]);
for(const invalid of [
  null,{...raw,chapterId:8},{...raw,editionSlug:"standard"},
  {...raw,verses:raw.verses.slice(0,1)},
  {...raw,verses:[raw.verses[0],raw.verses[0]]},
  {...raw,verses:[raw.verses[0],{...raw.verses[1],osisId:"Gen.1.3"}]},
  {...raw,verses:[raw.verses[0],{...raw.verses[1],sourceUnitKey:"dxt-unit-1"}]},
  {...raw,verses:[{...raw.verses[0],notes:[{...note,ordinal:2}]},raw.verses[1]]},
  {...raw,verses:[{...raw.verses[0],body:""},raw.verses[1]]}
])assert.equal(decodeCanonicalDxtChapter(invalid,9,expected),null);
const projectNotes=[{sort_order:1,body:"Project note"},{sort_order:3,body:"Another project note"}];
const print=appendDxtPrintFootnotes("Edited wording{{fn:1}}{{fn:3}}",projectNotes,valid.verses[0]);
assert.equal(print.body,"Edited wording{{fn:1}}{{fn:3}}{{fn:4}}");
assert.equal(print.notes[2].sort_order,4);
assert(print.notes[2].body.includes("DXT 2026 · Genesis 1:1"));
assert(print.notes[2].body.includes("Source edition anchor: word in the supplied edition"));
assert(print.notes[2].body.includes("Original source note."));
assert.deepEqual(projectNotes,[{sort_order:1,body:"Project note"},{sort_order:3,body:"Another project note"}]);
console.log("Verified exact canonical DXT membership and source footnote decoding, fail-closed gaps/duplicates, separate lossless print apparatus.");
