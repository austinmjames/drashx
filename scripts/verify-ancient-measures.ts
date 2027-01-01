import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { ancientMeasures, findMeasure, measureGroups, measureHref, measureSources, measureSpan, measuresNamed, searchMeasures } from "../lib/ancient-measures";
import { dryMeasures, sizeIsMetric, ukEquivalent, usEquivalent } from "../lib/measure-equivalents";
import { resourceSearch } from "../lib/resource-search";

// Every linked verse exists in the bundled texts.
const verses = new Set<string>();
for (const work of ["tanakh", "nt", "quran", "book-of-mormon"]) for (const slug of readdirSync(`data/texts/${work}`)) {
  const book = JSON.parse(readFileSync(`data/texts/${work}/${slug}`, "utf8"));
  for (const verse of book.verses) if (!verse.omittedInBase) verses.add(`${book.osis}.${verse.chapter}.${verse.number}`);
}
const units = new Set(["g", "kg", "cm", "m", "km", "L"]), kinds = measureGroups.flatMap(group => group.kinds);
assert.equal(new Set(ancientMeasures.map(entry => entry.id)).size, ancientMeasures.length);
for (const entry of ancientMeasures) {
  const at = entry.id;
  assert.match(at, /^[a-z]+(-[a-z]+)*$/);
  assert(kinds.includes(entry.kind), at);
  for (const value of [entry.name, entry.period, entry.region, entry.size, entry.text]) assert(value.trim(), at);
  assert(entry.text.length <= 330 && !/[<>]/.test(entry.text), at);
  // An unknown size is said in words: no range, and never a zero.
  assert(!/^0(?!\.)/.test(entry.size), at);
  if (entry.basis === "unknown" || entry.basis === "calendar") assert.equal(entry.range, null, at);
  if (entry.range) assert(units.has(entry.range.unit) && entry.range.low > 0 && entry.range.high > entry.range.low, at);
  if (entry.basis === "exact") assert(entry.relation, `${at}: a fixed size needs the rule that fixes it`);
  // Ancient money is metal or buying power, never a modern price.
  assert(!/[$£€]|dollar|\bcents?\b|\bUSD\b/i.test([entry.size, entry.relation, entry.text].join(" ")), at);
  assert(entry.refs.length, at);
  for (const ref of entry.refs) {
    const span = measureSpan(ref);
    assert(span, `${at}: ${ref}`);
    for (let verse = span.verse; verse <= span.endVerse; verse++) assert(verses.has(`${span.osis}.${span.chapter}.${verse}`), `${at}: ${ref}`);
  }
  for (const quote of entry.quotes) assert(measureSources[quote.source] && quote.article && quote.text.trim() && !/[$£]/.test(quote.text), at);
  for (const note of entry.notes) assert(note.url.startsWith("https://") && note.source && note.text, at);
  // Archaeology or a dictionary stands behind each estimate, not only our own arithmetic.
  if (entry.basis === "approximate") assert(entry.quotes.length + entry.notes.length, at);
}
// Relations agree with each other at both ends of the range.
const range = (id: string) => { const found = findMeasure(id)?.range; assert(found, id); return found; };
const about = (a: number, b: number, what: string) => assert(Math.abs(a / b - 1) < 0.12, `${what}: ${a} and ${b}`);
for (const [small, count, large, scale] of [["shekel", 3000, "talent", 1000], ["bath", 10, "homer", 1], ["omer", 10, "ephah", 1], ["seah", 3, "ephah", 1], ["kab", 18, "ephah", 1], ["hin", 6, "bath", 1], ["log", 12, "hin", 1], ["handbreadth", 6, "cubit", 1], ["finger", 4, "handbreadth", 1], ["span", 2, "cubit", 1], ["cubit", 2000, "sabbath-days-journey", 100000], ["gerah", 20, "shekel", 1], ["beka", 2, "shekel", 1], ["stadion", 8, "mile", 1000]] as const) {
  about(range(small).low * count / scale, range(large).low, `${small} to ${large}, low`);
  about(range(small).high * count / scale, range(large).high, `${small} to ${large}, high`);
}
assert.equal(range("long-cubit").low, range("cubit").low + range("handbreadth").low); assert.equal(range("long-cubit").high, range("cubit").high + range("handbreadth").high);
// US and British figures come from the same range. Nothing is given where no size is known.
const both = (id: string) => [usEquivalent(findMeasure(id)!), ukEquivalent(findMeasure(id)!)];
assert.deepEqual(both("cubit"), ["17–22 in", "44–56 cm"]);
assert.deepEqual(both("bath"), ["5.5–11 US liquid gallons", "21–40 L, or 4.6–8.8 imperial gallons"]);
assert.deepEqual(both("omer"), ["1.9–3.6 US dry quarts", "2.1–4 L, or 3.7–7 imperial pints"]);
// Dry goods use American dry units and liquids liquid ones. Every volume is one or the other, and says which.
const liquid = ["bath", "hin", "log", "metretes"];
for (const entry of ancientMeasures.filter(item => item.range?.unit === "L")) {
  assert.notEqual(dryMeasures.has(entry.id), liquid.includes(entry.id), entry.id);
  assert.match(usEquivalent(entry)!, dryMeasures.has(entry.id) ? /US (bushels|pecks|dry quarts)$/ : /US (liquid gallons|liquid quarts|fl oz)$/, entry.id);
}
for (const id of dryMeasures) assert.equal(range(id).unit, "L", id);
assert.deepEqual(["ephah", "homer", "modius", "choenix", "kab", "seah"].map(id => both(id)[0]), ["2.4–4.5 US pecks", "6–11 US bushels", "7.9–8.3 US dry quarts", "0.82–1 US dry quarts", "1.1–2.1 US dry quarts", "6.4–12 US dry quarts"]);
assert.deepEqual(both("log"), ["9.8–20 US fl oz", "0.29–0.58 L, or 10–20 imperial fl oz"]);
assert.deepEqual(both("talent"), ["75–100 lb", "34–47 kg, or 5.4–7.4 stone"]);
assert.deepEqual(both("denarius"), ["About 0.13 oz", "3.66–3.8 g"]);
assert.deepEqual(both("reed"), ["10–13 ft", "3.1–4 m"]); assert.deepEqual(both("mile"), ["0.91–0.93 mi", "1.47–1.5 km"]);
for (const entry of ancientMeasures) assert.equal(Boolean(usEquivalent(entry)) && Boolean(ukEquivalent(entry)), Boolean(entry.range), entry.id);
assert(sizeIsMetric(findMeasure("bath")!) && !sizeIsMetric(findMeasure("denarius")!) && !sizeIsMetric(findMeasure("beka")!) && !sizeIsMetric(findMeasure("kesitah")!));
// A shared name finds every unit that carries it.
const ids = (list: readonly { id: string }[]) => list.map(entry => entry.id).sort();
assert.deepEqual(ids(measuresNamed("pound")), ["litra", "mina", "mina-money"]);
assert.deepEqual(ids(measuresNamed("Measure")), ["bath", "choenix", "cor", "ephah", "metretes", "seah"]);
assert.deepEqual(ids(measuresNamed("farthing")), ["assarion", "quadrans"]);
for (const word of ["pound", "measure", "farthing"]) assert.deepEqual(ids(searchMeasures(word).slice(0, measuresNamed(word).length)), ids(measuresNamed(word)));
assert.equal(measuresNamed("שקל")[0]?.id, "shekel");
assert.equal(measuresNamed("δηναριον")[0]?.id, "denarius");
assert.equal(searchMeasures("widow’s mite")[0]?.id, "lepton");
assert.deepEqual(searchMeasures("zzzz"), []);
assert.equal(searchMeasures("  ").length, 0);
assert.equal(resourceSearch("cubit", [])[0]?.href, measureHref("cubit"));
assert.equal(resourceSearch("pound", [], true)[0]?.href, "/research/measures?q=pound");
assert(readFileSync("data/research/NOTICE.md", "utf8").includes("ancient-measures.json"));
console.log(`PASS ancient measures: ${ancientMeasures.length} entries`);
