// Claude (#197): regression tests for the scripture reference index helper.
// Synthetic fixtures only; no database, network or project data.
import assert from "node:assert/strict";
import { parseReference } from "../lib/references";
import {
  buildScriptureReferenceIndex,
  referenceIndexSourceFromExport,
  scanScriptureReferences,
  type IndexArticle,
  type IndexNote,
} from "../lib/scripture-reference-index";

const labels = (notes: IndexNote[], articles: IndexArticle[] = []) =>
  buildScriptureReferenceIndex({ commentary: notes, articles }).entries.map(entry => entry.label);
const note = (body: string): IndexNote => ({ body });
const scanKeys = (text: string) => scanScriptureReferences(text).map(ref => `${ref.osis} ${ref.chapter}:${ref.verseStart}-${ref.verseEnd}`);
const doc = (...paragraphs: unknown[]) => ({ type: "doc", content: paragraphs });
const para = (...children: unknown[]) => ({ type: "paragraph", content: children });
const text = (value: string, marks?: unknown[]) => ({ type: "text", text: value, ...(marks ? { marks } : {}) });

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

// Empty and degenerate input.
assert.deepEqual(buildScriptureReferenceIndex({}), { entries: [], skipped: [] });
assert.deepEqual(buildScriptureReferenceIndex({ commentary: [], articles: [] }), { entries: [], skipped: [] });
assert.deepEqual(labels([note(""), note("   \n\n "), { body: null }, {}]), []);
assert.deepEqual(scanScriptureReferences(""), []);
assert.deepEqual(scanScriptureReferences(undefined as unknown as string), []);
assert.deepEqual(labels([note("No citations here, only the numbers 1, 2:30 and 10:30.")]), []);

// Equivalent spellings merge into one entry: abbreviations, full names, Hebrew,
// transliteration, punctuation, and a one-verse range.
{
  const { entries } = buildScriptureReferenceIndex({
    commentary: [note("See Gen 1:1, Genesis 1:1, Gn. 1:1, Bereishis 1:1, בראשית א:א and Gen 1:1-1.")],
    articles: [{ body: "(GENESIS 1:1)" }],
  });
  assert.equal(entries.length, 1);
  assert.equal(entries[0].label, "Genesis 1:1");
  assert.equal(entries[0].count, 7);
  assert.deepEqual(entries[0].sources, { commentary: 6, articles: 1 });
}

// Ranges: dash variants agree, a range is distinct from a single verse, a
// one-verse "range" equals the verse, and ranges are not expanded.
assert.deepEqual(scanKeys("Mt 5:3-10; Matt 5:3–10; Matt 5:3 - 10; Matt 5:3—10"), Array(4).fill("Matt 5:3-10"));
assert.deepEqual(labels([note("Matt 5:3-3, Matt 5:3, Matt 5:3-10, Matt 5:4")]), ["Matthew 5:3", "Matthew 5:3-10", "Matthew 5:4"]);

// Canonical order: Tanakh then New Testament in catalog order, then chapter,
// first verse, last verse; independent of the order the text mentions them.
{
  const body = "Rev 1:1. Mt 5:3. Gen 2:4. Gen 1:2. Ps 23:1. Gen 1:1-3. Gen 1:1. 2 Kgs 1:1. 1 Kgs 2:4. Gen 1:1-2. Mal 3:1. Rom 8:1.";
  const order = buildScriptureReferenceIndex({ commentary: [note(body)] }).entries.map(entry => `${entry.ref.osis} ${entry.ref.chapter}:${entry.ref.verseStart}-${entry.ref.verseEnd}`);
  assert.deepEqual(order, [
    "Gen 1:1-1", "Gen 1:1-2", "Gen 1:1-3", "Gen 1:2-2", "Gen 2:4-4",
    "1Kgs 2:4-4", "2Kgs 1:1-1", "Mal 3:1-1", "Ps 23:1-1", "Matt 5:3-3", "Rom 8:1-1", "Rev 1:1-1",
  ]);
  // Same result whichever way the notes are ordered or split.
  const parts = body.split(". ").map(part => note(`${part}.`));
  const forward = buildScriptureReferenceIndex({ commentary: parts }).entries.map(entry => entry.key);
  const backward = buildScriptureReferenceIndex({ commentary: [...parts].reverse() }).entries.map(entry => entry.key);
  assert.deepEqual(forward, backward);
  assert.deepEqual(forward, order.map(key => forward[order.indexOf(key)]));
}

