import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {historicalEvents} from "../lib/research-timelines";
import type {EventInventory} from "../lib/event-inventory";
import {eventDate,findEvents,linkDates,hebrewYears,inDateOrder,inventoryEvents,nearestEvent,parseYear,type TimelineEvent} from "../lib/timeline-search";
const inventory=inventoryEvents(JSON.parse(readFileSync("data/research/event-inventory.json","utf8")) as EventInventory);
const events=inDateOrder([...historicalEvents.map(e=>({id:e.id as string,title:e.title as string,startYear:e.startYear as number|null,endYear:e.endYear as number|null,approximate:"approximate" in e&&e.approximate,traditional:false,tradition:null as string|null,period:e.period as string|null,description:e.description as string,placeName:null as string|null,sources:[]})),...inventory]);
const near=(text:string,calendar:"common"|"hebrew"="common")=>nearestEvent(events,parseYear(text,calendar)!)?.id;
// Order: dated first, undated last.
const firstUndated=events.findIndex(e=>e.startYear===null);assert(firstUndated>0&&events.slice(firstUndated).every(e=>e.startYear===null));
assert(events.slice(1,firstUndated).every((e,i)=>e.startYear!>=events[i].startYear!));
// Years.
for(const text of ["0","","70 CE CE","BCE 70 CE","year","12345","-5"])assert.equal(parseYear(text,"common"),null,text);
for(const text of ["587 BCE","587bc","B.C. 587","587 b.c.e."])assert.deepEqual(parseYear(text,"common"),{label:"587 BCE",spans:[[-586,-586]]},text);
assert.equal(near("70"),"timeline:titus");assert.equal(near("AD 70"),"timeline:titus");assert.equal(near("587"),"timeline:jerusalem-first-temple","a bare number may be BCE");assert.equal(near("571 CE"),"event:birth-of-muhammad");
assert.equal(near("20 bce"),"timeline:herod","inside a range");assert.equal(nearestEvent([],parseYear("70","common")!),null);
assert.equal(nearestEvent([{startYear:-3,endYear:-3},{startYear:3,endYear:3}],parseYear("1 BCE","common")!)!.startYear,-3,"no year 0: two years before, three after");
// Hebrew years: the Temple fell in the summer of 3830; the year 1 CE spans 3761 and 3762.
assert.deepEqual(hebrewYears(70,70),[3830,3831]);assert.deepEqual(hebrewYears(1,1),[3761,3762]);assert.deepEqual(hebrewYears(-1,-1),[3760,3761]);assert.deepEqual(hebrewYears(2026,2026),[5786,5787]);assert.deepEqual(hebrewYears(-3761,-3761),[1,1]);
assert.equal(near("3830","hebrew"),"timeline:titus");assert.equal(near("3830 AM"),"timeline:titus");
assert.equal(eventDate({startYear:-587,endYear:-586,approximate:true},"common"),"c. 587–586 BCE");assert.equal(eventDate({startYear:70,endYear:70,approximate:false},"hebrew"),"3830–3831 AM");assert.equal(eventDate({startYear:null,endYear:null,approximate:false},"hebrew"),"Year not known");
// Words: every one must match, in any field, with the tradition filter on top.
assert.deepEqual(findEvents(events,"herod").map(e=>e.id),["timeline:herod"]);assert(findEvents(events,"smith carthage").some(e=>e.id==="event:joseph-smith-death"));assert.equal(findEvents(events,"smith badr").length,0);assert.equal(findEvents(events,"!!!").length,0);assert.equal(findEvents(events,"").length,events.length);
assert(findEvents(events,"","Islamic").length===8&&findEvents(events,"","Islamic").every(e=>e.tradition==="Islamic"));
assert(inventory.every(e=>e.sources.length&&e.tradition)&&inventory.some(e=>e.traditional));
// The Jewish set: the tradition's own year in the Hebrew calendar, both common years, and links both ways.
const jewish=inventoryEvents(JSON.parse(readFileSync("data/research/jewish-events.json","utf8")) as EventInventory),all=linkDates(inDateOrder([...events,...jewish])),one=(id:string):TimelineEvent=>all.find(e=>e.id===id)!;
assert.equal(eventDate(one("event:the-exodus"),"hebrew"),"2448 AM");assert.equal(eventDate(one("event:the-exodus"),"common"),"1314–1313 BCE");assert.equal(eventDate(one("event:creation"),"hebrew"),"Year 0");assert.equal(eventDate({startYear:-1,endYear:1,approximate:false},"common"),"1 BCE–1 CE");
assert.deepEqual(one("event:first-temple-destroyed").differs,["timeline:jerusalem-first-temple"]);assert.deepEqual(one("timeline:jerusalem-first-temple").differs,["event:first-temple-destroyed"]);
assert.equal(findEvents(all,"before creation").length,4);assert.equal(findEvents(all,"","Jewish").length,44);
assert.equal(nearestEvent(all,parseYear("2449","hebrew")!)?.id,"event:tabernacle-raised","its own Hebrew year, not the one beside it");
// Thousands of events stay quick to search.
const many=Array.from({length:3000},(_,i)=>({...all[i%all.length],id:`event:n-${i}`})),began=performance.now();for(let i=0;i<5;i++)findEvents(many,"temple jerusalem");assert((performance.now()-began)/5<150,"search is quick");
console.log("Timeline search: words, years in both calendars, no year 0, undated last PASS");
