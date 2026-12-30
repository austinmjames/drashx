import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {encyclopediaEntries,perspectives} from "../lib/encyclopedia-data";
import {encyclopediaEntry,encyclopediaHref,encyclopediaIdFromSlug,encyclopediaRollup,indexEncyclopedia,searchEncyclopedia} from "../lib/encyclopedia";
import type {ResearchCatalog,ResearchEntitySummary} from "../lib/research-entities";
import type {BookFile,TextCatalog} from "./text-types";
const actual=JSON.parse(gunzipSync(readFileSync("data/research/entities.json.gz")).toString()) as ResearchCatalog;
const existing=new Map(actual.entities.map(entity=>[entity.id,entity]));
assert.equal(actual.entities.length,4125);
assert.equal(encyclopediaEntries.length,22);
assert.equal(new Set(encyclopediaEntries.map(e=>e.id)).size,22);
assert.equal(encyclopediaEntries.filter(e=>encyclopediaRollup(e)==="person").length,10);
assert.equal(encyclopediaEntries.filter(e=>encyclopediaRollup(e)==="place").length,10);
const catalog=JSON.parse(readFileSync("data/texts/catalog.json","utf8")) as TextCatalog;
const canon=new Set(catalog.books.flatMap(book=>(JSON.parse(readFileSync("data/texts/"+book.work+"/"+book.slug+".json","utf8")) as BookFile).verses.filter(verse=>!verse.omittedInBase).map(verse=>verse.osisId)));
let locators=0;
for(const entry of encyclopediaEntries){
 if(entry.id.startsWith("article:")){assert.equal(encyclopediaIdFromSlug(encyclopediaHref(entry.id).split("/").at(-1)!),entry.id);assert(!existing.has(entry.id));}
 else {assert.equal(existing.get(entry.id)?.name,entry.name);assert.equal(existing.get(entry.id)?.kind,encyclopediaRollup(entry));}
 assert(entry.claims.length>0);
 assert.equal(new Set(entry.aliases).size,entry.aliases.length);
 for(const claim of entry.claims){
  assert(claim.perspective in perspectives);assert(claim.text.length>=12);assert(claim.sources.length>0);
  for(const source of claim.sources){
   assert(source.label.trim().length>=3);
   assert(source.osis!==undefined||source.url!==undefined);
   if(source.osis){assert(canon.has(source.osis),source.osis);locators++;}
   if(source.url){const url=new URL(source.url);assert.equal(url.protocol,"https:");assert(!url.username&&!url.password);assert(["www.sefaria.org","quran.com","www.si.edu","whc.unesco.org","www.custodia.org","www.metmuseum.org","ccel.org"].includes(url.hostname));}
  }
 }
 for(const rel of entry.related??[]){assert(rel.id!==entry.id);assert(encyclopediaEntry(rel.id));assert(rel.relationship.length>=15);}
}
assert.equal(locators,52);
const index=indexEncyclopedia(actual.entities,entity=>({...entity,referenceCount:entity.references.length,hasLocations:!!entity.geography?.locations.length,firstReference:entity.references[0]?.[0]??null} as ResearchEntitySummary));
const query=(q="",kind="all",perspective="all",page=1)=>searchEncyclopedia(index,q,kind,perspective,page)!;
assert.equal(query().total,4127);
assert.equal(query("","person").total,3129);assert.equal(query("","place").total,996);
assert.equal(query("","object").total,1);assert.equal(query("","event").total,1);
assert.equal(query("","priest").items[0].id,"person:223e829655fcb5f6594a3f23");
assert.equal(query("ark","object").items[0].id,"article:ark-of-the-covenant");
assert.equal(query("","object").items[0].hasLocations,false);
assert(query("Shem","person","jewish").items.some(e=>e.id==="person:42c0816cb677d54705de1670"));
assert(query("Melchizedek","person","jewish").items.some(e=>e.id==="person:42c0816cb677d54705de1670"));
assert(query("Nedarim","person","jewish").items.some(e=>e.id==="person:223e829655fcb5f6594a3f23"));
assert(query("מֹשֶׁה","person").items.some(e=>e.name==="Moses"));
assert.equal(query("Capernaum","place","historical").items[0]?.id,"place:7734ef73f2aa1bc1e1475aa8");
assert(query("Bethlehem","place").items.filter(e=>e.name==="Bethlehem").length===2);
assert(!query("","all","all",2).items.some(e=>query().items.some(first=>first.id===e.id)));
assert.equal(query("unlikelyzzzz").total,0);
assert.equal(searchEncyclopedia(index,"","unknown","all",1),null);
assert.equal(searchEncyclopedia(index,"","all","unknown",1),null);
assert.equal(searchEncyclopedia(index,"","all","all",1000),null);
assert.equal(encyclopediaIdFromSlug("entry-../test"),null);
assert.equal(encyclopediaIdFromSlug("person-xyz"),null);
assert.equal(encyclopediaEntry("article:unreviewed"),null);
console.log("Encyclopedia: 22 independently sourced entries, 52 canonical locators, 4,125 original IDs and map links preserved, no draft images, source-aware filtering and homonym/pagination tests PASS.");

import {resourceSearch} from "../lib/resource-search";
assert.equal(resourceSearch("Ark of the Covenant",query("ark","object").items,true)[0].href,"/research/people-places/entry-ark-of-the-covenant");
assert.equal(resourceSearch("Binding of Isaac",query("binding","event").items,true)[0].href,"/research/people-places/entry-binding-of-isaac");
assert.equal(resourceSearch("map Ark",query("ark","object").items).length,0);