// Unicode and RTL: Hebrew numerals (with and without gershayim), pointed book
// names, bidi isolates and marks, no-break spaces, decomposed Greek.
assert.deepEqual(scanKeys("בראשית טו:טז"), ["Gen 15:16-16"]);
assert.deepEqual(scanKeys("בראשית ט״ו:ט״ז"), ["Gen 15:16-16"]);
assert.deepEqual(scanKeys("בְּרֵאשִׁית א:א"), ["Gen 1:1-1"]);
assert.deepEqual(scanKeys("see \u2067בראשית א:א\u2069 and \u200fבראשית א:ב\u200f"), ["Gen 1:1-1", "Gen 1:2-2"]);
// Direction marks inside the number itself, as RTL editors insert around a colon or dash.
assert.deepEqual(scanKeys("בראשית א\u200f:\u200fא"), ["Gen 1:1-1"]);
assert.deepEqual(scanKeys("Gen 1\u200e:\u200e1\u200e-\u200e3"), ["Gen 1:1-3"]);
assert.deepEqual(scanKeys("\u2067בראשית\u2069 \u2067ט״ו\u200f:\u200fט״ז\u2069"), ["Gen 15:16-16"]);
assert.deepEqual(scanKeys("Gen\u00a01:1 and Gen\u20071:2"), ["Gen 1:1-1", "Gen 1:2-2"]);
assert.deepEqual(scanKeys("Ματθαῖος 5:3"), ["Matt 5:3-3"]);
assert.deepEqual(scanKeys("Ματθαι\u0342ος 5:3".normalize("NFD")), ["Matt 5:3-3"]);
assert.deepEqual(scanKeys("The 1 Kgs 2:4 and Song of Songs 2:1 and 2 Kings 1:1."), ["1Kgs 2:4-4", "Song 2:1-1", "2Kgs 1:1-1"]);
assert.deepEqual(scanKeys("(Gen.1:1) and [Ps 23:1];"), ["Gen 1:1-1", "Ps 23:1-1"]);
assert.deepEqual(scanKeys("Gen 1 : 1"), ["Gen 1:1-1"]);

// Precision: ordinary prose, times and ratios are not references, even though
// "is" and "am" are real book aliases. Lowercase Latin names are not matched.
assert.deepEqual(scanKeys("The ratio is 5:3 and we meet at 10:30 am, 6:30 am, v1.2:3, ref 12:34:56."), []);
assert.deepEqual(scanKeys("gen 1:1 and mt 5:3 and ps 23:1"), []);
assert.deepEqual(scanKeys("Gen 1:1:2"), []);
assert.deepEqual(scanKeys("Gen 0:1, Gen 1:0, Gen 1:301, Gen 201:1"), []);
assert.deepEqual(scanKeys("Gen 1:1a and Gen 1:1b-2a"), []);
assert.deepEqual(scanKeys("constructor 1:1, __proto__ 2:2, toString 3:3"), []);
assert.deepEqual(scanKeys("Genesis"), []);
assert.deepEqual(scanKeys("Genesis 1"), []);

// A reference needs its own book name and never spans a line or paragraph.
assert.deepEqual(scanKeys("Gen 1:1, 3 and later 2:3 and v. 4"), ["Gen 1:1-1"]);
assert.deepEqual(scanKeys("Gen\n1:1"), []);
assert.deepEqual(scanKeys("see Gen\r\n1:1"), []);

