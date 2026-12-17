import assert from "node:assert/strict";
import { rankSearch, resolveSearchQuery } from "../lib/site-search";

assert.deepEqual(resolveSearchQuery(" @rachel ", "all"), {query:"rachel",type:"users",peopleShortcut:true});
assert.deepEqual(resolveSearchQuery("@Rachel Cohen", "users"), {query:"Rachel Cohen",type:"users",peopleShortcut:true});
assert.deepEqual(resolveSearchQuery("@", "all"), {query:"",type:"users",peopleShortcut:true});
assert.deepEqual(resolveSearchQuery("Matthew 1", "all"), {query:"Matthew 1",type:"all",peopleShortcut:false});
assert.deepEqual(resolveSearchQuery("@excerpt", "article"), {query:"@excerpt",type:"article",peopleShortcut:false});
const hits = [
  {kind:"verse" as const,title:"A verse",href:"/read/matthew/1"},
  {kind:"users" as const,title:"Rachel Cohen",href:"/people/rachel"},
];
assert.deepEqual(rankSearch(hits,resolveSearchQuery("@rachel","all").type),[hits[1]]);
assert.deepEqual(rankSearch(hits,resolveSearchQuery("Matthew","all").type),hits);
console.log("People shortcut and ordinary result ranking passed.");
