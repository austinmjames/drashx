import assert from "node:assert/strict";
import {parsePhotoNotes,photoNoteCanonicalLabel,PHOTO_NOTE_LIMITS,PHOTO_NOTE_EXTRACTION_PROMPT} from "../lib/photo-note-parser";
import type {ImportVerse} from "../lib/project-import-csv";
const catalog:ImportVerse[]=[
 ...Array.from({length:5},(_,i)=>({book:"Gen",chapter:1,verse:i+1,id:100+i})),
 {book:"Gen",chapter:2,verse:1,id:200},
 {book:"Exod",chapter:20,verse:2,id:300},
 {book:"Exod",chapter:20,verse:3,id:301},
 {book:"Exod",chapter:20,verse:4,id:302},
 {book:"Ps",chapter:3,verse:1,id:400},{book:"Ps",chapter:3,verse:2,id:401},{book:"Ps",chapter:3,verse:3,id:402}
];
const preview=(input:string,numbering:"english"|"hebrew"="hebrew",scope=catalog)=>{
 const p=parsePhotoNotes(input,numbering,scope);assert(p.ok);return p.rows;
};
const original="בְּרֵאשִׁית — λόγος";
const rows=preview(`# Notes\n- **Gen 1:1** — ${original}\n2. Genesis 1:1-3: Longer note\n• Gen 1:1 | Another note\n[Gen 1:2] – <script>alert(1)</script>\nUnknown 3:4 — uncertain\nGen 1:9 — Missing verse\nGen 1:3-1 — Reversed\nGen 1:3-2:1 — Cross chapter\nGen 1:2a — Suffix\nGen 1:3 — [unclear]\nGen 1:4 — {{fn:1}}\n8. Gen 1:5\n- I think this is the note\n- Another note without address\n[unanchored] — unknown\n`);
assert.equal(rows[0].status,"needs-review");
assert.equal(rows[1].body,original);assert.equal(rows[1].canonical?.start.id,100);
assert.equal(rows[2].canonical?.end?.id,102);assert.equal(rows[2].status,"candidate");
assert.equal(rows[3].canonical?.start.id,100);assert.equal(rows[4].body,"<script>alert(1)</script>");
assert(rows[5].reasons.includes("malformed-reference"));assert(rows[6].reasons.includes("outside-catalog"));
assert(rows[7].reasons.includes("malformed-reference"));assert(rows[8].reasons.includes("malformed-reference"));
assert(rows[9].reasons.includes("malformed-reference"));
assert(rows[10].reasons.includes("unresolved-transcription"));assert(rows[11].reasons.includes("unresolved-footnote"));
assert(rows[12].reasons.includes("inherited-heading"));assert.equal(rows[12].lineEnd,14);
assert(rows[13].reasons.includes("missing-reference"));assert(rows[14].reasons.includes("unresolved-transcription"));
assert.equal(photoNoteCanonicalLabel(rows[2]),"Genesis 1:1-3");
const fenced=preview("\n```markdown\n- Gen 1:1 — hello\n```\n");
assert.equal(fenced.length,1);assert.equal(fenced[0].lineStart,3);
assert.equal(preview("Gen 1:1 — x","hebrew",[])[0].canonical,null);
assert.equal(preview("Gen 1:1-3 — x","hebrew",catalog.filter(x=>x.id!==101))[0].canonical,null);
assert.equal(preview("Gen 1:1 — x","hebrew",[...catalog,catalog[0]])[0].canonical,null);
assert.equal(preview("Hebrew: Ps 3:2 — x","english")[0].canonical?.start.id,401);
assert.equal(preview("English: Ps 3:1 — x","hebrew")[0].canonical?.start.id,401);
assert.equal(preview("Gen 1:1-300 — x")[0].reasons[0],"ambiguous-range");
assert.equal(preview("Gen 1:1: 2 distinct words")[0].body,"2 distinct words");
assert.equal(preview("Gen 1:1 — 2 distinct words")[0].status,"needs-review"); // could be a range
assert.equal(preview("Gen 1:1 —")[0].status,"needs-review");
assert(preview("Gen 1:1 – 2 — more")[0].reasons.includes("ambiguous-range"));
assert.equal(preview("Gen 1:1 — "+"a".repeat(PHOTO_NOTE_LIMITS.body+1))[0].reasons[0],"body-too-long");
assert.deepEqual(parsePhotoNotes("a".repeat(PHOTO_NOTE_LIMITS.codePoints+1),"hebrew",catalog),{ok:false,error:"too-large"});
assert.deepEqual(parsePhotoNotes("\n".repeat(PHOTO_NOTE_LIMITS.lines),"hebrew",catalog),{ok:false,error:"too-many-lines"});
assert.deepEqual(parsePhotoNotes("unanchored\n".repeat(PHOTO_NOTE_LIMITS.rows+1),"hebrew",catalog),{ok:false,error:"too-many-rows"});
assert.match(PHOTO_NOTE_EXTRACTION_PROMPT,/Do not add commentary/);
assert.match(PHOTO_NOTE_EXTRACTION_PROMPT,/review the transcription before importing/);
console.log("Local photo-to-notes parser: Markdown, original Unicode, exact scoped range, ambiguous/unclear lines, payload and review gates PASS");
