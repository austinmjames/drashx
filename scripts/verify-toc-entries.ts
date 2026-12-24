// Claude (#196): synthetic tests for the table-of-contents entry collector.
import { collectTocEntries, labelDirection } from "../lib/toc-entries";
import { sectionsForPrint, type PrintSection } from "../lib/project-export-content";
import { defaultsForExport } from "../lib/project-export-options";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const sec = (title: string, chapter?: number): PrintSection => ({ title, folio: "arabic", startOnRecto: false, chapter, blocks: [{ html: "<p>BODY-SECRET</p>", notes: ["NOTE-SECRET"] }] });

const sections = [sec("Title"), sec("Preface"), sec("Genesis", 1), sec("Genesis", 2), sec("Exodus", 1), sec("Appendix")];
const entries = collectTocEntries(sections);
assert(JSON.stringify(entries.map(e => [e.depth, e.kind, e.label])) === JSON.stringify([
  [1, "section", "Title"], [1, "section", "Preface"],
  [1, "book", "Genesis"], [2, "chapter", "Genesis 1"], [2, "chapter", "Genesis 2"],
  [1, "book", "Exodus"], [2, "chapter", "Exodus 1"], [1, "section", "Appendix"],
]), "ordered entries with book grouping");
assert(entries.map(e => e.id).join() === "toc-1,toc-2,toc-3,toc-4,toc-5,toc-6,toc-7,toc-8", "sequential stable ids");
assert(new Set(entries.map(e => e.id)).size === entries.length, "ids are unique");
assert(JSON.stringify(collectTocEntries(sections)) === JSON.stringify(entries), "deterministic");
assert(entries.filter(e => e.kind === "chapter").every(e => sections[e.sectionIndex].chapter !== undefined), "chapter entries point at chapter sections");
assert(entries[2].sectionIndex === 2 && entries[5].sectionIndex === 4, "book entry points at its first chapter section");

// Same book separated by other material gets its own heading again.
const split = collectTocEntries([sec("Genesis", 1), sec("Notes"), sec("Genesis", 2)]);
assert(split.map(e => e.kind).join() === "book,chapter,section,book,chapter", "book heading repeats after other material");

// RTL and mixed labels survive untouched.
const hebrew = collectTocEntries([sec("בְּרֵאשִׁית", 1), sec("הקדמה"), sec("Preface")]);
assert(hebrew[0].label === "בְּרֵאשִׁית" && hebrew[0].direction === "rtl", "Hebrew book label kept with rtl");
assert(hebrew[1].label === "בְּרֵאשִׁית 1" && hebrew[1].direction === "rtl", "Hebrew chapter label");
assert(hebrew[2].direction === "rtl" && hebrew[3].direction === "ltr", "directions are per entry");
assert(labelDirection("Genesis בראשית") === "ltr" && labelDirection("בראשית Genesis") === "rtl", "first strong letter decides");
assert(labelDirection("1:1") === "ltr", "neutral text defaults to ltr");
assert(collectTocEntries([sec("  Great \n  Gap\u0000 ")])[0].label === "Great Gap", "whitespace and control characters cleaned");
assert(collectTocEntries([sec("<b>x</b>")])[0].label === "<b>x</b>", "labels are plain text, escaping is the renderer's job");
assert(collectTocEntries([sec(""), sec("   ")]).length === 0, "blank titles are skipped");
assert(collectTocEntries([]).length === 0, "no sections, no entries");

// No page numbers and no body text anywhere in the output.
const out = JSON.stringify(entries);
assert(!/SECRET|page/i.test(out) && entries.every(e => !("page" in e)), "no body text or page numbers");
assert(Object.keys(entries[0]).sort().join() === "depth,direction,id,kind,label,sectionIndex", "only structural fields");

// Against sections the real exporter builds from synthetic data (private replies are not in ExportData).
const chapter = { book: { id: 1, title: "Genesis", chapterCount: 1, sort: 1, work: 1, language: "he" }, number: 1,
  verses: [{ label: "1", original: "בְּרֵאשִׁית", translation: "In the beginning", notes: [{ id: 1, kind: "note", title: null, lemma: null, body: "PRIVATE-NOTE-TEXT", commentary_footnotes: [] }], footnotes: [] }] };
const built = sectionsForPrint({ title: "Synthetic", chapters: [chapter], matter: [], notices: [] }, defaultsForExport("Synthetic", [1]));
const real = collectTocEntries(built);
assert(real.some(e => e.kind === "chapter" && e.label === "Genesis 1"), "real sections yield a chapter entry");
assert(real[0].label === "Synthetic" && real.at(-1)?.label === "Genesis 1", "title page first, chapter last");
assert(!JSON.stringify(real).includes("PRIVATE-NOTE-TEXT"), "note text never reaches entries");
frozenCheck();
function frozenCheck() { collectTocEntries(Object.freeze(sections.map(s => Object.freeze({ ...s })))); }

console.log("table of contents entry checks passed");
