// Claude (#196): synthetic tests wiring the TOC collector to the real print model.
import { exportOutline, MAX_OUTLINE_ENTRIES } from "../lib/export-outline";
import { sectionsForPrint } from "../lib/project-export-content";
import { collectTocEntries } from "../lib/toc-entries";
import { defaultsForExport } from "../lib/project-export-options";
import type { ExportData } from "../lib/project-export-data";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const book = (id: number, title: string, language: string) => ({ id, title, language }) as never;
const chapter = (b: unknown, number: number, verses: { original?: string; translation?: string; notes?: unknown[] }[]) =>
  ({ book: b, number, verses: verses.map((v, i) => ({ label: String(i + 1), original: v.original ?? "", translation: v.translation ?? "", notes: v.notes ?? [], footnotes: [] })) }) as never;
const data = (chapters: unknown[]): ExportData => ({ title: "Synthetic", chapters, matter: [], notices: [] }) as never;
const options = { ...defaultsForExport("Synthetic", [1, 2, 3]) };

const genesis = book(1, "Genesis", "he"), exodus = book(2, "Exodus", "he"), john = book(3, "John", "grc");
const project = data([
  chapter(genesis, 1, [{ original: "בְּרֵאשִׁית", translation: "In the beginning" }]),
  chapter(genesis, 2, [{ translation: "Thus" }]),
  chapter(exodus, 1, [{}, {}]),
  chapter(john, 1, [{ original: "Ἐν ἀρχῇ", translation: "In the beginning" }]),
]);
const out = exportOutline(project, options);
const labels = out.entries.map(e => e.label);
assert(!out.truncated, "small outline is not truncated");
assert(!labels.some(l => /Exodus/.test(l)), "a book with nothing printable is not listed");
assert(labels.some(l => /Genesis/.test(l)) && labels.some(l => /John/.test(l)), "printed books are listed");
assert(labels.findIndex(l => /Genesis/.test(l)) < labels.findIndex(l => /John/.test(l)), "book order follows the selection");

// Same ordered model as the PDF: entries equal the collector over the exact sections.
const printable = data((project.chapters as never[]).filter((_, i) => i !== 2));
assert(JSON.stringify(out.entries) === JSON.stringify(collectTocEntries(sectionsForPrint(printable, options))), "outline equals collector over the print sections");
const sections = sectionsForPrint(printable, options);
assert(out.entries.every(e => e.sectionIndex >= 0 && e.sectionIndex < sections.length), "every entry points at a printed section");

// Repeated chapter labels (chapter 1 of two books) keep unique ids.
const ids = out.entries.map(e => e.id);
assert(new Set(ids).size === ids.length, "ids are unique even when chapter labels repeat");
assert(out.entries.filter(e => e.kind === "chapter").length >= 2, "chapters from different books both appear");

// Direction follows the heading's own script.
const hebrewTitled = exportOutline(data([chapter(book(9, "בראשית", "he"), 1, [{ translation: "x" }])]), options);
assert(hebrewTitled.entries.some(e => e.label.includes("בראשית") && e.direction === "rtl"), "Hebrew heading is rtl");
const greekTitled = exportOutline(data([chapter(book(8, "Ἰωάννης", "grc"), 1, [{ translation: "x" }])]), options);
assert(greekTitled.entries.some(e => e.label.includes("Ἰωάννης") && e.direction === "ltr"), "Greek heading is ltr");

// Body text never reaches the outline.
const secret = data([chapter(genesis, 1, [{ original: "SECRET-ORIG", translation: "SECRET-TEXT", notes: [{ id: 1, kind: "note", title: "SECRET-TITLE", lemma: null, body: "SECRET-NOTE", commentary_footnotes: [] }] }])]);
assert(!/SECRET/.test(JSON.stringify(exportOutline(secret, options))), "verse and note text stay out of the outline");

// Empty selection gives an empty outline; input is not mutated.
assert(exportOutline(data([chapter(exodus, 1, [{}])]), options).entries.every(e => e.kind === "section"), "nothing printable gives no book or chapter entries");
const before = JSON.stringify(project);
exportOutline(project, options);
assert(JSON.stringify(project) === before, "input is not mutated");

// Cap.
const many = data(Array.from({ length: MAX_OUTLINE_ENTRIES + 50 }, (_, i) => chapter(genesis, i + 1, [{ translation: "x" }])));
const capped = exportOutline(many, options);
assert(capped.entries.length === MAX_OUTLINE_ENTRIES && capped.truncated, "long outlines are capped and flagged");
const total = collectTocEntries(sectionsForPrint(many, options)).length;
const fits = exportOutline(data((many.chapters as never[]).slice(0, 10)), options);
assert(!fits.truncated && fits.entries.length < MAX_OUTLINE_ENTRIES && total > MAX_OUTLINE_ENTRIES, "short outlines are not flagged");
const fixed = collectTocEntries(sectionsForPrint(data([chapter(genesis, 1, [{ translation: "x" }])]), options)).length;
const exact = exportOutline(data(Array.from({ length: MAX_OUTLINE_ENTRIES - fixed + 1 }, (_, i) => chapter(genesis, i + 1, [{ translation: "x" }]))), options);
assert(exact.entries.length === MAX_OUTLINE_ENTRIES && !exact.truncated, "exactly the cap is not truncated");
console.log("export outline checks passed");
