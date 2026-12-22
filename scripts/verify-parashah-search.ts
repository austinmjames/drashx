import assert from "node:assert/strict";
import { PARASHOT } from "../data/parashot";
import { findParashahMatches,parashahSearchHit } from "../lib/parashah-search";
import { TANAKH_BOOKS } from "./catalog";
assert.equal(PARASHOT.length,54);
for (const portion of PARASHOT){
 const [target]=findParashahMatches(portion.title).primary;
 assert.equal(target?.slug,portion.slug,portion.title);
 const [osis,chapter,verse]=portion.start.split(".");
 const book=TANAKH_BOOKS.find(b=>b.osis===osis)!;
 assert.equal(parashahSearchHit(target,undefined,"hebrew").href,`/read/${book.slug}/${chapter}?v=${verse}`);
 assert.equal(parashahSearchHit(target,"example","english").href,`/projects/example/commentary/${book.slug}/${chapter}?v=${verse}#verse-number-${verse}`);
}
for (const [alias,key] of [["BEREISHIT","bereshit"],["B’reishit","bereshit"],["בְּרֵאשִׁית","bereshit"],["פרשת לֶךְ־לְךָ","lech-lecha"],["Lekh Lekha","lech-lecha"],["Bemidbar","bamidbar"],["Vayiqra","vayikra"],["Hukat","chukat"],["Nitsavim","nitzavim"],["Vayakhel–Pekudei","vayakhel-pekudei"]]){
 assert.equal(findParashahMatches(alias).primary[0]?.slug,key,alias);
}
assert.equal(findParashahMatches("Noah").ambiguousExact,true);
assert.deepEqual(findParashahMatches("Noah").primary,[]);
assert.equal(findParashahMatches("Parashat Noah").primary[0]?.slug,"noach");
assert.equal(findParashahMatches("Behaa").secondary[0]?.slug,"behaalotecha");
assert.equal(findParashahMatches("Genesis 6:9").primary.length,0);
assert.equal(findParashahMatches("Bereshi nonsense").secondary.length,0);
console.log("54 Torah portions, exact opening verse, variants, pairs, and search priority passed.");
