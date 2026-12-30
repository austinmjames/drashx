import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {historicalEvents} from "../lib/research-timelines";
import {TIMELINE_TAGS,eventInventoryIssues,type EventInventory,type TimelineTag} from "../lib/event-inventory";
import {readTimelineAddress,writeTimelineAddress} from "../lib/timeline-filter-address";
import {eventDate,everyEvent,filtersOn,findEvents,linkDates,hebrewYears,inDateOrder,inventoryEvents,nearestEvent,parseYear,timelineTimes,timelineAvailableTags,timelineAvailableTraditions,worldHistory,timelineLongDetail,timelineDateBases,type TimelineEvent} from "../lib/timeline-search";
import {timelineEventKind,timelineEventKindLabels} from "../lib/timeline-event-kind";
import {openingTradition} from "../lib/timeline-religion";
const inventory=inventoryEvents(JSON.parse(readFileSync("data/research/event-inventory.json","utf8")) as EventInventory);
const events=inDateOrder([...historicalEvents.map(e=>({id:e.id as string,title:e.title as string,startYear:e.startYear as number|null,endYear:e.endYear as number|null,approximate:"approximate" in e&&e.approximate,traditional:false,tradition:null as string|null,period:e.period as string|null,description:e.description as string,placeName:null as string|null,sources:[]})),...inventory]);
const neutral=inventoryEvents(JSON.parse(readFileSync("data/research/world-history-events.json","utf8")) as EventInventory);
assert.equal(neutral.length,99);
assert(neutral.every(e=>e.tradition===null&&!e.theology&&!e.traditional&&e.sources.length));
assert.equal(nearestEvent(inDateOrder([...events,...neutral]),parseYear("70 CE","common")!)?.id,"timeline:titus","a point date beats a longer interval containing the selected year");
assert.equal(nearestEvent([{startYear:69,endYear:79},{startYear:70,endYear:70}],parseYear("70 CE","common")!)?.startYear,70);
assert(findEvents(neutral,"Solon").some(e=>e.id==="event:world-solon-reforms-athens-594bce"));
assert.equal(findEvents(neutral,"",{...everyEvent,traditions:["Christian"]}).length,0);
assert.equal(findEvents(neutral,"",{...everyEvent,beliefs:false}).length,99);
assert.equal(eventDate(neutral.find(e=>e.id==="event:world-plato-founds-academy-387bce")!,"common"),"c. 389–380 BCE");
assert.equal(eventDate(neutral.find(e=>e.id==="event:world-augustus-roman-empire-27bce")!,"common"),"27 BCE–14 CE");
assert(findEvents(neutral,"Diamond Sutra").some(e=>e.id==="event:world-diamond-sutra-printed-868ce"));
assert.equal(eventDate(neutral.find(e=>e.id==="event:world-aksum-gold-coinage-endubis-270ce")!,"common"),"c. 270–290 CE");
assert.equal(eventDate(neutral.find(e=>e.id==="event:world-paris-climate-2015")!,"common"),"2015 CE");
assert(findEvents(neutral,"Newgrange").some(e=>e.id==="event:world-newgrange-atlantic-megaliths-3000bce"));
assert.equal(eventDate(neutral.find(e=>e.id==="event:world-newgrange-atlantic-megaliths-3000bce")!,"common"),"c. 3200 BCE");
assert.equal(eventDate(neutral.find(e=>e.id==="event:world-dholavira-water-reservoirs-2400bce")!,"common"),"c. 3000–1500 BCE");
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
assert(findEvents(events,"",{...everyEvent,traditions:["Islamic"]}).length===8&&findEvents(events,"",{...everyEvent,traditions:["Islamic"]}).every(e=>e.tradition==="Islamic"));
assert(inventory.every(e=>e.sources.length&&e.tradition)&&inventory.some(e=>e.traditional));
// The Jewish set: the tradition's own year in the Hebrew calendar, both common years, and links both ways.
const jewish=inventoryEvents(JSON.parse(readFileSync("data/research/jewish-events.json","utf8")) as EventInventory),all=linkDates(inDateOrder([...events,...jewish])),one=(id:string):TimelineEvent=>all.find(e=>e.id===id)!;
assert.equal(eventDate(one("event:the-exodus"),"hebrew"),"2448 AM");assert.equal(eventDate(one("event:the-exodus"),"common"),"1314–1313 BCE");assert.equal(eventDate(one("event:creation"),"hebrew"),"Year 0");assert.equal(eventDate({startYear:-1,endYear:1,approximate:false},"common"),"1 BCE–1 CE");
assert.deepEqual(one("event:first-temple-destroyed").differs,["timeline:jerusalem-first-temple"]);assert.deepEqual(one("timeline:jerusalem-first-temple").differs,["event:first-temple-destroyed"]);
assert.equal(findEvents(all,"before creation").length,4);assert.equal(findEvents(all,"",{...everyEvent,traditions:["Jewish"]}).length,45);
assert.equal(nearestEvent(all,parseYear("2449","hebrew")!)?.id,"event:tabernacle-raised","its own Hebrew year, not the one beside it");
// Thousands of events stay quick to search.
// Filters (#695): time keeps anything that touches it and drops unknown years; beliefs can be left out.
for(const time of timelineTimes){const found=findEvents(all,"",{...everyEvent,time:time.value});assert(found.every(e=>e.startYear!==null&&e.endYear!>=time.span[0]&&e.startYear<=time.span[1]),time.label);}
assert.equal(new Set(timelineTimes.flatMap(t=>findEvents(all,"",{...everyEvent,time:t.value}).map(e=>e.id))).size,all.filter(e=>e.startYear!==null).length,"every dated event has a time");
assert(findEvents(all,"",{...everyEvent,beliefs:false}).every(e=>!("theology" in e&&e.theology))&&all.some(e=>"theology" in e&&e.theology));
assert.equal(filtersOn(everyEvent),0);assert.equal(filtersOn({...everyEvent,traditions:["Jewish"],time:"bce",beliefs:false}),3);
// Any of the picked religions and any of the picked categories; both together narrow (#724).
{const ids=(traditions:string[],tags:readonly TimelineTag[]=[])=>new Set(findEvents(all,"",{...everyEvent,traditions,tags}).map(e=>e.id)),jewish=ids(["Jewish"]),islamic=ids(["Islamic"]),world=ids([worldHistory]),both=ids(["Islamic","Jewish"]);
 assert.deepEqual(both,new Set(all.filter(e=>jewish.has(e.id)||islamic.has(e.id)).map(e=>e.id)));assert(both.size===jewish.size+islamic.size&&islamic.size>0);
 assert(world.size>0&&all.filter(e=>world.has(e.id)).every(e=>e.tradition===null));assert.equal(ids(timelineAvailableTraditions(all)).size,all.length,"every religion and world history is everything");
 assert.deepEqual(timelineAvailableTraditions(all).at(-1),worldHistory);assert.equal(filtersOn({...everyEvent,traditions:["Jewish","Islamic"]}),1);}
{const tagged=all.map((e,i)=>({...e,tags:i%3===0?["birth" as const]:i%3===1?["law" as const,"death" as const]:[]})),count=(tags:readonly TimelineTag[],traditions:string[]=[])=>findEvents(tagged,"",{...everyEvent,tags,traditions}).length;
 assert.equal(count(["birth","law"]),count(["birth"])+count(["law"]));assert.equal(count(["law","death"]),count(["law"]),"an event with both is shown once");
 assert.equal(count(["birth"],["Islamic"]),tagged.filter(e=>e.tradition==="Islamic"&&e.tags.some(tag=>tag==="birth")).length);}
