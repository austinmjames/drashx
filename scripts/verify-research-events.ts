// Every event on the timeline can be copied to a project, exported and published with its source (#724, #695).
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import Module from "node:module";
// `server-only` has no plain Node build.
const loader=Module as unknown as {_load:(...args:unknown[])=>unknown},load=loader._load;loader._load=function(this:unknown,...args:unknown[]){return args[0]==="server-only"?{}:load.apply(this,args);};
process.env.DRASHX_PROJECT_TIMELINES_ENABLED="1";
async function main(){
 const {researchPrintLayout}=await import("../lib/project-research-print"),layout=researchPrintLayout({trim:3,margins:"standard"});
 const {loadResearchPrintAppendices}=await import("../lib/project-research-export-server");
 const {catalogVersion,decodeResearchSnapshot}=await import("../lib/public-research");
 const {validTimelineEvent}=await import("../lib/project-timelines");
 const {copyResearchEvent,researchEvent,shownInventories,usedResearch}=await import("../lib/research-events-server");
 const uuid="11111111-1111-4111-8111-111111111111",all=shownInventories().flatMap(i=>i.events);assert(all.length>250);
 for(const e of all){const copy=copyResearchEvent(uuid,e.id);assert(copy&&validTimelineEvent(copy),e.id);assert(copy.opinion&&researchEvent(e.id)?.citation,e.id);}
 // An opened card has the longer text of every event that has one.
 const details=JSON.parse(readFileSync("data/research/event-details.json","utf8")) as Record<string,{text:string}>;for(const [id,{text}] of Object.entries(details))assert.equal(all.find(e=>e.id===id)?.detail,text,id);
 // The database keeps its own list of approved events. It must be the same one.
 const registry=new Set(readdirSync("supabase/migrations").map(f=>readFileSync("supabase/migrations/"+f,"utf8")).filter(sql=>sql.includes("into private.timeline_event_registry")).flatMap(sql=>[...sql.matchAll(/\('(event:[a-z0-9-]+)'\)/g)].map(m=>m[1])));
 assert.deepEqual([...registry].sort(),all.map(e=>e.id).sort(),"approved events and the database registry differ: add a migration for the new ones");
 assert.match(researchEvent("event:bava-ben-buta-and-herod")?.license??"",/CC BY-SA/);
 assert.equal(copyResearchEvent(uuid,"event:invented"),null);assert.equal(researchEvent(null),undefined);
 const world=copyResearchEvent(uuid,"event:world-colosseum-inauguration-80ce")!;
 assert(world&&validTimelineEvent(world)&&world.opinion==="World history"&&world.startYear===80&&world.endYear===80);
 assert.match(researchEvent(world.catalogId)?.citation??"",/The Met.*Italian Peninsula/);
 const diamond=copyResearchEvent(uuid,"event:world-diamond-sutra-printed-868ce")!;
 assert(diamond&&validTimelineEvent(diamond)&&diamond.opinion==="World history"&&diamond.startYear===868);
 assert.match(researchEvent(diamond.catalogId)?.citation??"",/British Library/);
 const copy=copyResearchEvent(uuid,"event:badr")!;assert(copy);
 const db=(events:unknown[])=>({rpc:async()=>({data:{editable:true,items:[{id:uuid,title:"Early years",revision:1,events}]},error:null})}) as never;
 const [appendix]=await loadResearchPrintAppendices(db([copy]),1,["timeline:"+uuid],layout);assert.match(appendix.blocks.join(""),/Battle of Badr/);assert.match(appendix.sources.join(""),/Nicholson/);
 const [worldAppendix]=await loadResearchPrintAppendices(db([world]),1,["timeline:"+uuid],layout);
 assert.match(worldAppendix.blocks.join(""),/Colosseum/);assert.match(worldAppendix.sources.join(""),/The Met/);
 const before=all.find(e=>e.beforeCreation)!;assert(before);
 const [early]=await loadResearchPrintAppendices(db([copy,copyResearchEvent(uuid.replace(/1$/u,"2"),before.id)!]),1,["timeline:"+uuid],layout);
 assert.match(early.blocks[0],/Before creation/);assert(early.blocks[0].includes(before.title)&&!early.blocks[1].includes("Before creation"),"events before creation come first");

 await assert.rejects(loadResearchPrintAppendices(db([{...copy,catalogId:"event:invented"}]),1,["timeline:"+uuid],layout),/no verified source/);
 const snapshot=(catalogId:string)=>{const {title,group,opinion,startYear,endYear,hebrewYear,approximate}=copy,rest={title,group,opinion,startYear,endYear,hebrewYear,approximate};return {title:"T",sourceRevision:1,catalogVersion:catalogVersion(),events:[{...rest,catalogId}]};};
 const shown=decodeResearchSnapshot("timeline",snapshot(copy.catalogId!));assert(shown?.kind==="timeline"&&/Nicholson/.test(shown.events[0].attribution));assert.equal(decodeResearchSnapshot("timeline",snapshot("event:invented")),null);
 assert.equal(usedResearch([{events:[copy,copy]}]).length,1);
 console.log(`Research events: ${all.length} can be copied, exported and published with their source PASS`);
}
// What the timeline page gets, and what it asks for later (AUS-323).
async function timelinePage(){
 const {timelineList,timelineDetail,timelineMatches}=await import("../lib/timeline-server"),list=timelineList();
 assert(list.length>1000&&new Set(list.map(e=>e.id)).size===list.length);
 for(const e of list){
  for(const field of ["detail","sources","refs","tags","period"])assert(!(field in e),`${e.id} carries ${field}`);
  for(const value of Object.values(e))assert(value!==undefined&&value!==false&&!(Array.isArray(value)&&!value.length),`${e.id} carries an empty field`);
  const more=timelineDetail(e.id,"neutral");assert(more&&(more.sources.length||more.refs.length),`${e.id} has a source or a verse`);
  assert(more.refs.every(ref=>/^\/read\/[a-z0-9-]+\/\d+\?v=\d+/u.test(ref.href)),e.id);
 }
 assert.equal(timelineDetail("event:none","neutral"),null);
 assert.deepEqual(timelineMatches("  …  ").ids,[]);assert(timelineMatches("birth david").ids.includes("event:birth-of-david"));
 console.log(`Timeline page data: ${list.length} events without texts or sources, each with its own on request PASS`);
}
void main().then(timelinePage);
