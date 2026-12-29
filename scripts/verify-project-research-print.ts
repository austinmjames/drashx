import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {defaultsForExport,parseExportOptions} from "../lib/project-export-options";
import {sectionsForPrint} from "../lib/project-export-content";
import type {MapRegion} from "../lib/research-maps";
import {printMapSources,printProjectMap,printProjectTimeline,printTimelineSources,researchPrintLayout} from "../lib/project-research-print";
import {emptyEvent,printedTimelineDates} from "../lib/project-timelines";
const read=(name:string)=>JSON.parse(readFileSync(`data/research/${name}.json`,"utf8"));
const regions=read("map-land").regions as MapRegion[],world=read("map-world").world as MapRegion;
const layout=(researchMapSize?:"half"|"page"|"sideways",trim=3)=>researchPrintLayout({trim,margins:"standard",researchMapSize});
const point=(id:string,label:string,latitude:number,longitude:number,note="",source="")=>({id,label,latitude,longitude,certainty:"approximate",source,note});
const map={id:"m",title:"Map",points:[point("1","<script>bad</script>",31.8,35.2,"Research note","<img>"),point("2","Remote",45,35),point("bad","Not valid",NaN,1)],routes:[{label:"Journey",waypoints:["1","2"],style:"dash" as const,note:"Author hypothesis"}]};
const blocks=printProjectMap(map,regions,world,layout()).join(""),sources=printMapSources(map).join("");
for(const html of [blocks,sources]){assert(html.includes("&lt;script&gt;bad&lt;/script&gt;"));assert(!html.includes("<script>")&&!html.includes("<img>"));}
assert(blocks.includes("Journey")&&blocks.includes("dashed line")&&blocks.includes("Author hypothesis"));
assert(!blocks.includes("Research note")&&!blocks.includes("31.8°"),"coordinates and notes wait for the back");
for(const text of ["31.8°, 35.2°","approximate","Research note","omitted rather than guessed","not confirmed historical paths","Natural Earth"])assert(sources.includes(text),text);
assert.deepEqual(printProjectMap({...map,points:[],routes:[]},regions,world,layout()),["<p>No places have been added.</p>"]);

// Each size fits its page, on every trim. A long key never squeezes the map.
const many={...map,routes:[],points:Array.from({length:80},(_,i)=>point(String(i),`Place ${i}`,31+i%9*.2,34.5+i%7*.2))};
for(const trim of [0,1,2,3,4])for(const size of ["half","page","sideways"] as const)for(const shown of [map,many]){
 const page=layout(size,trim),html=printProjectMap(shown,regions,world,page)[0],[,w,h]=html.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/u)!.map(Number),tall=Number(html.match(/max-height:([\d.]+)in/u)![1]);
 assert(Math.abs(w/h-page.widthIn/tall)<.02,"the drawing has the shape of its place");
 assert(size==="half"?Math.abs(tall-page.heightIn*.45)<.01:tall>page.heightIn*.6&&tall<page.heightIn-.9,`${size} ${tall}`);
 assert.equal(html.includes("rotate(-90)"),size==="sideways");
}