// The address keeps the choices, leaves out usual settings and ignores what it does not know.
{const traditions=timelineAvailableTraditions(all),available=(opening:string[]=[])=>({traditions,tags:TIMELINE_TAGS,opening}),read=(text:string,opening?:string[])=>readTimelineAddress(new URLSearchParams(text),available(opening));
 const start=read("");assert.deepEqual(start,{...everyEvent,calendar:"common"});assert.equal(writeTimelineAddress("?view=timeline",start,[]),"?view=timeline");assert.equal(writeTimelineAddress("",start,[]),"");
 const view={...start,traditions:["Jewish","Latter-day Saint",worldHistory].filter(name=>traditions.includes(name)),tags:["birth","military & conflict","science & tech"] as const,time:"early",dates:"jewish" as const,beliefs:false,calendar:"hebrew" as const};
 const text=writeTimelineAddress("?view=timeline&religion=old",view,[]);assert.match(text,/^\?view=timeline&religion=jewish,/u);assert.match(text,/type=birth,military-conflict,science-tech/u);assert.deepEqual(read(text),view);
 assert.deepEqual(read("",["Jewish"]).traditions,["Jewish"]);assert.equal(writeTimelineAddress("",{...start,traditions:["Jewish"]},["Jewish"]),"");
 const cleared=writeTimelineAddress("",start,["Jewish"]);assert.equal(cleared,"?religion=all");assert.deepEqual(read(cleared,["Jewish"]).traditions,[]);
 for(const odd of ["religion=nonsense&type=__proto__&time=x&dates=x&calendar=x&beliefs=x","religion=&type=,"])assert.deepEqual(read(odd),start);
 assert.deepEqual(read("religion=nonsense",["Jewish"]).traditions,["Jewish"]);}
