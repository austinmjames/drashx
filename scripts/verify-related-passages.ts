import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import Module from "node:module";
import { formatSpan, hasRelatedPassages, parseSpan, spanHref, spanLabel, spansOverlap, type Topic } from "../lib/related-passages";
import { openingRelatedCollection, matchesRelatedCollection, parseRelatedCollection, relatedCollectionHref, hasRelatedCollectionData } from "../lib/related-passage-collection";
import { TOPIC_EXCLUDED } from "./topic-choices";
import { NT_BOOKS, TANAKH_BOOKS } from "./catalog";

const s = (text: string) => { const at = parseSpan(text); assert.ok(at, text); return at; };
for (const text of ["Gen.1.1", "Gen.1.1-3", "Gen.1.31-2.3", "1Cor.13.4-8"]) assert.equal(formatSpan(s(text)), text);
for (const text of ["", "Gen.1", "Gen.0.1", "Gen.1.3-1", "Gen.2.1-1.5", "../x.1.1", "Gen.1.1-3-4"]) assert.equal(parseSpan(text), null, text);
assert.ok(spansOverlap(s("Gen.1.31-2.3"), s("Gen.2.1"))); assert.ok(!spansOverlap(s("Gen.1.1-3"), s("Gen.1.4"))); assert.ok(!spansOverlap(s("Gen.1.1"), s("Exod.1.1")));
assert.equal(spanLabel(s("Gen.1.31-2.3"), "Genesis"), "Genesis 1:31–2:3");
assert.equal(spanHref(s("Gen.1.1-3"), "genesis"), "/read/genesis/1?v=1-3&resume=0"); assert.equal(spanHref(s("Gen.1.31-2.3"), "genesis"), "/read/genesis/1?v=31&resume=0");
assert.ok(hasRelatedPassages("Gen") && !hasRelatedPassages("Quran.1"));
assert.equal(openingRelatedCollection({ project: "judaism", religion: "Christianity" }), "tanakh");
assert.equal(openingRelatedCollection({ project: "christianity", religion: "Judaism" }), "bible");
assert.equal(openingRelatedCollection({ religion: "Catholic" }), "bible");
assert.equal(openingRelatedCollection({ religion: "Islam" }), "quran");
assert.equal(openingRelatedCollection({ religion: "Christianity", denomination: "Latter-day Saint" }), "latter-day-saint");
assert.equal(openingRelatedCollection({ legacy: "Jewish" }), "tanakh");
assert.equal(openingRelatedCollection({ religion: "None" }), "all");
assert.equal(openingRelatedCollection({}), "all");
assert.equal(parseRelatedCollection(["tanakh", "nt"]), null);
assert.equal(parseRelatedCollection("__proto__"), null);
assert.equal(parseRelatedCollection("all"), "all");
assert.ok(matchesRelatedCollection("Gen", "tanakh") && !matchesRelatedCollection("Matt", "tanakh"));
assert.ok(matchesRelatedCollection("Matt", "bible") && matchesRelatedCollection("Gen", "bible"));
assert.ok(matchesRelatedCollection("1Ne", "latter-day-saint") && !matchesRelatedCollection("1Ne", "bible"));
assert.ok(!hasRelatedCollectionData("quran") && !hasRelatedCollectionData("book-of-mormon"));
assert.equal(relatedCollectionHref("Isaiah 40:3", "all"), "/research/passages?q=Isaiah+40%3A3&collection=all");

// Every stored address must exist in the text DrashX shows.
const dir = "data/research/related/", read = <T,>(name: string) => JSON.parse(gunzipSync(readFileSync(dir + name)).toString("utf8")) as T;
const verses = new Set<string>();
for (const [work, books] of [["tanakh", TANAKH_BOOKS], ["nt", NT_BOOKS]] as const) for (const book of books) for (const verse of JSON.parse(readFileSync(`data/texts/${work}/${book.slug}.json`, "utf8")).verses) verses.add(`${book.osis}.${verse.chapter}.${verse.number}`);
const exists = (text: string) => { const at = s(text); assert.ok(verses.has(`${at.osis}.${at.chapter}.${at.verse}`) && verses.has(`${at.osis}.${at.endChapter}.${at.endVerse}`), `${text} is not in the library`); };
let links = 0;
for (const book of [...TANAKH_BOOKS, ...NT_BOOKS]) for (const [verse, list] of Object.entries(read<Record<string, string>>(`${book.osis}.json.gz`))) {
  exists(`${book.osis}.${verse}`); const items = list.split(" "); links += items.length;
  assert.ok(items.length <= 12 && new Set(items).size === items.length); items.forEach(exists);
}
assert.ok(links > 150_000);
const quotations = read<[string, string][]>("quotations.json.gz"), tanakh = new Set(TANAKH_BOOKS.map(book => book.osis));
for (const [nt, source] of quotations) { exists(nt); exists(source); assert.ok(!tanakh.has(s(nt).osis) && tanakh.has(s(source).osis)); }
// English numbering converted to the Hebrew Bible's.
const has = (a: string, b: string) => quotations.some(([x, y]) => x === a && y === b);
assert.ok(has("Matt.2.6", "Mic.5.1") && has("Matt.4.16", "Isa.8.23-9.1") && has("Matt.3.3", "Isa.40.3"));
const parallels = read<string[][]>("parallels.json.gz");
for (const group of parallels) { group.forEach(exists); assert.ok(new Set(group.map(text => s(text).osis)).size > 1); }
assert.ok(parallels.some(group => group.join(" ") === "Matt.24.1-25.46 Mark.13.1-37 Luke.21.5-36"));
const topics = read<Topic[]>("topics.json.gz");
assert.equal(new Set(topics.map(topic => topic.id)).size, topics.length);
for (const topic of topics) { assert.match(topic.id, /^[a-z-]+$/); assert.ok(topic.passages.length >= 3); for (const text of topic.passages) { exists(text); assert.ok(!TOPIC_EXCLUDED.has(text), `${topic.id} ${text}`); } }
assert.equal(readdirSync(dir).length, TANAKH_BOOKS.length + NT_BOOKS.length + 3);

