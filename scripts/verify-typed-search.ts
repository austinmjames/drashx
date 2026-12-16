import assert from "node:assert/strict";
import { readerNaming, hebrewBibleName, readerBookName } from "../lib/reader-names";
import { searchPublicVerseText } from "../lib/scripture";
import { parseReference } from "../lib/references";
import { rankSearch, type SearchHit } from "../lib/site-search";

assert.equal(readerNaming("Judaism","Christian"),"jewish");
assert.equal(readerNaming("Christianity","Jewish"),"christian");
assert.equal(readerNaming(null,"Protestant"),"christian");
assert.equal(readerNaming("Islam","Jewish"),"neutral");
assert.equal(readerNaming("","Jewish"),"neutral");
assert.equal(hebrewBibleName("jewish"),"Tanakh");
assert.equal(hebrewBibleName("christian"),"Old Testament");
assert.equal(hebrewBibleName("neutral"),"Hebrew Bible");
assert.equal(readerBookName("jewish","genesis","Genesis"),"Bereishit");
assert.equal(readerBookName("christian","genesis","Genesis"),"Genesis");
assert.equal(readerBookName("jewish","matthew","Matthew"),"Matthew");
assert.equal(parseReference("Bereishit 1:1")?.slug,"genesis");
assert.equal(parseReference("Genesis 1:1")?.slug,"genesis");
assert.equal(searchPublicVerseText("In the beginning")[0]?.book,"genesis");
assert.equal(searchPublicVerseText("בְּרֵאשִׁית")[0]?.book,"genesis");
assert.equal(searchPublicVerseText("mercy").length,4);
const items:SearchHit[] = [
  {kind:"users",title:"A",href:"/a"}, {kind:"article",title:"B",href:"/b"},
  {kind:"commentary",title:"C",href:"/c"}, {kind:"verse",title:"D",href:"/d"},
  {kind:"verse",title:"D duplicate",href:"/d"}, {kind:"users",title:"E",href:"/e"},
];
assert.deepEqual(rankSearch(items,"all").map(item=>item.title),["D","B","C","A"]);
assert.deepEqual(rankSearch(items,"users").map(item=>item.title),["A","E"]);
console.log("Religion naming, Hebrew/English text matching, result rank, duplicate suppression and limits verified.");
