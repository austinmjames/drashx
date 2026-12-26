import assert from "node:assert/strict";
import { commentaryWordCount } from "../lib/writing-word-count";

assert.equal(commentaryWordCount({type:"doc",content:[]}),0);
assert.equal(commentaryWordCount({type:"paragraph",content:[{type:"text",text:"wrap"},{type:"text",text:"ped"}]}),1);
assert.equal(commentaryWordCount({type:"doc",content:[
  {type:"paragraph",content:[{type:"text",text:"בְּרֵאשִׁית בָּרָא "},{type:"text",text:"{{fn:1}} "},{type:"articleReference",attrs:{articleId:4,label:"Do not count the label"}}]},
  {type:"paragraph",content:[{type:"text",text:"λόγος — test."},{type:"footnoteReference"}]},
]}),4);
console.log("Unicode prose counts honor styling boundaries and exclude reference content.");
assert.equal(commentaryWordCount({type:"doc",content:[
  {type:"heading",content:[{type:"text",text:"para"},{type:"text",text:"graph"}]},
  {type:"paragraph",content:[{type:"text",text:"first"},{type:"hardBreak"},{type:"text",text:"second"}]},
  {type:"bulletList",content:[{type:"listItem",content:[{type:"paragraph",content:[{type:"text",text:"third"}]}]}]},
]}),4);
