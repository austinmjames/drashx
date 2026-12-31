import "./verify-article-reference-check";
import "./verify-article-reference-print";
import assert from "node:assert/strict";
import { inspectIntroDocument, normalizeIntroDocument } from "../lib/chapter-intro-document";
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

// Tables (#284): whole, bounded, headings only in the first row, and cell text counts like any other.
const cell=(type:string,...lines:string[])=>({type,attrs:{colspan:1,rowspan:1,colwidth:null},content:lines.map(text=>({type:"paragraph",...(text?{content:[{type:"text",text}]}:{})}))});
const row=(type:string,...cells:string[])=>({type:"tableRow",content:cells.map(text=>cell(type,text))});
const table=(...content:unknown[])=>JSON.stringify({type:"doc",content:[{type:"table",content}]});
const good=inspectIntroDocument(table(row("tableHeader","Word","מילה"),row("tableCell","λόγος","")));
assert(good.ok);assert.equal(good.body,"Word\nמילה\nλόγος");assert.equal(good.count,15);
assert.equal(JSON.stringify(good.document).includes("colspan"),false);
const stray=normalizeIntroDocument(table(row("tableCell","a"),row("tableHeader","b")))!.document.content![0].content!;
assert.deepEqual(stray.map(r=>r.content![0].type),["tableCell","tableCell"]);
assert.deepEqual(normalizeIntroDocument(table({type:"tableRow",content:[cell("tableHeader","a"),cell("tableCell","b")]}))!.document.content![0].content![0].content!.map(c=>c.type),["tableHeader","tableHeader"]);
assert(normalizeIntroDocument(table(...Array.from({length:50},()=>row("tableCell",..."abcdefgh")))));
for(const bad of [table(),table({type:"tableRow"}),table(row("tableCell","a","b"),row("tableCell","c")),table(row("tableCell",..."abcdefghi")),table(...Array.from({length:51},()=>row("tableCell","a"))),
  table({type:"tableRow",content:[{type:"tableCell",content:[{type:"bulletList",content:[{type:"listItem",content:[{type:"paragraph"}]}]}]}]}),
  JSON.stringify({type:"doc",content:[{type:"bulletList",content:[{type:"listItem",content:[{type:"paragraph"},JSON.parse(table(row("tableCell","a"))).content[0]]}]}]})])assert.equal(normalizeIntroDocument(bad),null);
// #285: a reference to another article counts as the words it shows, and carries nothing else.
const cites=(attrs:unknown,extra={})=>JSON.stringify({type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"See "},{type:"articleReference",attrs,...extra}]}]});
const cited=inspectIntroDocument(cites({articleId:7,label:" Creation overview ",href:"https://example.org"}));
assert(cited.ok);assert.equal(cited.body,"See Creation overview");
assert.deepEqual(cited.document.content![0].content![1],{type:"articleReference",attrs:{articleId:7,label:"Creation overview"}});
assert.deepEqual(normalizeIntroDocument(JSON.stringify(cited.document))!.document,cited.document);
for(const bad of [undefined,{},{articleId:"7",label:"a"},{articleId:0,label:"a"},{articleId:7,label:" "}])assert.equal(normalizeIntroDocument(cites(bad)),null);
console.log("Verified chapter article headings, marks, lettered lists and validation.");
