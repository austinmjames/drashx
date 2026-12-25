// Claude (#157): synthetic tests for the bibliography collection helper.
import { collectBibliography, type BibliographySource } from "../lib/bibliography-collection";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const j = (value: unknown) => JSON.stringify(value);
const ids = (sources: BibliographySource[], cited?: string[]) => collectBibliography(sources, cited).entries.map(e => e.id).join();
const s = (id: string, title: string, authors?: string[], year?: number): BibliographySource => ({ id, title, ...(authors ? { authors } : {}), ...(year !== undefined ? { year } : {}) });

// Tiny synthetic fixture.
const fixture = [
  s("b3", "Commentary on Tests", ["Reed, Ada"], 2001),
  s("b1", "A Study of Fixtures", ["Cohen, Miriam"], 1999),
  s("b2", "Commentary on Tests", ["Reed, Ada"], 1985),
  s("w1", "An Anonymous Pamphlet"),
];
const result = collectBibliography(fixture);
assert(result.entries.map(e => e.id).join() === "w1,b1,b2,b3" && !result.conflictingIds.length && !result.invalid, "author-led order, anonymous work filed by title, earlier year first");

// Deduplicate by explicit id only.
const exact = collectBibliography([s("a", "T", ["X"], 1), s("a", "T", ["X"], 1), s("a", "T", ["X"], 1)]);
assert(exact.entries.length === 1 && exact.mergedRepeats === 2 && !exact.conflictingIds.length, "identical repeats merge quietly");
const clash = collectBibliography([s("a", "First", ["X"]), s("a", "Second", ["X"]), s("a", "Third", ["X"])]);
assert(clash.entries.length === 1 && clash.entries[0].title === "First" && j(clash.conflictingIds) === j(["a"]) && clash.mergedRepeats === 0, "conflicting content keeps the first and reports the id once");
assert(collectBibliography([s("a", "T", ["X"], 1), s("a", "T", ["X"], 2)]).conflictingIds.length === 1 && collectBibliography([s("a", "T", ["X"]), s("a", "T", ["Y"])]).conflictingIds.length === 1 && collectBibliography([s("a", "T", ["X", "Y"]), s("a", "T", ["X"])]).conflictingIds.length === 1, "year, author and author-count differences are conflicts");
assert(ids([s("A", "T"), s("a", "T")]) === "A,a", "ids are compared exactly, case included");
assert(ids([s("ב1", "T"), s("ב1", "T"), s("ב2", "T")]) === "ב1,ב2", "Hebrew ids work");

// Same-title works stay distinct.
const same = collectBibliography([s("x2", "Same Title", ["Ada Reed"], 2010), s("x1", "Same Title", ["Ada Reed"], 2010), s("x3", "Same Title", ["Ben Ivri"], 2010)]);
assert(same.entries.length === 3 && same.entries.map(e => e.id).join() === "x1,x2,x3", "distinct ids with identical titles are kept, ties broken by id");

// Ordering: case, spacing, Unicode form and direction marks do not change position; no locale dependence.
assert(ids([s("1", "T", ["bravo"]), s("2", "T", ["Alpha"]), s("3", "T", ["  CHARLIE "])]) === "2,1,3", "case-insensitive");
assert(ids([s("1", "T", ["e\u0301crit"]), s("2", "T", ["éclair"]), s("3", "T", ["écrit"])]) === "2,1,3", "decomposed and composed forms tie, so the id decides");
assert(ids([s("1", "T", ["\u200fבנימין\u200f"]), s("2", "T", ["אברהם"])]) === "2,1", "direction marks ignored in sorting");
assert(ids([s("1", "T", ["Zed"]), s("2", "T", ["Äbel"])]) === "1,2", "plain code-point order, so the result never depends on the runtime locale");
assert(ids([s("1", "B"), s("2", "A", ["Zed"])]) === "1,2", "an untitled-author work sorts by its title among authors");
assert(ids([s("1", "T", ["A"], undefined), s("2", "T", ["A"], 2000), s("3", "T", ["A"], 1900)]) === "3,2,1", "undated works last");
assert(ids([s("1", "T", ["\u200eZeb"]), s("2", "T", ["Zed"])]) === "1,2", "a direction mark at the start does not move a name");
assert(ids([s("1", "T", ["Ada  Zed"]), s("2", "T", ["Ada Reed"])]) === "2,1", "runs of spaces count as one when sorting");
assert(collectBibliography([s("a", "T", ["X"]), s("a", "T", ["X", "Y"])]).conflictingIds.length === 1, "a longer author list on a repeat is a conflict too");
// Input order never matters.
const shuffled = [...fixture].reverse();
assert(j(collectBibliography(shuffled).entries) === j(result.entries), "order independent of input order");
assert(j(collectBibliography(fixture)) === j(collectBibliography(fixture)), "deterministic");

// Text is passed through untouched.
const heb = "בְּרֵאשִׁ֖ית \u200fבָּרָ֣א";
const kept = collectBibliography([s("h", `  ${heb}  `, ["  Ἰωάννης   Ben "])]).entries[0];
assert(kept.title === `  ${heb}  ` && kept.authors[0] === "  Ἰωάννης   Ben ", "titles and names are not altered");

// Cited subset.
const cited = collectBibliography(fixture, ["b2", "w1", "nope", "b2", "nope", ""]);
assert(cited.entries.map(e => e.id).join() === "w1,b2" && j(cited.unknownCitedIds) === j(["nope"]), "only cited sources, unknown ids reported once");
assert(collectBibliography(fixture, []).entries.length === 0 && collectBibliography(fixture).entries.length === 4, "empty cited list means none, no list means all");

// Bad input.
const messy = collectBibliography([null, 5, {}, { id: "", title: "T" }, { id: "ok", title: "  " }, { id: "i", title: "T", authors: ["", "  ", "Ada"], year: 1.5 }, { id: "j", title: "T", authors: "Ada" as unknown as string[], year: NaN }] as unknown as BibliographySource[]);
assert(messy.invalid === 5 && j(messy.entries) === j([{ id: "i", title: "T", authors: ["Ada"] }, { id: "j", title: "T", authors: [] }]), "bad sources counted; bad authors and years dropped");
assert(messy.entries.every(e => !("year" in e)), "non-integer years are omitted");
assert(collectBibliography(undefined as unknown as BibliographySource[]).entries.length === 0, "non-list input gives an empty result");

// Large input stays fast and input is not mutated.
const frozen = Object.freeze(fixture.map(x => Object.freeze({ ...x })));
collectBibliography(frozen, Object.freeze(["b1"]));
const big = Array.from({ length: 20_000 }, (_, i) => s(`id${i}`, `Title ${i % 50}`, [`Author ${i % 977}`], 1900 + (i % 120)));
const started = Date.now();
assert(collectBibliography(big).entries.length === 20_000 && Date.now() - started < 3000, "20k sources collect quickly");

console.log("bibliography collection checks passed");
