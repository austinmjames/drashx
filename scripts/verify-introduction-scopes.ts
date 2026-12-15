import assert from "node:assert/strict";
import { introductionTabs, parshahNames } from "../lib/introduction-scope";

assert.deepEqual(parshahNames("Gen",2),["Bereshit"]);
assert.deepEqual(parshahNames("Gen",6),["Bereshit","Noach"]);
assert.deepEqual(parshahNames("Matt",2),[]);
const torah=introductionTabs("Gen","Genesis",1,22,[{id:90,title:"Bereshit"},{id:92,title:"Noach"}]);
assert.deepEqual(torah.map(t=>t.label),["Project","Genesis","Chapter","Parshah"]);
assert.deepEqual(torah[3].choices.map(x=>x.key),["parashah-90","parashah-92"]);
assert.equal(torah[1].choices[0].book_id,1);
assert.equal(torah[2].choices[0].chapter_id,22);
assert.equal(introductionTabs("Matt","Matthew",5,2,[]).length,3);
console.log("Verified introduction categories and Torah portion boundaries.");
