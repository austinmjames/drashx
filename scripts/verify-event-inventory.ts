/** Add a folder of the cited books, named by Gutenberg number, to check every quotation: tsx scripts/verify-event-inventory.ts <folder> */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { commonYears, eventDetailIssues, eventInventoryIssues, type EventDetails, type EventInventory } from "../lib/event-inventory";
import type { BookFile, TextCatalog } from "./text-types";

import { historicalEvents } from "../lib/research-timelines";

const inventory = JSON.parse(readFileSync("data/research/event-inventory.json", "utf8")) as EventInventory;
const jewish = JSON.parse(readFileSync("data/research/jewish-events.json", "utf8")) as EventInventory, second = JSON.parse(readFileSync("data/research/jewish-events-2.json", "utf8")) as EventInventory;
const third = JSON.parse(readFileSync("data/research/jewish-events-3.json", "utf8")) as EventInventory, details = JSON.parse(readFileSync("data/research/event-details.json", "utf8")) as EventDetails;
const fourth = JSON.parse(readFileSync("data/research/jewish-events-4.json", "utf8")) as EventInventory;
const fifth = JSON.parse(readFileSync("data/research/jewish-events-5.json", "utf8")) as EventInventory; // The Jewish count of the later kings.
const sixth = JSON.parse(readFileSync("data/research/jewish-events-6.json", "utf8")) as EventInventory; // From the Samaritan temple to the end of the temple in Egypt.
const seventh = JSON.parse(readFileSync("data/research/jewish-events-7.json", "utf8")) as EventInventory; // From the fixed calendar to the nineteenth century.
const eighth = JSON.parse(readFileSync("data/research/jewish-events-8.json", "utf8")) as EventInventory; // Jews of Poland and Russia, 1113-1913.
const kings = JSON.parse(readFileSync("data/research/historical-kings.json", "utf8")) as EventInventory; // The historical dates of the kings, each beside its Jewish count.
const prophets = JSON.parse(readFileSync("data/research/kings-and-prophets.json", "utf8")) as EventInventory;
const christian = JSON.parse(readFileSync("data/research/christian-events.json", "utf8")) as EventInventory;
const islamic = JSON.parse(readFileSync("data/research/islamic-events.json", "utf8")) as EventInventory;
const laterIslamic = JSON.parse(readFileSync("data/research/islamic-events-2.json", "utf8")) as EventInventory; // From Timbuktu and the Ottomans to 1898.
const laterChurch = JSON.parse(readFileSync("data/research/church-history-events-2.json", "utf8")) as EventInventory; // Church history, 1600-1881.
const earlierChurch = JSON.parse(readFileSync("data/research/church-history-events-3.json", "utf8")) as EventInventory; // Church history, 165-1596.
const moreLatterDaySaint = JSON.parse(readFileSync("data/research/latter-day-saint-events-2.json", "utf8")) as EventInventory; // Latter-day Saint history, 1831-1907.
const moreIslamic = JSON.parse(readFileSync("data/research/islamic-events-3.json", "utf8")) as EventInventory; // Islamic history, 625-1905.
const islamicEmpires = JSON.parse(readFileSync("data/research/islamic-events-4.json", "utf8")) as EventInventory; // Muslim empires and the colonial age, 1514-1911.
const ninth = JSON.parse(readFileSync("data/research/jewish-events-9.json", "utf8")) as EventInventory; // Jewish history from the Talmud academies to Rashi, 225-1103.
const tenth = JSON.parse(readFileSync("data/research/christian-events-2.json", "utf8")) as EventInventory; // Christian history, 604-999.
const eleventh = JSON.parse(readFileSync("data/research/christian-events-3.json", "utf8")) as EventInventory; // Christian history, 107-583.
const twelfth = JSON.parse(readFileSync("data/research/jewish-events-10.json", "utf8")) as EventInventory; // Jewish history from 1140 to 1511.
const thirteenth = JSON.parse(readFileSync("data/research/christian-events-4.json", "utf8")) as EventInventory; // Christian history from 1049 to 1514.
const fourteenth = JSON.parse(readFileSync("data/research/jewish-events-11.json", "utf8")) as EventInventory; // Jewish history from 640 to 1037.
const fifteenth = JSON.parse(readFileSync("data/research/islamic-events-5.json", "utf8")) as EventInventory; // Islamic history from 717 to 1269.
const sixteenth = JSON.parse(readFileSync("data/research/jewish-events-12.json", "utf8")) as EventInventory; // Jewish history from 1621 to 1845.
const seventeenth = JSON.parse(readFileSync("data/research/islamic-events-6.json", "utf8")) as EventInventory; // Islamic history from 1499 to 1881.
const eighteenth = JSON.parse(readFileSync("data/research/church-history-events-4.json", "utf8")) as EventInventory; // Church history from 595 to 1282.
const nineteenth = JSON.parse(readFileSync("data/research/jewish-events-13.json", "utf8")) as EventInventory; // Jewish history, 118 to 1290.
const twentieth = JSON.parse(readFileSync("data/research/church-history-events-5.json", "utf8")) as EventInventory; // Church history, 1296 to 1545.
const twentyFirst = JSON.parse(readFileSync("data/research/church-history-events-6.json", "utf8")) as EventInventory; // The Reformation from 1517 to 1600.
const twentySecond = JSON.parse(readFileSync("data/research/church-history-events-7.json", "utf8")) as EventInventory; // The early church from 95 to 324, and later finds of its books and art.
const twentyThird = JSON.parse(readFileSync("data/research/church-history-events-8.json", "utf8")) as EventInventory; // Christian history, mostly 1602 to 1799.
const bookOfMormon = JSON.parse(readFileSync("data/research/latter-day-saint-events-3.json", "utf8")) as EventInventory; // The Book of Mormon’s own story, by its own count of years.
const jaredites = JSON.parse(readFileSync("data/research/latter-day-saint-events-4.json", "utf8")) as EventInventory; // The Jaredites, whose years are unknown, and more of Jesus’ visit to the Nephites.
const saints = JSON.parse(readFileSync("data/research/latter-day-saint-events.json", "utf8")) as EventInventory;
const church = JSON.parse(readFileSync("data/research/church-history-events.json", "utf8")) as EventInventory;
const world = JSON.parse(readFileSync("data/research/world-history-events.json", "utf8")) as EventInventory;
const verses = new Map((JSON.parse(readFileSync("data/texts/catalog.json", "utf8")) as TextCatalog).books.filter(book => book.work === "tanakh" || book.work === "nt" || book.work === "quran" || book.work === "book-of-mormon")
  .flatMap(book => (JSON.parse(readFileSync(`data/texts/${book.work}/${book.slug}.json`, "utf8")) as BookFile).verses.map(verse => [verse.osisId, verse.translation ?? ""] as const)));
