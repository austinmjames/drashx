/** Add a folder of the cited books, named by Gutenberg number, to check every quotation: tsx scripts/verify-event-inventory.ts <folder> */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { eventInventoryIssues, type EventInventory } from "../lib/event-inventory";
import type { BookFile, TextCatalog } from "./text-types";

const inventory = JSON.parse(readFileSync("data/research/event-inventory.json", "utf8")) as EventInventory;
const verses = new Set((JSON.parse(readFileSync("data/texts/catalog.json", "utf8")) as TextCatalog).books.filter(book => book.work === "quran" || book.work === "book-of-mormon")
  .flatMap(book => (JSON.parse(readFileSync(`data/texts/${book.work}/${book.slug}.json`, "utf8")) as BookFile).verses.map(verse => verse.osisId)));
const check = (value: EventInventory) => eventInventoryIssues(value, osis => verses.has(osis));
assert.deepEqual(check(inventory), []);
const spoil = (change: (event: EventInventory["events"][number]) => void) => { const copy = structuredClone(inventory); change(copy.events[0]); return check(copy); };
for (const change of [
  (event: EventInventory["events"][number]) => { event.startYear = event.endYear = 571; }, event => { event.endYear = 575; }, event => { event.dating = "undated"; },
  event => { event.evidence = []; }, event => { event.evidence[0].source = "nobody"; }, event => { event.refs = ["S999.1.1"]; }, event => { event.id = inventory.events[1].id; }, event => { event.title = " "; },
] as ((event: EventInventory["events"][number]) => void)[]) assert.ok(spoil(change).length, change.toString());
const folder = process.argv[2];
if (folder) for (const event of inventory.events) for (const item of event.evidence) {
  const text = readFileSync(join(folder, `${inventory.sources[item.source].url.split("/").at(-1)}.txt`), "utf8").replace(/\s+/g, " ");
  assert.ok(text.includes(item.text), `${event.id}: not in the source: ${item.text}`);
}
console.log(`Event inventory: ${inventory.events.length} events passed${folder ? ", quotations found in the books" : ""}.`);