// A passage across chapters is one entry, after the shorter passage that starts at the same verse. A reversed range is reported, never guessed.
{
  const index = buildScriptureReferenceIndex({
    commentary: [note("Gen 1:5-3 is odd, but Gen 1:1–2:3 is the creation account and Gen 1:31 closes it.")],
  });
  assert.deepEqual(index.entries.map(entry => entry.label), ["Genesis 1:1-2:3", "Genesis 1:31"]);
  assert.deepEqual(index.skipped, [
    { text: "Gen 1:5-3", reason: "reversed-range", source: "commentary" },
  ]);
  const same = (body: string) => buildScriptureReferenceIndex({ commentary: [note(body)] });
  const merged = same("Gen 1:1–2:3; Genesis 1:1 - 2:3; בראשית א:א–ב:ג; Gen 1:1-31; Gen 1:1");
  assert.deepEqual(merged.entries.map(entry => [entry.label, entry.count]), [["Genesis 1:1", 1], ["Genesis 1:1-31", 1], ["Genesis 1:1-2:3", 3]]);
  assert.equal(merged.entries[2].key, "Gen|1|1|3|2");
  assert.deepEqual(labels([note("Gen 1:1-1:5 and 1 Kgs 2:46–3:1, then Gen 1:1–2:3.")]), ["Genesis 1:1-5", "Genesis 1:1-2:3", "I Kings 2:46-3:1"]);
  assert.deepEqual(same("Gen 2:3-1:1").skipped.map(row => row.text), ["Gen 2:3-1:1"]);
  // A range that goes on is never cut short, and Hebrew numerals are compared as numbers.
  const left = (body: string) => { const found = same(body); return [found.entries.map(entry => entry.label), found.skipped.map(row => [row.text, row.reason])]; };
  for (const body of ["Gen 1:1-2:3a", "Gen 1:1-2:3-4", "Gen 1:1-3-4", "Gen 1:1-2a", "Gen 1:1–2:3–3:4", "בראשית א:א-ב:ג-ד", "בראשית א:א-ב:ג-ג:ד"]) assert.deepEqual(left(`See ${body} there.`), [[], [[body, "unread-range"]]], body);
  for (const body of ["בראשית א:ה-ג", "בראשית ב:ג-א:א", "Gen 2:3-1:1", "Gen 1:5-3"]) assert.deepEqual(left(body), [[], [[body, "reversed-range"]]], body);
  assert.deepEqual(left("בראשית א:ט-יא, בראשית א:ט״ו-ט״ז"), [["Genesis 1:9-11", "Genesis 1:15-16"], []]);
  assert.deepEqual(left("Gen 1:1 - 3rd day; Gen 1:2 - 2026; Gen 1:3 – see; Gen 1:4-"), [["Genesis 1:1", "Genesis 1:2", "Genesis 1:3", "Genesis 1:4"], []]);
  assert.deepEqual(labels([note("Genesis 1:1 - Exodus 2:3; בראשית א:א-ב: וכן")]), ["Genesis 1:1", "Genesis 1:1-2", "Exodus 2:3"]);
}

// Rich documents: marks split text nodes, blocks are separate, footnote markers
// and footnote bodies behave, and malformed documents fall back or are ignored.
{
  const marked = { body_doc: doc(para(text("As in Gen "), text("1:1", [{ type: "bold" }]), text("{{fn:1}} and "), text("Ps 23:1", [{ type: "italic" }]))), commentary_footnotes: [{ body: "Compare Ex 3:14." }] };
  assert.deepEqual(labels([marked]), ["Genesis 1:1", "Exodus 3:14", "Psalms 23:1"]);
  assert.deepEqual(labels([{ body_doc: doc(para(text("Gen")), para(text("1:1"))) }]), []);
  assert.deepEqual(labels([{ body_doc: doc(para(text("Gen"), { type: "hardBreak" }, text("1:1"))) }]), []);
  assert.deepEqual(labels([{ body_doc: doc({ type: "bulletList", content: [{ type: "listItem", content: [para(text("Gen 1:1"))] }, { type: "listItem", content: [para(text("Gen 1:2"))] }] }) }]), ["Genesis 1:1", "Genesis 1:2"]);
  assert.deepEqual(labels([{ body: "Gen 1:1", body_doc: { type: "paragraph" } }]), ["Genesis 1:1"]);
  assert.deepEqual(labels([{ body: "Gen 1:1", body_doc: "not a document" }]), ["Genesis 1:1"]);
  assert.deepEqual(labels([{ body: "Gen 1:1", body_doc: doc(para(text("Gen 1:2"))) }]), ["Genesis 1:2"]); // the document wins, as in the export
  assert.deepEqual(labels([{ body_doc: doc(null, 5, "x", { type: "text" }, { type: "articleReference", attrs: { label: "Gen 9:9" } }) }]), []);
  let deep: unknown = para(text("Gen 1:1"));
  for (let level = 0; level < 100; level++) deep = { type: "blockquote", content: [deep] };
  assert.deepEqual(labels([{ body_doc: doc(deep) }]), []); // deeper than the export renderer allows
}

// Lemma and title are printed with a note, so they count; a hidden article
// title is not printed, so it does not. Sources are counted separately.
{
  const index = buildScriptureReferenceIndex({
    commentary: [{ lemma: "Gen 1:1", title: "Ps 1:1", body: "Gen 1:1" }],
    articles: [
      { title: "On Isa 40:1", body: "Gen 1:1 and Isa 40:1" },
      { title: "Hidden Job 3:1", hide_title: true, body: "none" },
    ],
  });
  assert.deepEqual(index.entries.map(entry => [entry.label, entry.count, entry.sources]), [
    ["Genesis 1:1", 3, { commentary: 2, articles: 1 }],
    ["Isaiah 40:1", 2, { commentary: 0, articles: 2 }],
    ["Psalms 1:1", 1, { commentary: 1, articles: 0 }],
  ]);
}

