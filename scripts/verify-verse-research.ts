// The reader's Research tab: published people, places, events and passages for one verse (AUS-295).
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import Module from "node:module";
// `server-only` has no plain Node build.
const loader=Module as unknown as {_load:(...args:unknown[])=>unknown},load=loader._load;loader._load=function(this:unknown,...args:unknown[]){return args[0]==="server-only"?{}:load.apply(this,args);};
async function main(){
 const {verseResearch,chapterPlaces,eventsAround}=await import("../lib/verse-research-server");
 const {isPublicResearchRead,passageSources}=await import("../lib/verse-research");
 const {researchCollection}=await import("../lib/related-passage-collection"),{NT_BOOKS}=await import("./catalog");
 for(const path of ["/api/research/verse","/api/research/places","/api/research/events","/api/research/timeline","/api/research/map-places"]){assert(isPublicResearchRead(path,"GET",false));assert(isPublicResearchRead(path,"HEAD",false));assert(!isPublicResearchRead(path,"GET",true));assert(!isPublicResearchRead(path,"POST",false));assert(!isPublicResearchRead(path+"/private","GET",false));}
 assert(!isPublicResearchRead("/api/project-backup","GET",false));
 assert.ok(passageSources.reference.label.includes("CC BY 4.0"));assert.ok(passageSources.parallel.label.includes("public domain"));assert.ok(passageSources.quotation.label.includes("public domain"));
 const samaria=verseResearch("2-kings",17,6)!;assert(samaria.entities.some(e=>e.name==="Halah"&&e.kind==="place"&&e.located));
 assert(samaria.events.some(e=>e.id==="timeline:samaria"&&e.here&&e.basis===""&&e.sources.length));
 // Events citing the verse come first; the rest of the chapter follows and is marked.
 for(const [book,chapter,verse] of [["2-kings",17,6],["genesis",12,4],["acts",15,6]] as const){const marks=verseResearch(book,chapter,verse)!.events.map(e=>e.here);assert.deepEqual(marks,[...marks].sort((a,b)=>Number(b)-Number(a)));}
 // A tradition's own dating is always named as such.
 assert(verseResearch("genesis",12,4)!.events.some(e=>e.basis==="Traditional date · Jewish"));
 const baptism=verseResearch("mark",1,9)!;assert.deepEqual(baptism.passages.filter(p=>p.kind==="parallel").map(p=>p.slug),["matthew","luke"],"not the verse itself");
 assert(baptism.passages.every(p=>p.text&&!(p.slug==="mark"&&p.chapter===1&&p.verse<=9&&p.endVerse>=9)));assert(baptism.passages.some(p=>p.kind==="reference"));
 const isaiah=(collection?:Parameters<typeof verseResearch>[3])=>verseResearch("isaiah",40,3,collection)!.passages,nt=new Set(NT_BOOKS.map(b=>b.slug)),inNt=(p:{slug:string})=>nt.has(p.slug);
 assert(isaiah("bible").some(p=>p.kind==="quotation"&&p.slug==="matthew"));
 // A religion's own scriptures only (AUS-301): nothing leaks in, and a Tanakh verse alone never brings up the New Testament.
 for(const only of ["tanakh",null,undefined] as const){const found=isaiah(only);assert(found.length&&!found.some(inNt),String(only));}
 assert.deepEqual(isaiah("quran"),[]);assert(isaiah("latter-day-saint").some(inNt));
 assert(verseResearch("matthew",3,3)!.passages.some(p=>p.slug==="isaiah"));assert(!verseResearch("matthew",3,3,"tanakh")!.passages.some(inNt));
 assert.equal(researchCollection(""),undefined);assert.equal(researchCollection("Jewish"),"tanakh");assert.equal(researchCollection("Christian"),"bible");assert.equal(researchCollection("Islamic"),"quran");
 assert(verseResearch("1-nephi",2,4)!.events.some(e=>e.here),"works without place data still show their events");
 for(const [book,chapter,verse] of [["nowhere",1,1],["genesis",51,1],["genesis",1,0],["genesis",1,1.5],["genesis",1,32],["genesis",1,300],["genesis",1,301],["__proto__",1,1]] as const)assert.equal(verseResearch(book,chapter,verse),null);
 // Events follow the religion too (#695): shared history stays, and a belief only another religion holds is left out unless asked for.
 const titles=(collection?:Parameters<typeof verseResearch>[3],book="genesis",chapter=1,verse=5)=>verseResearch(book,chapter,verse,collection)!.events.map(e=>e.title);
 assert.deepEqual(titles("all"),titles());for(const title of ["Creation","Council in heaven"])assert(titles().includes(title),title);
 assert.deepEqual([titles("bible"),titles("tanakh"),titles("latter-day-saint"),titles("quran")],[[],["Creation"],["Council in heaven"],[]]);
 assert(titles("tanakh","proverbs",8,22).includes("Seven things before the world"));assert(!titles("bible","proverbs",8,22).includes("Seven things before the world"));
 assert(titles("bible","genesis",11,26).includes("Birth of Abraham"),"Tanakh history belongs to Christian projects");assert(titles("bible","2-kings",17,6).length>1);
 assert(titles("bible","mark",16,6).includes("Jesus rises from the dead"));assert(titles("latter-day-saint","mark",16,6).includes("Jesus rises from the dead"));assert(!titles("quran","mark",16,6).includes("Jesus rises from the dead"));
 {const pages=[...Array(12)].reduce<{id:string,bases:string[]}>(now=>{const next=eventsAround(now.id,"after","tanakh");return next?.events.length?{id:next.events.at(-1)!.id,bases:[...now.bases,...next.events.map(e=>e.basis)]}:now;},{id:eventsAround("timeline:samaria","both","tanakh")!.events.at(-1)!.id,bases:[]});
  assert(pages.bases.length>100&&pages.bases.every(basis=>!basis||basis.includes("Jewish")),"the timeline around an event keeps to the religion");}
 // The map over the text: this chapter's places with their verses and points (AUS-298).
 const kings=chapterPlaces("2-kings",17)!.places,halah=kings.find(p=>p.name==="Halah")!;assert(halah.verses.includes(6)&&halah.points.length);assert(kings.every(p=>p.verses.length&&p.points.length&&p.verses.every((v,i)=>!i||v>p.verses[i-1])));
 assert.deepEqual(kings.map(p=>p.verses[0]),kings.map(p=>p.verses[0]).sort((a,b)=>a-b));assert.equal(chapterPlaces("genesis",51),null);assert.equal(chapterPlaces("nowhere",1),null);assert.deepEqual(chapterPlaces("1-nephi",2)!.places,[]);
 // The timeline over the text: neighbors in order, no gap and no repeat between parts.
 const around=eventsAround("timeline:samaria","both")!,ids=around.events.map(e=>e.id);assert(ids.includes("timeline:samaria")&&around.earlier&&around.later&&ids.length<=31);
 const before=eventsAround(ids[0],"before")!,after=eventsAround(ids.at(-1)!,"after")!;assert(before.events.length&&after.events.length);assert.equal(new Set([...before.events,...around.events,...after.events].map(e=>e.id)).size,before.events.length+ids.length+after.events.length);
 assert.equal(eventsAround(before.events.at(-1)!.id,"after")!.events[0].id,ids[0]);assert(around.events.some(e=>e.basis.startsWith("Traditional date")),"whose dating it is stays visible");
 assert.equal(eventsAround("nothing","both"),null);assert(verseResearch("2-kings",17,6)!.events.filter(e=>e.dated).every(e=>eventsAround(e.id,"both")));
// An event whose year is unknown has neighbors too, and says so.
{const around=eventsAround("event:bava-ben-buta-and-herod","both")!,at=around.events.findIndex(e=>e.id==="event:bava-ben-buta-and-herod");assert.equal(around.events[at].date,"Unknown");assert(around.events.slice(0,at).some(e=>e.title==="Herod keeps his crown"));assert(around.events.slice(at+1).some(e=>e.title==="Herod rebuilds the Temple"));assert(around.events.every(e=>e.title&&e.date));}
 // An unsaved note behind the Research tab still asks before the reader leaves.
 const guard=readFileSync("app/components/guarded-workspace-link.tsx","utf8"),shell=readFileSync("app/projects/[slug]/commentary/[book]/[chapter]/studio-shell.tsx","utf8");
 assert.match(guard,/hasAttribute\("data-dx-kept-editors"\)/);assert.match(shell,/data-dx-kept-editors=\{beside/);
 // Long reader sessions retain a bounded recent cache, dedupe pending lookups,
 // and recover failed requests without caching error responses.
 const {keptFetch}=await import("../lib/kept-fetch");
 const actualFetch=globalThis.fetch;let calls=0,fail=false;
 try{
  globalThis.fetch=async(input,init)=>{assert.equal(init?.credentials,"omit");assert.equal(init?.referrerPolicy,"no-referrer");calls++;await Promise.resolve();return fail?new Response(null,{status:503}):Response.json({href:String(input)});};
  await Promise.all([keptFetch("/local-fixture/0"),keptFetch("/local-fixture/0")]);assert.equal(calls,1);
  for(let n=1;n<=96;n++)await keptFetch(`/local-fixture/${n}`);
  await keptFetch("/local-fixture/96");assert.equal(calls,97);
  await keptFetch("/local-fixture/0");assert.equal(calls,98,"oldest public lookup was evicted");
  fail=true;await assert.rejects(keptFetch("/local-fixture/retry"));fail=false;await keptFetch("/local-fixture/retry");assert.equal(calls,100);
 }finally{globalThis.fetch=actualFetch;}
 console.log("Verse research: entities, events with their basis, passages, exact limits and bounded cache PASS");
}
void main();
