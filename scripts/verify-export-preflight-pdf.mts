/** Page findings measured on real pages (#200). Needs Chromium: DRASHX_CHROMIUM_PATH. Synthetic text only. */
import assert from "node:assert/strict";
import { composeProjectPdf } from "../lib/project-export-pdf";
import { defaultsForExport, type ExportOptions } from "../lib/project-export-options";
import { sectionsForPrint, type PrintSection } from "../lib/project-export-content";
import type { ExportData } from "../lib/project-export-data";

const book = { id: 1, title: "Genesis", osis: "Gen", chapterCount: 50, sort: 1, work: 1, language: "he" };
const words = (count: number) => "Plain synthetic words for measuring ".repeat(Math.ceil(count / 5)).trim();
const note = (body: string, footnote?: string) => ({ id: 1, kind: "note", title: null, lemma: null, body: body + (footnote ? "{{fn:1}}" : ""), commentary_footnotes: footnote ? [{ sort_order: 1, body: footnote }] : [] });
const verse = (n: number, notes: unknown[] = []) => ({ label: String(n), original: "וַיֹּאמֶר אֱלֹהִים יְהִי אוֹר", translation: "And God said, Let there be light.", footnotes: [], notes });
const data = (verses: unknown[]) => ({ title: "Synthetic", matter: [], notices: [], chapters: [{ book, number: 1, verses }] }) as unknown as ExportData;
const options = { ...defaultsForExport("Synthetic", [1]), commentary: true, verseLayout: "stacked" as const };
const run = (verses: unknown[], over: Partial<ExportOptions> = {}) => { const chosen = { ...options, ...over }; return composeProjectPdf(sectionsForPrint(data(verses), chosen), chosen, true); };
const brief = (rows: { kind: string; verse?: string }[]) => rows.map(row => `${row.kind} ${row.verse}`);

// Ordinary pages say nothing, in every layout.
const usual = Array.from({ length: 40 }, (_, i) => verse(i + 1, [note(words(60), "A short source.")]));
for (const verseLayout of ["stacked", "translation-left", "study-facing"] as const) {
  const result = await run(usual, { verseLayout });
  assert(result.pdf && result.pageCount > 3); assert.deepEqual(result.findings, [], `no findings for ${verseLayout}`);
}

const long = await run([...usual.slice(0, 2), verse(3, [note(words(20), words(260))])]);
assert(long.pdf, "a long footnote still prints"); assert.deepEqual(brief(long.findings.filter(row => row.kind === "long-note")), ["long-note 3"]);
const study = await run([verse(1), verse(3, [note(words(20), words(520))])], { verseLayout: "study-facing" });
assert.deepEqual(brief(study.findings), ["long-note 3"], "and in the study spread");
// The approved Study Edition flows chapters across the same spread. A warning
// must name the later chapter, not the first chapter in that spread.
const mixed = data([verse(1)]);
mixed.chapters.push({ ...mixed.chapters[0], number: 2, verses: [verse(1, [note(words(20), words(520))])] } as unknown as typeof mixed.chapters[number]);
const mixedOptions = { ...options, verseLayout: "study-facing" as const };
const mixedResult = await composeProjectPdf(sectionsForPrint(mixed,mixedOptions),mixedOptions,true);
assert(mixedResult.pdf);
assert.deepEqual(mixedResult.findings.filter(row=>row.kind==="long-note").map(row=>[row.chapter,row.verse]), [[2,"1"]]);
const narrow = await run([verse(3, [note(words(20), words(520))])], { footnoteColumns: 1 });
assert.deepEqual(brief(narrow.findings), ["long-note 3"], "and in one wide column");

const gap = await run([verse(1, [note(words(100))]), verse(2, [note(words(300))]), verse(3)]);
assert(gap.pdf); assert.deepEqual(brief(gap.findings), ["gap 2"]);

const over = await run([verse(1), verse(2, [note(words(3000))]), verse(3), verse(4, [note("Short.", words(3000))])]);
assert.equal(over.pdf, null, "nothing is printed with text missing");
assert.deepEqual(brief(over.findings.filter(row => row.kind === "overflow")), ["overflow 2", "overflow 4"], "every passage that cannot fit is named at once");
for (const verseLayout of ["translation-left", "study-facing"] as const) {
  const facing = await run([verse(1), verse(2, [note(words(3000))])], { verseLayout });
  assert.equal(facing.pdf, null); assert.deepEqual(brief(facing.findings.filter(row => row.kind === "overflow")), ["overflow 2"], verseLayout);
}
const article: PrintSection = { title: "Preface", folio: "roman", startOnRecto: true, blocks: [{ html: `<p>${words(3000)}</p>`, notes: [] }] };
assert.match((await composeProjectPdf([article], options, true)).findings[0].start!, /^Plain synthetic words/, "writing without a verse is named by its first words");
const pages: PrintSection = { title: "Many", folio: "arabic", startOnRecto: false, blocks: [] };
await assert.rejects(composeProjectPdf(Array.from({ length: 901 }, () => ({ ...pages, blocks: [{ html: "<p>x</p>", notes: [] }] })), options, true), { message: "This export is more than 900 pages. Split it into smaller chapter ranges." });
console.log("Preflight page measurements passed: ordinary, long footnote, gap, overflow in three layouts, page limit.");
