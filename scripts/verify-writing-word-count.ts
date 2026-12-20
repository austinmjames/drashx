import assert from "node:assert/strict";
import { commentaryWordCount } from "../lib/writing-word-count";
import { parseWritingGoal, writingGoalKey, type WritingGoalScope } from "../lib/writing-goal";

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
for (const invalid of ["", "0", "-1", "1.5", "1e3", "999999", "100001", "2,000", null]) assert.equal(parseWritingGoal(invalid),null);
assert.equal(parseWritingGoal(" 25 "),25);
assert.equal(parseWritingGoal("100000"),100000);
const base = {accountId:"account:a",projectId:1,kind:"commentary"} as const;
assert.equal(new Set([base,{...base,accountId:"account:b"},{...base,projectId:2},{...base,kind:"article"}].map(scope=>writingGoalKey(scope as WritingGoalScope))).size,4);