const event={title:"<script>",modern:"586 BCE",hebrew:"c. 3174–3175 AM",group:"Siege",opinion:"Opinion A",description:"What happened",note:"Date uncertain",source:"Citation"};
const timeline={id:"t",title:"Timeline",events:[event,{...event,title:"Second",opinion:"Opinion B",source:""}]};
const titles=printProjectTimeline(timeline,"titles"),full=printProjectTimeline(timeline,"full").join("");
assert.equal(titles.length,2,"one block per event, so a long timeline runs on over pages");
assert(titles.join("").includes("&lt;script&gt;")&&titles.join("").includes("586 BCE")&&titles.join("").includes("3174"));
assert(titles[0].includes("Opinion A")&&titles[1].includes("Opinion B"),"differing opinions stay with their events");
for(const text of ["What happened","Date uncertain"]){assert(!titles.join("").includes(text));assert(full.includes(text));}
assert(!full.includes("Citation"));assert.match(printTimelineSources(timeline).join(""),/Citation[\s\S]*Other dates are the author’s own/u);
const sequence=printProjectTimeline({id:"s",title:"Creation sequence",events:[{...event,title:"Day 1: Light",modern:"Creation Week — Day 1 (literary/traditional)",hebrew:"",periodLabel:"Creation Week — Day 1 (literary/traditional)"},{...event,title:"Day 2: Expanse",modern:"Undated",hebrew:""},{...event,title:"Literary tradition",modern:"Timeless / Parabolic",hebrew:""},{...event,title:"Early reception",modern:"c. 45–100 CE",hebrew:"c. 3805–3861 AM",periodLabel:"Early Christian reception"}]},"full");
const dateCol=(html:string)=>html.split('<div class="timeline-body">')[0];
assert.match(dateCol(sequence[0]),/>Day 1</u);assert(!dateCol(sequence[0]).includes("Creation Week"));assert(sequence[0].includes("Creation Week"));
assert.match(dateCol(sequence[1]),/>Day 2</u);
assert.match(dateCol(sequence[2]),/>Undated</u);assert(sequence[2].includes("Timeless / Parabolic"));
assert.match(dateCol(sequence[3]),/c\. 45–100 CE/u);assert.match(dateCol(sequence[3]),/c\. 3805–3861 AM/u);assert(!dateCol(sequence[3]).includes("Early Christian reception"));

const same=printProjectTimeline({...timeline,events:[event,event]},"titles");assert.equal(same.length,3);assert.equal(same.join("").split("Opinion A").length,2,"a shared label is said once");

const dates=(startYear:number|null,endYear=startYear,hebrewYear:number|null=null,approximate=false)=>{const d=printedTimelineDates({...emptyEvent("x"),startYear,endYear,hebrewYear,approximate});return [d.modern,d.hebrew].filter(Boolean).join(" | ");};
assert.equal(dates(-586),"586 BCE | c. 3175–3176 AM");assert.equal(dates(-20,30),"20 BCE – 30 CE | c. 3741–3791 AM");
assert.equal(dates(-586,-570,null,true),"c. 586–570 BCE | c. 3175–3192 AM");assert.equal(dates(null,null,2448),"2448 AM");assert.equal(dates(null),"Undated");assert.equal(dates(-9000),"9000 BCE");

const defaults=defaultsForExport("Research proof",[1]);
const books=[{id:1,title:"Genesis",osis:"Gen",chapterCount:50,sort:1,work:1,language:"he"}];
const data=(researchAppendices?:unknown)=>({title:"R",matter:[],notices:[],chapters:[{book:books[0],number:1,verses:[]}],researchAppendices}) as never;
const names=(value:never)=>sectionsForPrint(value,defaults).map(section=>section.title);
const row=(title:string)=>({title,key:title,revision:1,blocks:["<p>x</p>"],sources:["<p>s</p>"]});
assert.deepEqual(names(data([row("One"),row("Two")])).slice(-3),["One","Two","Map and timeline sources"]);assert(!names(data()).includes("Map and timeline sources"));

const key="map:00000000-0000-4000-8000-000000000001";
const chosen=parseExportOptions({...defaults,researchArtifacts:[key,key]},books);assert(typeof chosen!=="string"&&chosen.researchArtifacts?.length===1&&chosen.researchArtifacts[0]===key);
assert(!("researchMapSize" in chosen)&&!("researchTimelineDetail" in chosen));
const styled=parseExportOptions({...defaults,researchMapSize:"sideways",researchTimelineDetail:"full"},books);assert(typeof styled!=="string"&&styled.researchMapSize==="sideways"&&styled.researchTimelineDetail==="full");
for(const bad of [{researchArtifacts:["javascript:bad"]},{researchArtifacts:Array(41).fill(key)},{researchMapSize:"poster"},{researchTimelineDetail:"some"}])assert.equal(typeof parseExportOptions({...defaults,...bad},books),"string");
assert.equal(defaults.researchArtifacts,undefined);
console.log("Printed maps fit every trim and size; timelines print titles or details; sources gather at the back PASS");
