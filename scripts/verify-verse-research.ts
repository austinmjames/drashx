// The reader's Research tab: published people, places, events and passages for one verse (AUS-295).
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import Module from "node:module";
// `server-only` has no plain Node build.
const loader=Module as unknown as {_load:(...args:unknown[])=>unknown},load=loader._load;loader._load=function(this:unknown,...args:unknown[]){return args[0]==="server-only"?{}:load.apply(this,args);};
async function main(){
 const {verseResearch}=await import("../lib/verse-research-server");
 const samaria=verseResearch("2-kings",17,6)!;assert(samaria.entities.some(e=>e.name==="Halah"&&e.kind==="place"&&e.located));
 assert(samaria.events.some(e=>e.id==="timeline:samaria"&&e.here&&e.basis===""&&e.sources.length));
 // Events citing the verse come first; the rest of the chapter follows and is marked.
 for(const [book,chapter,verse] of [["2-kings",17,6],["genesis",12,4],["acts",15,6]] as const){const marks=verseResearch(book,chapter,verse)!.events.map(e=>e.here);assert.deepEqual(marks,[...marks].sort((a,b)=>Number(b)-Number(a)));}
 // A tradition's own dating is always named as such.
 assert(verseResearch("genesis",12,4)!.events.some(e=>e.basis==="Traditional date · Jewish"));
 const baptism=verseResearch("mark",1,9)!;assert.deepEqual(baptism.passages.filter(p=>p.kind==="parallel").map(p=>p.slug),["matthew","luke"],"not the verse itself");
 assert(baptism.passages.every(p=>p.text&&!(p.slug==="mark"&&p.chapter===1&&p.verse<=9&&p.endVerse>=9)));assert(baptism.passages.some(p=>p.kind==="reference"));
 assert(verseResearch("isaiah",40,3)!.passages.some(p=>p.kind==="quotation"&&p.slug==="matthew"));
 assert(verseResearch("1-nephi",2,4)!.events.some(e=>e.here),"works without place data still show their events");
 for(const [book,chapter,verse] of [["nowhere",1,1],["genesis",51,1],["genesis",1,0],["genesis",1,1.5],["genesis",1,301],["__proto__",1,1]] as const)assert.equal(verseResearch(book,chapter,verse),null);
 // An unsaved note behind the Research tab still asks before the reader leaves.
 const guard=readFileSync("app/components/guarded-workspace-link.tsx","utf8"),shell=readFileSync("app/projects/[slug]/commentary/[book]/[chapter]/studio-shell.tsx","utf8");
 assert.match(guard,/hasAttribute\("data-dx-kept-editors"\)/);assert.match(shell,/data-dx-kept-editors=\{research/);
 console.log("Verse research: entities, events with their basis, passages, limits PASS");
}
void main();