async function lookups() {
  // `server-only` has no plain Node build.
  const loader = Module as unknown as { _load(id: string, ...rest: unknown[]): unknown }, load = loader._load;
  loader._load = function (id, ...rest) { return id === "server-only" ? {} : load.call(this, id, ...rest); };
  const { findTopic, passageText, relatedPassages, searchTopics } = await import("../lib/related-passages-server");
  const list = (items: { osis: string }[]) => items.map(at => formatSpan(at as never));
  const baptism = relatedPassages(s("Mark.1.9"));
  assert.deepEqual(list(baptism.parallels), ["Matt.3.13-17", "Mark.1.9-11", "Luke.3.21-23"]);
  assert.ok(!list(baptism.references).some(text => baptism.parallels.some(at => spansOverlap(at, s(text)))));
  // A verse inside a long discourse gets the closest grouping.
  assert.deepEqual(list(relatedPassages(s("Matt.5.4")).parallels), ["Matt.5.3-12", "Luke.6.20-26"]);
  // Quotations read both ways.
  assert.ok(list(relatedPassages(s("Isa.40.3")).quotations).includes("Matt.3.3")); assert.ok(list(relatedPassages(s("Matt.3.3")).quotations).includes("Isa.40.3"));
  assert.deepEqual(relatedPassages(s("Quran.1.1")), { parallels: [], quotations: [], references: [] });
  const jewish = relatedPassages(s("Isa.40.3"), "tanakh");
  assert.equal(jewish.quotations.length, 0);
  assert.ok(jewish.references.length && jewish.references.every(at => matchesRelatedCollection(at.osis, "tanakh")));
  assert.ok(list(relatedPassages(s("Isa.40.3"), "nt").quotations).includes("Matt.3.3"));
  assert.deepEqual(relatedPassages(s("Mark.1.9"), "tanakh").parallels, []);
  assert.deepEqual(relatedPassages(s("Mark.1.9"), "nt").parallels, baptism.parallels);
  assert.deepEqual(relatedPassages(s("Mark.1.9"), "all"), baptism);
  assert.deepEqual(relatedPassages(s("Mark.1.9"), "bible"), baptism);
  assert.deepEqual(relatedPassages(s("Gen.1.1"), "quran"), { parallels: [], quotations: [], references: [] });
  // Filtering after the 24-result cap would return only 6 NT references.
  const unfilteredRange = relatedPassages(s("Gen.1.1-20"));
  const filteredRange = relatedPassages(s("Gen.1.1-20"), "nt");
  assert.equal(unfilteredRange.references.filter(at => matchesRelatedCollection(at.osis, "nt")).length, 6);
  assert.equal(filteredRange.references.length, 24);
  assert.ok(filteredRange.references.every(at => matchesRelatedCollection(at.osis, "nt")));
  assert.equal(passageText(s("Gen.1.1-31"), 5)!.verses.length, 5); assert.ok(passageText(s("Gen.1.1-31"), 5)!.more); assert.ok(!passageText(s("Gen.1.31-2.3"), 9)!.more);
  assert.equal(passageText(s("Gen.1.31-2.3"), 9)!.verses.length, 4);
  assert.equal(searchTopics("שָׁלוֹם")[0].id, "peace"); assert.equal(searchTopics("desert")[0].id, "wilderness"); assert.deepEqual(searchTopics("zzzz"), []); assert.equal(searchTopics("").length, topics.length);
  assert.equal(findTopic("__proto__"), null);
  console.log(`Related passages: ${links} links, ${quotations.length} quotations, ${parallels.length} parallels, ${topics.length} topics.`);
}
void lookups();

import "./verify-verse-links";