// The timeline opens on the project's religion, then the reader's, then everything.
{const known=["Jewish","Christian","Islamic"],opens=(x:Parameters<typeof openingTradition>[0],list=known)=>openingTradition(x,list);
 assert.equal(opens({project:"judaism",religion:"Islam"}),"Jewish");assert.equal(opens({project:null,religion:"Islam"}),"Islamic");assert.equal(opens({religion:"Christianity",denomination:"Baptist"}),"Christian");
 assert.equal(opens({religion:null,legacy:"Catholic"}),"Christian");assert.equal(opens({religion:"",legacy:"Jewish"}),"","a cleared profile answer wins over the old one");
 for(const religion of ["Buddhism","No religion","My own","constructor",null])assert.equal(opens({project:null,religion}),"");
 const saint={religion:"Christianity",denomination:"Latter-day Saint"};assert.equal(opens(saint,[...known,"Latter-day Saint"]),"Latter-day Saint");assert.equal(opens(saint),"","not switched on yet: show all");}
const many=Array.from({length:3000},(_,i)=>({...all[i%all.length],id:`event:n-${i}`})),began=performance.now();for(let i=0;i<5;i++)findEvents(many,"temple jerusalem");assert((performance.now()-began)/5<150,"search is quick");
for(const [title,kind] of [["Birth of Enoch","birth"],["Death of Sarah","death"],["Judah Maccabee is killed","death"],["Abinadi is put to death","death"],["Reign of Herod the Great","ruler"],["Rome names Herod king","ruler"],["Simon is made high priest and ruler","ruler"],["Destruction of the Second Temple","destruction"],["Maccabean revolt","revolt"],["Battle of Badr","conflict"],["Moses receives the commandments","law"],["Prophecy of Isaiah","prophet"],["Council of Nicaea","council"],["The Exodus","journey"],["Fall of Samaria","event"],["Hillel and Shammai","event"],["Creation","event"]])
 assert.equal(timelineEventKind(title),kind,title);
assert(Object.values(timelineEventKindLabels).every(label=>label.length>0));

// Optional reviewed details and tags: no data invention or duplicate paragraphs.
const fixture:EventInventory={sources:{"synthetic":{title:"Fixture",author:"Fixture",year:1900,url:"https://example.invalid",license:"Fixture",standpoint:"Fixture"}},events:[{id:"event:synthetic-detail",tradition:"christian",title:"Synthetic test event",startYear:100,endYear:100,dating:"recorded",place:null,description:"Short summary.",detail:"Expanded synthetic detail refers to a manuscript. This verifies that reviewed plain text can be searched.",tags:["science & tech","cultural & social"],refs:[],evidence:[{source:"synthetic",text:"100 fixture year"}]}]};
assert.deepEqual(eventInventoryIssues(fixture,()=>undefined),[]);
const projected=inventoryEvents(fixture);assert.equal(projected[0].detail,fixture.events[0].detail);assert.deepEqual(projected[0].tags,["science & tech","cultural & social"]);
assert.equal(timelineLongDetail(projected[0]),fixture.events[0].detail);
assert.equal(timelineLongDetail({...projected[0],detail:" Short summary. "}),null);
assert.equal(timelineLongDetail({...projected[0],detail:undefined}),null);
assert.deepEqual(timelineAvailableTags(projected),["science & tech","cultural & social"]);
assert.equal(findEvents(projected,"manuscript").length,1);
assert.equal(findEvents(projected,"science").length,1);
assert.equal(findEvents(projected,"",{...everyEvent,tags:["science & tech"]}).length,1);
assert.equal(findEvents(projected,"",{...everyEvent,tags:["birth"]}).length,0);
assert.equal(filtersOn({...everyEvent,tags:["science & tech"]}),1);
assert.deepEqual(timelineAvailableTags(all),[]);
assert.equal(timelineEventKind("A new method",["science & tech"]),"science");
assert.equal(timelineEventKind("A new law",["law"]),"law");
assert.equal(timelineEventKind("An unknown event",["disasters & crisis"]),"crisis");
assert.equal(timelineEventKind("Reign of Herod",["political"]),"ruler");
const detailMutations:((x:EventInventory["events"][number])=>void)[]=[x=>{x.detail="x".repeat(401);},x=>{x.detail="<b>HTML</b>";},x=>{x.detail="This single sentence is long enough to meet the character limit but should still fail.";},x=>{x.detail="This text has two sentences.\nA line break remains invalid.";},x=>{x.tags=["law","law"];},x=>{x.tags=["traditional date"];},x=>{x.tags=["theology"];},x=>{x.tags=["invented" as never];}];
for(const mutate of detailMutations){
 const bad=structuredClone(fixture);mutate(bad.events[0]);assert(eventInventoryIssues(bad,()=>undefined).length);
}

