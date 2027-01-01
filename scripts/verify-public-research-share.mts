// Share cards and share text for published maps and timelines (AUS-363). DRASHX_SHOTS=dir also saves the cards.
import assert from "node:assert/strict";
import {writeFile} from "node:fs/promises";
import {approvedResearchShareData,researchHighlights,researchSummary,timelineCardEvents} from "../lib/public-research-share";
import {composePublicWorkShare,isShareKind} from "../lib/public-work-sharing";
import {publicResearchPreviewImage} from "../app/share/public-research-card";
import {shapedArabic,shareImageTitleLines} from "../lib/share-image-bidi";
import type {ResearchSnapshot} from "../lib/public-research";

const id="18217220-0000-4000-8000-000000000011",origin="https://www.drashx.com";
const point=(label:string,latitude:number,longitude:number)=>({label,icon:"pin",latitude,longitude,attribution:"Project-entered location (not independently verified)"});
const event=(title:string,startYear:number|null,endYear=startYear,approximate=false)=>({value:{id,title,note:"PRIVATE NOTE",group:"",opinion:"",startYear,endYear,hebrewYear:null,approximate,catalogId:null},attribution:"Project-entered event",sourceUrl:null}) as never;
const map:ResearchSnapshot={kind:"map",title:"Abram's road from Haran",sourceRevision:1,points:[point("Haran",36.86,39.03),point("Shechem",32.21,35.28),point("Bethel",31.93,35.22),point("Egypt",30.05,31.25)],routes:[{label:"Journey",style:"dash",waypoints:[0,1,2,3]}]};
const timeline:ResearchSnapshot={kind:"timeline",title:"Kings of Judah",sourceRevision:1,events:[event("Fall of Jerusalem",-586),event("Battle of Qarqar",-853),event("Undated tradition",null),event("Hezekiah's tunnel",-705,-701,true)]};

assert.equal(researchSummary(map),"4 places, 1 route");
assert.equal(researchSummary({...timeline,events:timeline.events.slice(0,1)}),"1 event");
assert.deepEqual(researchHighlights(timeline,3).map(row=>row.label),["Battle of Qarqar","Hezekiah's tunnel","Fall of Jerusalem"],"events are in date order");
const years=(list:number[])=>({...timeline,events:list.map(year=>event("Year "+year,year))});
assert.deepEqual(timelineCardEvents(years([9,1,2,3,4,5,6,7,8,10]),4).map(row=>row.label),["Year 1","Year 4","Year 7","Year 10"],"the card runs from the first event to the last");
assert.deepEqual(timelineCardEvents(timeline,4).map(row=>row.date),["853 BCE","c. 705–701 BCE","586 BCE"],"undated events have no place on the line");
assert.equal(timelineCardEvents(years([5]),4).length,1);assert.equal(timelineCardEvents(years([]),4).length,0);
assert.deepEqual(shareImageTitleLines("مجمع نيقية الأول",40).lines.map(shapedArabic),["الأول نيقية مجمع"],"Arabic words run right to left, each with its letters in reading order");
assert.deepEqual(shareImageTitleLines("التاريخ ١٢٣ ميلادي",40).lines.map(shapedArabic),["ميلادي ١٢٣ التاريخ"],"Arabic-Indic digits remain in numeric order");
assert.deepEqual(shareImageTitleLines("السنة ۱۴۰۲",40).lines.map(shapedArabic),["۱۴۰۲ السنة"],"Persian digits remain in numeric order");
assert.deepEqual(shareImageTitleLines("مجمع نيقية 325",40).lines.map(shapedArabic),["325 نيقية مجمع"],"mixed Latin digits and Arabic words retain their independent order");
const share=approvedResearchShareData(id,timeline,origin,"Kings Project")!;
assert.equal(share.url,`${origin}/published-research/${id}`);
assert.equal(share.projectTag,"#KingsProject");
assert.match(share.excerpt,/^4 events: Battle of Qarqar \(853 BCE\)/);
assert(!JSON.stringify(share).includes("PRIVATE"),"private notes never reach share text");
assert.match(composePublicWorkShare(share),/^Kings of Judah\n\n4 events: [\s\S]*Read more on DrashX\./);
assert.equal(approvedResearchShareData(id,map,"javascript:alert(1)"),null);
assert.equal(approvedResearchShareData("../private",map,origin),null);
assert.equal(approvedResearchShareData(id+"?preview=private",map,origin),null);
assert.equal(approvedResearchShareData(id,map,origin)!.projectTag,null,"a private project adds no tag");
assert(isShareKind("map")&&isShareKind("article")&&!isShareKind("notebook"));

const cards:[string,ResearchSnapshot][]=[["map",map],["timeline",timeline],
 ["map-one-place",{...map,title:"ירושלים",points:[point("Jerusalem",31.78,35.23)],routes:[]}],
 ["map-off-map",{...map,title:"Voyages far beyond the mapped regions",points:[point("Lima",-12.05,-77.04)],routes:[]}],
 ["map-empty",{...map,points:[],routes:[]}],["timeline-empty",{...timeline,events:[]}],
 ["timeline-arabic-number",{...timeline,title:"التاريخ ١٢٣ ميلادي",events:[event("الرقم ١٢٣",123),event("السنة ۱۴۰۲",1402)]}],["timeline-undated",{...timeline,events:[event("Undated tradition",null)]}],["timeline-one",{...timeline,title:"Council of Nicaea",events:[event("Council of Nicaea",325)]}],["timeline-long",{...timeline,title:"W".repeat(120),events:[event("A long event name ".repeat(8).trim(),-1000,-900,true),event("مجمع نيقية",325)]}]];
for(const [name,snapshot] of cards){
 const response=publicResearchPreviewImage(snapshot),bytes=Buffer.from(await response.arrayBuffer());
 assert.match(response.headers.get("cache-control")??"",/no-store/);assert.match(response.headers.get("x-robots-tag")??"",/noindex/);
 assert.equal(bytes.readUInt32BE(16),1200,name);assert.equal(bytes.readUInt32BE(20),630,name);assert(bytes.length<1024*1024,`${name} is ${bytes.length} bytes`);
 if(process.env.DRASHX_SHOTS)await writeFile(`${process.env.DRASHX_SHOTS}/${name}.png`,bytes);
}
console.log("Map and timeline share cards: 1200×630, dates in order, no private notes, empty and off-map cases PASS");
