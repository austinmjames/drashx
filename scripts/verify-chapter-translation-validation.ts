// Claude (#185): synthetic tests for the read-only single-chapter translation check.
import "./verify-translation-text-check";
import "./verify-translation-punctuation";
import { checkChapterTranslations, loadChapterTranslationCheck, type ChapterCheckDb, type ChapterVerse, type TranslationRow } from "../lib/chapter-translation-validation";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const verse = (id: number, number: number, omitted = false): ChapterVerse => ({ id, osis_id: `Syn.1.${number}`, number, suffix: "", omitted_in_base: omitted });
const row = (verse_id: number, body = "x", project_id = 7, is_edited = true): TranslationRow => ({ project_id, verse_id, body, is_edited });

// Chapter of 5 verses: verse 3 is deliberately omitted by the source, verse 4 was never edited.
const verses = [verse(11, 1), verse(12, 2), verse(13, 3, true), verse(14, 4), verse(15, 5)];
const rows = [row(11), row(12, "שלום"), row(15, "Ἐν ἀρχῇ"), row(14, "other project's work", 8)];
const result = checkChapterTranslations(7, verses, rows);
assert(same(result.untouched, ["Syn.1.4"]), "one gap: the untouched verse");
assert(same(result.omitted, ["Syn.1.3"]), "one deliberate omission is not a gap");
assert(result.wrongProject === 1 && result.edited === 3, "wrong-project row is ignored and counted, not credited");
assert(result.coverage.expectedCount === 5 && !result.coverage.duplicates.length && !result.coverage.outOfOrder.length && !result.coverage.unexpected.length, "no ordering problems in the clean case");

// Wrong-project row never fills a gap, even for the omitted verse.
const onlyOther = checkChapterTranslations(7, verses, [row(11, "x", 8), row(13, "x", 9)]);
assert(same(onlyOther.untouched, ["Syn.1.1", "Syn.1.2", "Syn.1.4", "Syn.1.5"]) && same(onlyOther.omitted, ["Syn.1.3"]) && onlyOther.wrongProject === 2, "other projects' rows count for nothing");

// Unedited rows (base text) are untouched; blank edits are reported, not credited; strays counted.
const odd = checkChapterTranslations(7, verses, [row(11, "base", 7, false), row(12, "  \n"), row(99), row(13, "own words")]);
assert(same(odd.untouched, ["Syn.1.1", "Syn.1.2", "Syn.1.4", "Syn.1.5"]), "unedited and blank rows leave verses untouched");
assert(same(odd.blankEdits, ["Syn.1.2"]) && odd.stray === 1, "blank edits and strays are reported");
assert(same(odd.omitted, []) && odd.edited === 1, "an omitted verse the project did write counts as saved");

// Duplicate rows surface through coverage; nothing is mutated.
const frozen = Object.freeze(verses.map(v => Object.freeze(v)));
const dup = checkChapterTranslations(7, frozen, Object.freeze([row(11), row(11)]));
assert(same(dup.coverage.duplicates, [{ id: "Syn.1.1", count: 2 }]) && !dup.coverage.ok, "duplicates are flagged");
assert(dup.edited === 1, "a duplicated verse counts once as edited");

// Output carries ids only, never body text or other projects' ids.
assert(!/other project|שלום|Ἐν/.test(JSON.stringify(result)), "no translation text in the check");
assert(JSON.stringify(checkChapterTranslations(7, [], [])).includes('"edited":0'), "empty chapter is fine");

// Loader: reads only, filters by project, and issues no writes.
type Call = { table: string; method: string };
function fakeDb(calls: Call[], opts: { chapter?: unknown; fail?: string } = {}): ChapterCheckDb {
  return { from(table: string) {
    const q = {} as Record<string, unknown>;
    for (const m of ["select", "eq", "in", "order"]) q[m] = (...args: unknown[]) => { calls.push({ table, method: m + ":" + args.join(",") }); return q; };
    const done = (data: unknown) => Promise.resolve(opts.fail === table ? { data: null, error: { code: "x" } } : { data, error: null });
    q.maybeSingle = () => done("chapter" in opts ? opts.chapter : { id: 5 });
    q.then = (resolve: (v: unknown) => void) => done(table === "verses" ? verses : rows).then(resolve);
    for (const m of ["insert", "update", "upsert", "delete", "rpc"]) q[m] = () => { throw new Error("write attempted"); };
    return q as never;
  } };
}
(async () => {
  const calls: Call[] = [];
  const loaded = await loadChapterTranslationCheck(fakeDb(calls), 7, "synthetic", 1);
  assert(loaded !== null && same(loaded.untouched, ["Syn.1.4"]), "loader returns the same check");
  assert(calls.some(c => c.table === "project_verse_translations" && c.method === "eq:project_id,7"), "edits are filtered to the project");
  assert(calls.some(c => c.method === "in:verse_id,11,12,13,14,15"), "edits are limited to the chapter's verses");
  assert(await loadChapterTranslationCheck(fakeDb([], { chapter: null }), 7, "nope", 1) === null, "unknown chapter is null");
  for (const table of ["chapters", "verses", "project_verse_translations"]) {
    let failed = false;
    try { await loadChapterTranslationCheck(fakeDb([], { fail: table }), 7, "synthetic", 1); } catch { failed = true; }
    assert(failed, `${table} read errors surface`);
  }
  console.log("chapter translation validation checks passed");
})().catch(error => { console.error(error); process.exit(1); });