// Opposing dates are linked explicitly, not inferred from a conversion or a religion label.
const current=linkDates<TimelineEvent>(inDateOrder<TimelineEvent>([...events,...["jewish-events","jewish-events-2","jewish-events-3","jewish-events-4","jewish-events-5","jewish-events-6","historical-kings","kings-and-prophets","christian-events","islamic-events","latter-day-saint-events","church-history-events"].flatMap(name=>inventoryEvents(JSON.parse(readFileSync(`data/research/${name}.json`,"utf8")) as EventInventory))]));
const bases=timelineDateBases(current),byId=new Map(current.map(e=>[e.id,e]));
assert.equal(bases.get("event:birth-of-david"),"jewish");assert.equal(bases.get("event:birth-of-david-historical"),"historical");
assert.equal(bases.get("event:first-temple-destroyed"),"jewish");assert.equal(bases.get("timeline:jerusalem-first-temple"),"historical");
assert.equal(bases.get("event:bava-ben-buta-and-herod"),undefined);assert.equal(bases.get("event:creation"),undefined);
assert.equal(bases.get("event:the-exodus"),undefined);
assert(findEvents(current,"",{...everyEvent,traditions:["Jewish"],dates:"historical"}).some(e=>e.id==="timeline:jerusalem-first-temple"),"historical counterpart remains reachable with Jewish religion selected");
assert.equal(filtersOn({...everyEvent,dates:"both"}),0);assert.equal(filtersOn({...everyEvent,dates:"jewish"}),1);
assert.equal(findEvents(current,"",{...everyEvent,dates:"both"}).length,current.length);
for(const choice of ["jewish","historical"] as const){
 const selected=new Set(findEvents(current,"",{...everyEvent,dates:choice}).map(e=>e.id));
 for(const e of current)assert.equal(selected.has(e.id),!bases.has(e.id)||bases.get(e.id)===choice,e.id);
 const david=findEvents(current,"Birth of David",{...everyEvent,dates:choice});
 assert.deepEqual(david.map(e=>e.id),[choice==="jewish"?"event:birth-of-david":"event:birth-of-david-historical"]);
 assert(findEvents(current,"",{...everyEvent,dates:choice,beliefs:false}).every(e=>!e.theology));
}
for(const [id,basis] of bases){const e=byId.get(id)!;assert(e.differs?.some(other=>bases.get(other)&&bases.get(other)!==basis));}
const known=byId.get("event:birth-of-david")!,historical=byId.get("event:birth-of-david-historical")!;
for(const fixture of [[known],[{...known,differs:["missing"]}],[{...known,theology:true},historical],[known,{...historical,startYear:null,endYear:null}],[known,{...historical,traditional:true,hebrewYear:2000}]]){
 assert.equal(timelineDateBases(fixture).size,0,"unpaired, unknown, belief, same system stays visible");
}
console.log(`Timeline dates: ${bases.size} explicitly paired cards, Both and both choices, unrelated/single/undated/belief, search and filters PASS`);
console.log("Timeline search: words, years in both calendars, no year 0, undated last PASS");
