// Claude (#200): synthetic tests for the preflight empty-scope check.
import { describePreflight, exportPreflight, selectedBookIds } from "../lib/export-preflight";
import { sectionsForPrint } from "../lib/project-export-content";
import { hasPrintableChapter } from "../lib/project-export-options";
import type { ExportData } from "../lib/project-export-data";
import { defaultsForExport } from "../lib/project-export-options";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const chapterOf = (book: number, verses: { original?: string; translation?: string; notes?: unknown[] }[], extra: object = {}) => ({
  book: { id: book }, verses: verses.map(v => ({ original: v.original ?? "", translation: v.translation ?? "", notes: v.notes ?? [] })), ...extra,
});
const base = { ...defaultsForExport("Synthetic", [1, 2, 3]) };
const text = chapterOf(1, [{ original: "בְּרֵאשִׁית", translation: "In the beginning" }]);
const empty = (book: number) => chapterOf(book, [{}, {}]);

assert(JSON.stringify(exportPreflight({ chapters: [] }, base)) === JSON.stringify({ ok: false, findings: [{ code: "empty-manuscript" }] }), "no chapters is an empty manuscript");
assert(exportPreflight({ chapters: [empty(1), empty(2), empty(3)] }, base).findings[0]?.code === "empty-manuscript", "blank verses are an empty manuscript");

const full = exportPreflight({ chapters: [text, chapterOf(2, [{ translation: "x" }]), chapterOf(3, [{ original: "y" }])] }, base);
assert(full.ok && full.findings.length === 0, "complete selection passes");

const partial = exportPreflight({ chapters: [text, empty(2), chapterOf(3, [{ translation: "x" }])] }, base);
assert(!partial.ok && JSON.stringify(partial.findings) === JSON.stringify([{ code: "book-without-printable-content", position: 2 }]), "middle book flagged by position");
const missing = exportPreflight({ chapters: [text] }, base);
assert(JSON.stringify(missing.findings.map(f => f.code === "book-without-printable-content" && f.position)) === "[2,3]", "books with no chapters are flagged in order");

const originalOnly = { ...base, translation: false, bookIds: [1] };
assert(exportPreflight({ chapters: [chapterOf(1, [{ translation: "x" }])] }, originalOnly).findings[0]?.code === "empty-manuscript", "excluded translation does not count");
assert(exportPreflight({ chapters: [chapterOf(1, [{ translation: "x" }])] }, { ...base, original: false, bookIds: [1] }).ok, "included translation counts");
const noted = chapterOf(1, [{ notes: [{ marker: 1 }] }]);
assert(exportPreflight({ chapters: [noted] }, { ...base, bookIds: [1] }).ok, "notes count when commentary is on");
assert(!exportPreflight({ chapters: [noted] }, { ...base, commentary: false, bookIds: [1] }).ok, "notes do not count when commentary is off");
const articleOnly = chapterOf(1, [{}], { chapterIntros: [{ body: "a" }] });
assert(exportPreflight({ chapters: [articleOnly] }, { ...base, bookIds: [1] }).ok, "articles count when commentary is on");
assert(exportPreflight({ chapters: [articleOnly] }, { ...base, commentary: false, bookIds: [1] }).ok, "articles print whatever the commentary setting");

const book2 = { ...base, range: "book" as const, book: 2 };
assert(exportPreflight({ chapters: [text, chapterOf(2, [{ translation: "x" }])] }, book2).ok, "book range checks only the chosen book");
assert(exportPreflight({ chapters: [text] }, { ...base, range: "chapters", book: 2 }).findings[0]?.code === "empty-manuscript", "chapter range with nothing is empty");
assert(JSON.stringify(selectedBookIds({ range: "project", book: 0, bookIds: [3, 1, 3] })) === "[3,1]", "selection is ordered and deduplicated");

const secret = chapterOf(1, [{ original: "SECRET-HEBREW", translation: "SECRET-TEXT", notes: [{ body: "SECRET-REPLY" }] }]);
const run = () => JSON.stringify([exportPreflight({ chapters: [secret, empty(77)] }, { ...base, bookIds: [1, 77] }), exportPreflight({ chapters: [empty(77)] }, { ...base, bookIds: [77] })]);
assert(!/SECRET|77/.test(run()), "findings carry no text or ids");
assert(run() === run(), "deterministic");
exportPreflight(Object.freeze({ chapters: Object.freeze([Object.freeze(text)]) }), base);

