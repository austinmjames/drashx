import assert from "node:assert/strict";
import { normalizeIntroDocument } from "../lib/chapter-intro-document";
const input = {type:"doc",content:[
  {type:"heading",attrs:{level:2},content:[{type:"text",text:"About this chapter"}]},
  {type:"paragraph",content:[{type:"text",text:"Study notes",marks:[{type:"bold"}]}]},
  {type:"orderedList",attrs:{listStyle:"lower-alpha",start:2},content:[{type:"listItem",content:[{type:"paragraph",content:[{type:"text",text:"Context"}]}]}]},
]};
const out=normalizeIntroDocument(JSON.stringify(input));
assert.ok(out);
assert.equal(out.body,"About this chapter\nStudy notes\nContext");
assert.equal(out.document.content?.[2].attrs?.listStyle,"lower-alpha");
assert.equal(out.document.content?.[2].attrs?.start,2);
assert.equal(normalizeIntroDocument(JSON.stringify({type:"doc",content:[{type:"paragraph"}]})),null);
assert.equal(normalizeIntroDocument(JSON.stringify({type:"doc",content:[{type:"iframe"}]})),null);
console.log("Verified chapter article headings, marks, lettered lists and validation.");
