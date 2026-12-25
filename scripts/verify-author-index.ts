// Claude (#198): synthetic tests for the author-index helper and its printable-byline contract.
import { buildAuthorIndex, type PrintedByline } from "../lib/author-index";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const c = (byline: string | null | undefined, sectionIndex: number, extra: Partial<PrintedByline> = {}): PrintedByline => ({ byline, printable: true, sectionIndex, ...extra });

const index = buildAuthorIndex([c("Miriam Cohen", 3), c("Ada Reed", 5), c("miriam  cohen", 2, { kind: "article" }), c("Ada Reed", 5)]);
assert(JSON.stringify(index.entries) === JSON.stringify([
  { label: "Ada Reed", count: 2, sectionIndexes: [5] },
  { label: "Miriam Cohen", count: 2, sectionIndexes: [2, 3] },
]), "grouped, counted, sorted, sections unique and ascending");
assert(buildAuthorIndex([c("Miriam Cohen", 1), c("miriam  cohen", 2)]).entries[0].label === "Miriam Cohen", "first-seen spelling is the label");

// Exclusions: only explicit printable bylines count; reasons are counted, never named.
const mixed = buildAuthorIndex([
  c("Shown Name", 1),
  { byline: "Not Marked", printable: false, sectionIndex: 1 },
  { byline: "Missing Flag", sectionIndex: 1 } as unknown as PrintedByline,
  c("Hidden Name", 1, { hidden: true }),
  c("Draft Name", 1, { draft: true }),
  c("Reply Name", 1, { kind: "reply" }),
  c("", 1), c("   ", 1), c(null, 1), c(undefined, 1),
  c("person@example.com", 1), c("@handle@site", 1),
]);
assert(JSON.stringify(mixed.entries.map(e => e.label)) === '["Shown Name"]', "only the printable byline is indexed");
assert(JSON.stringify(mixed.skipped) === JSON.stringify({ notPrintable: 2, hidden: 1, draft: 1, reply: 1, unattributed: 4, accountLike: 2 }), "skip reasons counted");
assert(!JSON.stringify(mixed).match(/Hidden|Draft Name|Reply Name|example\.com|handle|Not Marked|Missing Flag/), "excluded text never appears in output");

// Unicode and RTL.
const rtl = buildAuthorIndex([c("מִרְיָם כהן", 4), c("\u200fמִרְיָם\u200f כהן", 6), c("Éloïse Martin", 1), c("E\u0301loi\u0308se Martin", 2)]);
assert(rtl.entries.length === 2, "bidi marks and normalisation do not split a name");
assert(rtl.entries.find(e => e.label === "מִרְיָם כהן")?.sectionIndexes.join() === "4,6", "Hebrew name kept with both locations");
assert(rtl.entries.find(e => e.label.startsWith("É"))?.count === 2, "composed and decomposed forms group");
assert(buildAuthorIndex([c("  Ada \n\u0000 Reed ", 1)]).entries[0].label === "Ada Reed", "whitespace and controls cleaned");
assert(buildAuthorIndex([c("<b>Ada</b>", 1)]).entries[0].label === "<b>Ada</b>", "plain text, escaping is the renderer's job");

// Bad section indexes are ignored without dropping the author.
const odd = buildAuthorIndex([c("Ada", -1), c("Ada", 1.5), c("Ada", 2)]);
assert(odd.entries[0].count === 3 && odd.entries[0].sectionIndexes.join() === "2", "invalid section indexes ignored");

// Deterministic, order independent, input not mutated, output carries only structure.
const input = [c("B Name", 2), c("A Name", 1), c("B Name", 9)];
const frozen = Object.freeze(input.map(x => Object.freeze({ ...x })));
assert(JSON.stringify(buildAuthorIndex(frozen)) === JSON.stringify(buildAuthorIndex([...input].reverse())), "input order does not change the index");
assert(Object.keys(buildAuthorIndex(frozen).entries[0]).sort().join() === "count,label,sectionIndexes", "entries hold only label, count and locations");
assert(buildAuthorIndex([]).entries.length === 0, "empty input, empty index");

console.log("author index checks passed");