// Advice text for the Export preview.
const emptyAdvice = describePreflight(exportPreflight({ chapters: [] }, base));
assert(emptyAdvice.blocking !== null && emptyAdvice.warnings.length === 0 && /cannot be built/.test(emptyAdvice.blocking), "empty selection blocks with an explanation");
assert(describePreflight({ ok: true, findings: [] }).blocking === null && describePreflight({ ok: true, findings: [] }).warnings.length === 0, "clean result has no advice");
const titled = describePreflight(partial, ["Genesis", "  Exodus \n title ", "Leviticus"]);
assert(titled.blocking === null && titled.warnings.length === 1 && titled.warnings[0].startsWith("\u201CExodus title\u201D has nothing printable") && /rest of the export is unaffected/.test(titled.warnings[0]), "mixed selection warns by title and keeps the rest");
assert(describePreflight(partial).warnings[0].startsWith("Book 2 in your selection"), "falls back to the position");
assert(describePreflight(partial, ["a", "x".repeat(200)]).warnings[0].includes("x".repeat(80)) && !describePreflight(partial, ["a", "x".repeat(200)]).warnings[0].includes("x".repeat(81)), "titles are cut at 80 characters");
assert(describePreflight(missing, ["Genesis"]).warnings.length === 2 && describePreflight(missing).warnings[1].startsWith("Book 3"), "one warning per empty book, in order");

// Mixed selection on the real printable export model: one printable book, one empty book.
const bookRow = (id: number, title: string) => ({ id, title, osis: id === 1 ? "Gen" : "Exod", chapterCount: 1, sort: id, work: 1, language: "he" });
const mixed: ExportData = {
  title: "Synthetic mixed export", matter: [], notices: ["existing notice"],
  chapters: [
    { book: bookRow(1, "Genesis"), number: 1, verses: [{ label: "1", original: "בְּרֵאשִׁית", translation: "In the beginning", footnotes: [], notes: [] }] },
    { book: bookRow(2, "Exodus"), number: 1, verses: [{ label: "1", original: "", translation: "", footnotes: [], notes: [] }] },
  ],
} as unknown as ExportData;
const mixedOptions = { ...base, range: "project" as const, bookIds: [1, 2] };
const snapshot = JSON.stringify(mixed);
const sectionsBefore = JSON.stringify(sectionsForPrint({ ...mixed, chapters: mixed.chapters.filter(c => hasPrintableChapter(c, mixedOptions)) }, mixedOptions));
const mixedAdvice = describePreflight(exportPreflight(mixed, mixedOptions), selectedBookIds(mixedOptions).map(id => mixed.chapters.find(c => c.book.id === id)?.book.title));
assert(mixedAdvice.blocking === null && mixedAdvice.warnings.length === 1 && mixedAdvice.warnings[0].includes("Exodus"), "mixed selection: warning for the empty book only");
assert(JSON.stringify(mixed) === snapshot, "advice never changes the export data or its notices");
const printable = mixed.chapters.filter(c => hasPrintableChapter(c, mixedOptions));
assert(printable.length === 1 && printable[0].book.id === 1, "the printable book still exports");
assert(JSON.stringify(sectionsForPrint({ ...mixed, chapters: printable }, mixedOptions)) === sectionsBefore, "print sections are identical with or without the preflight");
assert(!JSON.stringify(sectionsForPrint({ ...mixed, chapters: printable }, mixedOptions)).includes("nothing printable"), "warnings never reach the PDF sections");

// Empty selection on the real model: every book empty, so the export is blocked with the explanation.
const allEmpty = { ...mixed, chapters: [mixed.chapters[1]] } as unknown as ExportData;
const blocked = describePreflight(exportPreflight(allEmpty, { ...mixedOptions, bookIds: [2] }), ["Exodus"]);
assert(blocked.blocking !== null && blocked.warnings.length === 0, "all-empty selection is blocked, with no per-book warnings");
assert(allEmpty.chapters.filter(c => hasPrintableChapter(c, mixedOptions)).length === 0, "and the route's own filter agrees nothing is printable");

console.log("export preflight checks passed");