const check = (value: EventInventory) => eventInventoryIssues(value, osis => verses.get(osis), [...historicalEvents, ...(value === second ? jewish.events : value === fourth || value === fifth ? [...jewish.events, ...second.events] : value === prophets ? [...second.events, ...kings.events] : value === kings ? [...jewish.events, ...second.events, ...fourth.events, ...fifth.events] : [])]);
assert.deepEqual(check(inventory), []); assert.deepEqual(check(jewish), []); assert.deepEqual(check(second), []); assert.deepEqual(check(third), []); assert.deepEqual(check(fourth), []); assert.deepEqual(check(fifth), []); assert.deepEqual(check(sixth), []); assert.deepEqual(check(seventh), []); assert.deepEqual(check(eighth), []); assert.ok(seventh.events.every(event => event.detail && event.tags?.length)); assert.ok(sixth.events.every(event => event.detail && event.tags?.length)); assert.deepEqual(check(kings), []); assert.deepEqual(check(prophets), []); assert.deepEqual(check(christian), []); assert.deepEqual(check(islamic), []); assert.deepEqual(check(laterIslamic), []); assert.deepEqual(check(laterChurch), []); assert.deepEqual(check(earlierChurch), []); assert.deepEqual(check(moreLatterDaySaint), []); assert.deepEqual(check(moreIslamic), []); assert.deepEqual(check(islamicEmpires), []); assert.deepEqual(check(ninth), []); assert.deepEqual(check(tenth), []); assert.deepEqual(check(eleventh), []); assert.deepEqual(check(twelfth), []); assert.deepEqual(check(thirteenth), []); assert.deepEqual(check(fourteenth), []); assert.deepEqual(check(fifteenth), []); assert.deepEqual(check(sixteenth), []); assert.deepEqual(check(seventeenth), []); assert.deepEqual(check(eighteenth), []); assert.deepEqual(check(nineteenth), []); assert.deepEqual(check(twentieth), []); assert.deepEqual(check(twentyFirst), []); assert.deepEqual(check(twentySecond), []); assert.deepEqual(check(twentyThird), []); assert.deepEqual(check(bookOfMormon), []); assert.deepEqual(check(jaredites), []); assert.deepEqual(check(saints), []); assert.deepEqual(check(church), []);
assert.equal(new Set([...inventory.events, ...jewish.events, ...second.events, ...third.events, ...fourth.events, ...fifth.events, ...sixth.events, ...seventh.events, ...eighth.events, ...kings.events, ...prophets.events, ...christian.events, ...islamic.events, ...laterIslamic.events, ...laterChurch.events, ...earlierChurch.events, ...moreLatterDaySaint.events, ...moreIslamic.events, ...islamicEmpires.events, ...ninth.events, ...tenth.events, ...eleventh.events, ...twelfth.events, ...thirteenth.events, ...fourteenth.events, ...fifteenth.events, ...sixteenth.events, ...seventeenth.events, ...eighteenth.events, ...nineteenth.events, ...twentieth.events, ...twentyFirst.events, ...twentySecond.events, ...twentyThird.events, ...bookOfMormon.events, ...jaredites.events, ...saints.events, ...church.events].map(event => event.id)).size, inventory.events.length + jewish.events.length + second.events.length + third.events.length + fourth.events.length + fifth.events.length + sixth.events.length + seventh.events.length + eighth.events.length + kings.events.length + prophets.events.length + christian.events.length + islamic.events.length + laterIslamic.events.length + laterChurch.events.length + earlierChurch.events.length + moreLatterDaySaint.events.length + moreIslamic.events.length + islamicEmpires.events.length + ninth.events.length + tenth.events.length + eleventh.events.length + twelfth.events.length + thirteenth.events.length + fourteenth.events.length + fifteenth.events.length + sixteenth.events.length + seventeenth.events.length + eighteenth.events.length + nineteenth.events.length + twentieth.events.length + twentyFirst.events.length + twentySecond.events.length + twentyThird.events.length + bookOfMormon.events.length + jaredites.events.length + saints.events.length + church.events.length);
// GH #695: retain the existing stable, explicitly undated event and cite the
// primary folios and Rashi separately; the encounter is described as one day.
const bava = third.events.find(e => e.id === "event:bava-ben-buta-and-herod")!;
assert.deepEqual([bava.dating,bava.startYear,bava.endYear,bava.around],["undated",null,null,[-37,-20]]);
assert.deepEqual(bava.refs,["Deut.17.15","Eccl.10.20","Exod.22.27"]);
assert.match(bava.detail!,/prickly garland, interpreted by Rashi as animal hide placed around his eyes/);
assert.match(bava.detail!,/One day Herod/); assert.doesNotMatch(bava.detail!,/daily|crown of thorns/i);
assert(bava.evidence.some(e=>"source" in e&&e.source==="bavli-bava-batra-3b"));
assert(bava.evidence.some(e=>"source" in e&&e.source==="bavli-bava-batra"&&e.text==="יומא חד אתא ויתיב קמיה"));
assert(bava.evidence.some(e=>"source" in e&&e.source==="rashi-bava-batra-4a"&&e.text==="ועשה לו עטרה מעורו סביבות עיניו"));
const faithEvents = [inventory, jewish, second, third, fourth, fifth, sixth, seventh, eighth, kings, prophets, christian, islamic, laterIslamic, laterChurch, earlierChurch, moreLatterDaySaint, moreIslamic, islamicEmpires, ninth, tenth, eleventh, twelfth, thirteenth, fourteenth, fifteenth, sixteenth, seventeenth, eighteenth, nineteenth, twentieth, twentyFirst, twentySecond, twentyThird, bookOfMormon, jaredites, saints, church].flatMap(i=>i.events);
assert.ok(faithEvents.length >= 428);
assert.equal(world.events.length,99);
assert.deepEqual(check(world), []);
assert.equal(new Set([...faithEvents,...world.events].map(e=>e.id)).size,faithEvents.length+world.events.length);
for(const change of [(e: EventInventory["events"][number])=>{e.tradition="jewish";},(e: EventInventory["events"][number])=>{e.startYear=-2500;},(e: EventInventory["events"][number])=>{e.evidence=[{source:"metWriting",text:"2600 BCE"}];},(e: EventInventory["events"][number])=>{e.theology=true;}]){const bad=structuredClone(world);change(bad.events[0]);assert.ok(check(bad).length);}
assert.deepEqual([3760, 3761, 3762, 3830, 5787].map(commonYears), [[-2, -1], [-1, 1], [1, 2], [69, 70], [2026, 2027]]);
// The quoted verses name their edition, and what only faith can say is marked as belief.
assert.equal(jaredites.scripture, "The Book of Mormon, 1920 edition");
for (const event of jaredites.events) { assert.equal(event.theology === true, event.tags!.includes("theology"), event.id); if (/Jesus|\b(the Lord|God) (speaks|shows|answers)\b|vision|from a cloud/u.test(`${event.title} ${event.description} ${event.detail}`)) assert(event.theology, event.id); }
// Longer texts belong to a known event and rest on real verses, or on the words of a book its inventory cites.
const ids = new Set([...inventory.events, ...jewish.events, ...second.events, ...christian.events, ...islamic.events, ...laterIslamic.events, ...laterChurch.events, ...earlierChurch.events, ...moreLatterDaySaint.events, ...moreIslamic.events, ...islamicEmpires.events, ...ninth.events, ...tenth.events, ...eleventh.events, ...twelfth.events, ...thirteenth.events, ...fourteenth.events, ...fifteenth.events, ...sixteenth.events, ...seventeenth.events, ...eighteenth.events, ...nineteenth.events, ...twentieth.events, ...twentyFirst.events, ...twentySecond.events, ...twentyThird.events, ...bookOfMormon.events, ...jaredites.events, ...saints.events, ...church.events].map(event => event.id)), checkDetails = (value: EventDetails) => eventDetailIssues(value, ids, osis => verses.get(osis));
assert.deepEqual(checkDetails(details), []);
for (const { sources, events } of [inventory, jewish, second, christian, islamic, laterIslamic, laterChurch, earlierChurch, moreLatterDaySaint, moreIslamic, islamicEmpires, ninth, tenth, eleventh, twelfth, thirteenth, fourteenth, fifteenth, sixteenth, seventeenth, eighteenth, nineteenth, twentieth, twentyFirst, twentySecond, twentyThird, bookOfMormon, jaredites, saints, church]) for (const event of events) for (const item of details[event.id]?.evidence ?? []) assert.ok(Object.hasOwn(sources, item.source), `${event.id}: unknown source ${item.source}`);
for (const bad of [{ "event:nobody": details["event:creation"] }, { "event:creation": { ...details["event:creation"], refs: ["Gen.99.1"] } }, { "event:creation": { ...details["event:creation"], refs: [] } }, { "event:creation": { ...details["event:creation"], text: "Too short." } }, { "event:karbala": { ...details["event:karbala"], evidence: [] } }, { "event:karbala": { ...details["event:karbala"], evidence: [{ source: "muir-1883", text: " " }] } }] as EventDetails[]) assert.equal(checkDetails(bad).length, 1);
// Every number of years in the count is the number its verse gives.
const units = ["", "a", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const teens: Record<string, number> = { eleven: 11, thirteen: 13, fourteen: 14, fifteen: 15, seventeen: 17 };
const inWords = (text: string) => { let sum = 0, part = 0; for (const word of text.toLowerCase().split(/[^a-z]+/)) { if (word === "hundred") { sum += (part || 1) * 100; part = 0; } else if (word === "fourscore" || word === "threescore") part += word === "fourscore" ? 80 : 60; else if (word === "one") part += 1; else if (word in teens) part += teens[word]; else if (word === "eightieth") part += 80; else part += Math.max(0, units.indexOf(word)) + Math.max(0, tens.indexOf(word)) * 10; } return sum + part; };
const worded: Record<string, number> = { "event:death-of-sarah": 127, "event:torah-at-sinai": 0, "event:tabernacle-raised": 1, "event:first-temple-destroyed": 410 };
for (const event of jewish.events) if (event.reckoning) { const { years } = event.reckoning; if (event.id in worded) { if (event.id === "event:first-temple-destroyed") assert.equal(inWords(event.evidence[1].text.replace("first", "")), years); continue; }
  assert.equal(inWords(event.evidence[0].text.replace(/ (and begot|when|he departed).*| a son/g, "")), years, event.id); }
// Where a verse gives no plain number of years, the count is stated here: ordinals, the same year, and the next season.
const stated: Record<string, number> = { "flood-ends": 601, "promise-at-mamre": -1, "sodom-destroyed": 0, "first-passover": 0, "crossing-the-sea": 0, "manna-begins": 0, "battle-with-amalek": 0, "golden-calf": 0, "first-census": 1, "israel-leaves-sinai": 1, "death-of-aaron": 39, "fall-of-jericho": 0, "shishak-raids-jerusalem": 5, "samaria-falls-jewish-count": 6, "sennacherib-attacks-judah-jewish-count": 14, "scroll-found-jewish-count": 18 };
for (const event of [...fourth.events, ...fifth.events]) { const { years } = event.reckoning!, id = event.id.slice(6); if (id in stated) assert.equal(years, stated[id], id); else assert.equal(inWords(event.evidence[0].text), Math.abs(years), id); assert.ok(event.detail, id); }
// Both datings of an event use the same number of years from the same place in the story, except the fourth year of Solomon, where one count starts and the other ends.
for (const event of kings.events) { const pair = [...jewish.events, ...second.events, ...fourth.events, ...fifth.events].find(other => other.id === event.differs![0])!; assert.equal(event.title, pair.title); assert.ok(event.hebrewYear === undefined && pair.hebrewYear !== undefined, event.id);
  if (event.reckoning) { if (pair.id === "event:solomon-begins-the-temple") assert.equal(event.reckoning.years, 4); else assert.deepEqual({ ...pair.reckoning!, from: pair.reckoning!.from + "-historical" }, event.reckoning, event.id); } }
const counted: Record<string, number> = { "golden-calves-of-jeroboam": 0, "joash-repairs-the-temple": 23, "call-of-jeremiah": 13, "jeremiahs-scroll": 4, "ezekiels-vision": 4, "siege-of-jerusalem-begins": 9, "jeremiah-buys-a-field": 10, "nehemiahs-reforms": 12 };
assert.deepEqual(Object.fromEntries(prophets.events.filter(event => event.reckoning).map(event => [event.id.slice(6), event.reckoning!.years])), counted);
{ const copy = structuredClone(kings); copy.events.find(event => event.id === "event:birth-of-david-historical")!.startYear! += 1; assert.ok(check(copy).length); }
for (const change of [(event: EventInventory["events"][number]) => { event.hebrewYear! += 1; }, event => { event.startYear! += 1; }, event => { event.reckoning!.years += 1; }, event => { event.evidence[0].text = "not in the verse"; }, event => { event.differs = ["event:nobody"]; }] as ((event: EventInventory["events"][number]) => void)[]) {
  const copy = structuredClone(jewish); change(copy.events.find(event => event.id === "event:the-exodus")!); assert.ok(check(copy).length, change.toString()); }
const spoil = (change: (event: EventInventory["events"][number]) => void) => { const copy = structuredClone(inventory); change(copy.events[0]); return check(copy); };
for (const change of [
  (event: EventInventory["events"][number]) => { event.startYear = event.endYear = 571; }, event => { event.endYear = 575; }, event => { event.dating = "undated"; }, event => { event.around = [610, 622]; }, event => { event.dating = "undated"; event.startYear = event.endYear = null; }, event => { event.dating = "undated"; event.startYear = event.endYear = null; event.around = [622, 610]; },
  event => { event.evidence = []; }, event => { event.evidence[0] = { source: "nobody", text: "570" }; }, event => { event.refs = ["S999.1.1"]; }, event => { event.id = inventory.events[1].id; }, event => { event.title = " "; },
] as ((event: EventInventory["events"][number]) => void)[]) assert.ok(spoil(change).length, change.toString());
// Modern factual summaries are supplementary, source-located and never represented as copied quotations.
const corrected = laterIslamic.events.find(e => e.id === "event:timur-rules-samarkand")!;
assert.equal(corrected.dating, "approximate"); assert.deepEqual([corrected.startYear, corrected.endYear], [1369, 1370]);
for (const corrupt of [(e: typeof corrected) => {e.evidence = e.evidence.filter(item => "source" in item && item.kind === "factual-summary");}, (e: typeof corrected) => {const item = e.evidence.find(x => "source" in x && x.kind === "factual-summary")!; if ("source" in item) item.locator = "";}, (e: typeof corrected) => {const item = e.evidence.find(x => "source" in x && x.kind === "factual-summary")!; if ("source" in item) delete item.kind;}]) {
  const copy = structuredClone(laterIslamic); corrupt(copy.events.find(e => e.id === corrected.id)!); assert.ok(check(copy).length);
}
// Independent edition and modern chronology checks for the newly proposed timeline batch.
assert.equal(twentySecond.sources["schaff-2"].year, 1910);
assert.equal(twentyThird.sources["kurtz-2"].year, 1892);
assert.equal(twentyThird.sources["kurtz-3"].year, 1893);
for (const [events,id,start,end] of [
  [twentySecond.events,"event:constantine-defeats-licinius",324,324],
  [twentyThird.events,"event:mary-ward-schools-closed",1631,1631],
  [twentyThird.events,"event:philadelphian-society-london",1670,1697],
  [twentyThird.events,"event:elzevir-greek-new-testament",1624,1624],
] as const) {
  const found=events.find(e=>e.id===id)!;
  assert.deepEqual([found.startYear,found.endYear],[start,end]);
  assert(found.evidence.some(item=>"source" in item&&item.kind==="factual-summary"&&item.locator));
}
assert.equal(twentySecond.events.find(e=>e.id==="event:tatian-dies")?.dating,"undated");
assert(twentyThird.events.find(e=>e.id==="event:shakers-come-to-america")?.description.includes("small group"));
const approximateNarrative=bookOfMormon.events.filter(e=>e.dating==="approximate");
assert.equal(approximateNarrative.length,39);
assert(approximateNarrative.every(e=>e.description.startsWith("Book of Mormon account: ")));
assert(bookOfMormon.events.find(e=>e.id==="event:bom-angel-stops-young-alma")?.theology);
assert(bookOfMormon.events.find(e=>e.id==="event:bom-three-disciples-survive")?.theology);
assert.equal(laterChurch.events.find(e => e.id === "event:immaculate-conception-defined")?.description.includes("from conception"), true);
assert.equal(seventh.events.find(e => e.id === "event:mendelssohn-translates-the-torah")?.title.includes("sample"), true);
const folder = process.argv[2];
if (folder) for (const { sources, events } of [inventory, jewish, second, third, fourth, fifth, sixth, seventh, eighth, kings, prophets, christian, islamic, laterIslamic, laterChurch, earlierChurch, moreLatterDaySaint, moreIslamic, islamicEmpires, ninth, tenth, eleventh, twelfth, thirteenth, fourteenth, fifteenth, sixteenth, seventeenth, eighteenth, nineteenth, twentieth, twentyFirst, twentySecond, twentyThird, bookOfMormon, jaredites, saints, church]) for (const event of events) for (const item of [...event.evidence, ...(details[event.id]?.evidence ?? [])]) {
  if (!("source" in item) || ("kind" in item && item.kind === "factual-summary")) continue;
  const text = readFileSync(join(folder, `${sources[item.source].url.split("/").at(-1)}.txt`), "utf8").replace(/\s+/g, " "), plain = (words: string) => words.replace(/[_=]/g, ""); // Gutenberg marks italics and bold with _ and =.
  assert.ok(plain(text).includes(plain(item.text)), `${event.id}: not in the source: ${item.text}`);
}
console.log(`Event inventory: ${inventory.events.length + jewish.events.length + second.events.length + third.events.length + fourth.events.length + fifth.events.length + sixth.events.length + seventh.events.length + eighth.events.length + kings.events.length + prophets.events.length + christian.events.length + islamic.events.length + laterIslamic.events.length + laterChurch.events.length + earlierChurch.events.length + moreLatterDaySaint.events.length + moreIslamic.events.length + islamicEmpires.events.length + ninth.events.length + tenth.events.length + eleventh.events.length + twelfth.events.length + thirteenth.events.length + fourteenth.events.length + fifteenth.events.length + sixteenth.events.length + seventeenth.events.length + eighteenth.events.length + nineteenth.events.length + twentieth.events.length + twentyFirst.events.length + twentySecond.events.length + twentyThird.events.length + bookOfMormon.events.length + jaredites.events.length + saints.events.length + church.events.length} events passed${folder ? ", quotations found in the books" : ""}.`);
