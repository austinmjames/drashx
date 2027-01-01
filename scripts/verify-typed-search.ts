import { DXT_EXACT_REVIEWED_BOOKS } from "../data/dxt-exact-reviewed-books";
import assert from "node:assert/strict";
import { readerNaming, hebrewBibleName, readerBookName } from "../lib/reader-names";
import { searchPublicVerseText, searchPublicVersePage, findCatalogBook } from "../lib/scripture";
import { parseScriptureSearchFilter, scripturePageSize } from "../lib/scripture-search";
import { parseReference } from "../lib/references";
import { rankSearch, type SearchHit } from "../lib/site-search";
import { submittedTags, withTags } from "../lib/entry-tags";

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

const filter={corpus:"all" as const,book:"",page:1};
for(const [marked,plain,first] of [["בְּרֵאשִׁית","בראשית","genesis"],["λόγος","λογος","matthew"]]){
  const result=searchPublicVersePage(marked,filter);
  assert(result.total>0);
  assert.deepEqual(result,searchPublicVersePage(plain,filter));
  assert.deepEqual(result,searchPublicVersePage(marked.normalize("NFD"),filter));
  assert.equal(result.results[0]?.book,first);
  assert(result.results.every(row=>row.detail.length>0));
}
const firstPage=searchPublicVersePage("mercy",filter),nextPage=searchPublicVersePage("mercy",{...filter,page:2});
assert(firstPage.total>scripturePageSize*2);
assert.equal(firstPage.total,nextPage.total);
assert.equal(firstPage.results.length,scripturePageSize);
assert.equal(nextPage.results.length,scripturePageSize);
assert(!firstPage.results.some(first=>nextPage.results.some(next=>first.book===next.book&&first.chapter===next.chapter&&first.verse===next.verse)));
assert.deepEqual(firstPage.results.slice(0,4).map(({book,chapter,verse})=>[book,chapter,verse]),searchPublicVerseText("mercy").map(({book,chapter,verse})=>[book,chapter,verse]));
const nt=searchPublicVersePage("mercy",{...filter,corpus:"nt"});
const tanakh=searchPublicVersePage("mercy",{...filter,corpus:"tanakh"});
const bom=searchPublicVersePage("mercy",{...filter,corpus:"book-of-mormon"});
const quran=searchPublicVersePage("mercy",{...filter,corpus:"quran"});
assert(nt.total>0&&tanakh.total>0&&bom.total>0&&quran.total>0&&nt.total+tanakh.total+bom.total+quran.total+DXT_EXACT_REVIEWED_BOOKS.reduce((n,work)=>n+searchPublicVersePage("mercy",{...filter,corpus:work.id}).total,0)===firstPage.total);
assert(quran.results.every(row=>findCatalogBook(row.book)?.work==="quran"));
const arMarked=searchPublicVersePage("بِسْمِ",{...filter,corpus:"quran"});
assert(arMarked.total>0);
assert.deepEqual(arMarked,searchPublicVersePage("بسم",{...filter,corpus:"quran"}));
const book=searchPublicVersePage("mercy",{...filter,book:"psalms"});
assert(book.total>0&&book.results.every(row=>row.book==="psalms"));
assert.equal(searchPublicVersePage("mercy",{...filter,page:2000}).results.length,0);
assert.equal(searchPublicVersePage("12345",filter).total,0);
assert.equal(searchPublicVersePage("not-a-corpus-match-zzzz",filter).total,0);
assert.equal(parseScriptureSearchFilter({...filter,page:0}),null);
assert.equal(parseScriptureSearchFilter({...filter,page:1.5}),null);
assert.equal(parseScriptureSearchFilter({...filter,page:2001}),null);
assert.equal(parseScriptureSearchFilter({...filter,book:"../private"}),null);
assert.deepEqual(parseScriptureSearchFilter(filter),filter);
console.log("Full Scripture Unicode parity, stable ordering and filtered counts/pagination PASS");

import {resourceSearch,resourceEntityQuery} from "../lib/resource-search";
import type {ResearchEntitySummary} from "../lib/research-entities";
const sample:ResearchEntitySummary={id:"place:e8580642996e05d0e06de50b",kind:"place",name:"Jerusalem",aliases:["Yerushalayim"],forms:[{lang:"he",text:"יְרוּשָׁלַיִם"}],description:"Ancient city",region:null,sourceType:null,referenceCount:700,hasLocations:true,firstReference:"Gen.14.18"};
assert.equal(resourceSearch("Yerushalayim",[sample])[0]?.href,"/research/people-places/place-e8580642996e05d0e06de50b");
assert.equal(resourceSearch("map Jerusalem",[sample])[0]?.href,"/research/maps?place=place-e8580642996e05d0e06de50b");
assert.equal(resourceEntityQuery("MAP Jerusalem"),"Jerusalem");
assert.equal(resourceSearch("H7225",[])[0]?.href,"/search/concordance?id=H7225");
assert.match(resourceSearch("Fall of Samaria",[])[0]?.href??"",/timeline#timeline-samaria$/);
assert.equal(resourceSearch("not-found-xyz",[]).length,0);
assert.equal(resourceSearch("resources",[])[0]?.href,"/research/resources");
const verseHits=Array.from({length:4},(_,i):SearchHit=>({kind:"verse",title:"Verse "+i,href:"/read/genesis/"+(i+1)}));
const resource=resourceSearch("Jerusalem",[sample],true)[0]!;
assert.equal(rankSearch([...verseHits,resource],"all",true)[3]?.kind,"resource");
assert.deepEqual(rankSearch([...verseHits,resource],"all"),verseHits);
assert.equal(rankSearch([...verseHits,resource],"resource").length,1);
console.log("Resources: alias, map, exact timeline anchor, Strong’s, result limit and passage priority PASS");

// Project tags (#262): a tag search lists its entries only, and more than four of them.
{
  const tagged = [{ kind: "users" as const, title: "P", href: "/p" }, ...Array.from({ length: 24 }, (_, index) => ({ kind: index % 2 ? "article" as const : "commentary" as const, title: "T", href: `/t${index}`, tag: "Creation" }))];
  const found = rankSearch(tagged, "tag");
  assert.equal(found.length, 20);
  assert(found.every(hit => hit.kind !== "users"));
  assert.deepEqual(withTags(["Light"], " light , day   one,,אור, DAY ONE"), ["Light", "day one", "אור"]);
  assert.equal(withTags(Array.from({ length: 20 }, (_, index) => `t${index}`), "more").length, 20);
  assert.equal(submittedTags(null), null);
  assert.deepEqual(submittedTags('["Light"]'), ["Light"]);
  for (const bad of ["{", '"Light"', "[1]", '[" Light"]', '["a,b"]', JSON.stringify(["x".repeat(41)])]) assert.equal(submittedTags(bad), undefined, bad);
}