// Every label round-trips through the shared parser, so the index and the
// reader search agree on what a reference is.
{
  const sample = "Gen 1:1-3; Exod 3:14; 1 Kgs 2:4; Ps 119:176; Song of Songs 2:1; Isa 53:5; Matt 5:3-10; 1 Cor 13:4; Rev 22:21; בראשית ט״ו:ט״ז";
  for (const entry of buildScriptureReferenceIndex({ commentary: [note(sample)] }).entries) {
    assert.deepEqual(parseReference(entry.label), entry.ref, `${entry.label} did not round-trip`);
    assert.equal(entry.key, `${entry.ref.osis}|${entry.ref.chapter}|${entry.ref.verseStart}|${entry.ref.verseEnd}`);
  }
}

// Input is not mutated, and the result is the same on repeated calls.
{
  const input = deepFreeze({ commentary: [{ body: "Rev 1:1 and Gen 1:1", commentary_footnotes: [{ body: "Ps 1:1" }] }], articles: [{ title: "T", body: "Mal 3:1" }] });
  const first = buildScriptureReferenceIndex(input);
  assert.deepEqual(buildScriptureReferenceIndex(input), first);
  assert.deepEqual(first.entries.map(entry => entry.label), ["Genesis 1:1", "Malachi 3:1", "Psalms 1:1", "Revelation 1:1"]);
}

// Large input stays fast and linear enough for a whole book.
{
  const started = performance.now();
  const body = "As Gen 1:1 and Exod 3:14 show, see Ps 23:1 and also the long digression 1234567890 : ".repeat(4000);
  const index = buildScriptureReferenceIndex({ commentary: [note(body)] });
  assert.equal(index.entries.length, 3);
  assert.equal(index.entries[0].count, 4000);
  assert.ok(performance.now() - started < 3000, "reference scan was too slow");
}

// Adapter: copies printable fields only. Discussion replies and other data
// attached to a note are never indexed, and verse headings are not citations.
{
  const intro = (body: string, extra: object = {}) => ({ body, ...extra });
  const data = {
    projectIntros: [intro("Project: Gen 1:1")],
    chapters: [{
      bookIntros: [intro("Book: Exod 1:1")],
      parshahArticleGroups: [{ title: "Parshah", articles: [intro("Parshah: Lev 1:1")] }],
      chapterIntro: intro("Chapter: Num 1:1"),
      verses: [{
        label: "1", reference: "Deut 9:9", original: "Josh 9:9", translation: "Judg 9:9",
        footnotes: [{ sort_order: 1, body: "Ruth 9:9" }],
        notes: [{
          id: 1, kind: "lemma", title: null, lemma: null, body: "Note: Isa 1:1",
          commentary_footnotes: [{ sort_order: 1, body: "Foot: Jer 1:1" }],
          discussions: [{ author_id: "synthetic", body: "Reply: Ezek 9:9" }],
          replies: [{ body: "Reply: Hos 9:9" }],
        }],
      }],
    }],
  };
  const source = referenceIndexSourceFromExport(data as unknown as Parameters<typeof referenceIndexSourceFromExport>[0]);
  assert.equal(JSON.stringify(source).includes("Ezek"), false);
  assert.equal(JSON.stringify(source).includes("Hos"), false);
  assert.deepEqual(Object.keys(source.commentary![0]).sort(), ["body", "body_doc", "commentary_footnotes", "lemma", "title"]);
  const entries = buildScriptureReferenceIndex(source).entries;
  assert.deepEqual(entries.map(entry => entry.label), ["Genesis 1:1", "Exodus 1:1", "Leviticus 1:1", "Numbers 1:1", "Isaiah 1:1", "Jeremiah 1:1"]);
  assert.deepEqual(entries.map(entry => entry.sources.articles > 0), [true, true, true, true, false, false]);
  // Only the intros the export prints: legacy single-intro fields work too.
  const legacy = referenceIndexSourceFromExport({ projectIntro: intro("Gen 2:1"), chapters: [{ bookIntro: intro("Gen 3:1"), chapterIntros: [], verses: [] }] } as unknown as Parameters<typeof referenceIndexSourceFromExport>[0]);
  assert.deepEqual(buildScriptureReferenceIndex(legacy).entries.map(entry => entry.label), ["Genesis 2:1", "Genesis 3:1"]);
  assert.deepEqual(referenceIndexSourceFromExport({ chapters: [] }), { commentary: [], articles: [] });
}

console.log("Scripture reference index verified.");
