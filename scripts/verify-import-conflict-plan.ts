// Claude (#280): synthetic checks for the pure import conflict-order planner.
import { planImportConflicts, type ImportCandidate, type ImportPlan } from "../lib/import-conflict-plan";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const rec = (recordId: string, projectId: string, verseId: string, extra: Partial<ImportCandidate> = {}): ImportCandidate =>
  ({ recordId, projectId, verseId, authorship: "own", sourceAccess: "allowed", ...extra });
const ok = (plan: ImportPlan) => { assert(plan.ok, "plan should be ok"); return plan; };
const verse = (plan: ImportPlan, id: string) => ok(plan).verses.find(v => v.verseId === id)!;

// First selected project wins; the visible order decides, not the input order or recency.
const wins = ok(planImportConflicts(["B", "A"], [rec("a1", "A", "Gen.1.1"), rec("b1", "B", "Gen.1.1"), rec("a2", "A", "Gen.1.2")]));
assert(verse(wins, "Gen.1.1").status === "selected" && (verse(wins, "Gen.1.1") as { recordId: string }).recordId === "b1", "first selected project wins");
assert(JSON.stringify(verse(wins, "Gen.1.1").alternatives) === '[{"recordId":"a1","projectId":"A"}]', "the other eligible copy is an alternative");
assert((verse(wins, "Gen.1.2") as { recordId: string }).recordId === "a2" && wins.counts.selected === 2, "an uncontested verse is selected");
const flipped = ok(planImportConflicts(["A", "B"], [rec("b1", "B", "Gen.1.1"), rec("a1", "A", "Gen.1.1")]));
assert((verse(flipped, "Gen.1.1") as { recordId: string }).recordId === "a1", "changing the order changes the winner, input order does not");
assert(JSON.stringify(ok(planImportConflicts(["A", "B", "A"], [])).selection) === '["A","B"]', "repeated selection entries collapse, first kept");

// Per-verse override only from eligible supplied candidates.
const over = ok(planImportConflicts(["B", "A"], [rec("a1", "A", "v1"), rec("b1", "B", "v1"), rec("a9", "A", "v2", { authorship: "other" })], { v1: "a1", v2: "a9" }));
const v1 = verse(over, "v1") as { recordId: string; overridden: boolean };
assert(v1.recordId === "a1" && v1.overridden, "override picks an eligible record");
assert(JSON.stringify(over.rejectedOverrides) === '[{"verseId":"v2","reason":"not-eligible"}]', "an ineligible override is rejected and listed");
assert(verse(over, "v2").status === "none", "the verse stays unplanned after a rejected override");
assert(ok(planImportConflicts(["A"], [rec("a1", "A", "v1")], { v1: "ghost" })).rejectedOverrides.length === 1, "an unknown record id is rejected");
assert(ok(planImportConflicts(["A"], [rec("a1", "A", "v1")], { v1: 5, __proto__: "a1" } as never)).rejectedOverrides.length === 1, "a non-string override is rejected");
assert((verse(planImportConflicts(["A"], [rec("a1", "A", "toString")]), "toString") as { recordId: string }).recordId === "a1", "prototype-named verse ids are ordinary");

// Eligibility: denied, unknown, not-owned, ambiguous authorship, unselected project.
const gated = ok(planImportConflicts(["A"], [
  rec("d", "A", "v1", { sourceAccess: "denied" }), rec("u", "A", "v2", { sourceAccess: "unknown" }), rec("o", "A", "v3", { authorship: "other" }),
  rec("j", "A", "v4", { authorship: "joint" }), rec("k", "A", "v5", { authorship: "unknown" }), rec("n", "Z", "v6"),
]));
assert(gated.excluded.map(e => e.reason).join() === "denied-source,unknown-source,not-owned,ambiguous-authorship,ambiguous-authorship,not-selected", "each gate gives its own reason");
assert(gated.verses.every(v => v.status === "none") && gated.verses.length === 5, "excluded-only verses are 'none'; unselected projects add no verse");
assert(JSON.stringify(gated.counts) === '{"selected":0,"held":0,"none":5}', "counts");
// A denied higher-ranked project never lets a lower project silently win without being visible.
const fallback = ok(planImportConflicts(["A", "B"], [rec("a1", "A", "v1", { sourceAccess: "denied" }), rec("b1", "B", "v1")]));
assert((verse(fallback, "v1") as { recordId: string }).recordId === "b1" && fallback.excluded[0].reason === "denied-source", "the next eligible project wins and the denial is reported");

// Dedup and identity.
const dup = ok(planImportConflicts(["A"], [rec("a1", "A", "v1"), rec("a1", "A", "v1")]));
assert(dup.excluded.length === 1 && dup.excluded[0].reason === "duplicate" && verse(dup, "v1").status === "selected", "a repeated import of one record collapses");
const clash = ok(planImportConflicts(["A", "B"], [rec("x", "A", "v1"), rec("x", "B", "v1"), rec("y", "B", "v1")], { v1: "y" }));
assert(verse(clash, "v1").status === "held" && (verse(clash, "v1") as { reason: string }).reason === "ambiguous-identity", "one record id with two identities is held");
assert(clash.excluded.filter(e => e.reason === "ambiguous-identity").length === 2 && clash.rejectedOverrides[0].reason === "ambiguous-identity", "both clashing copies are refused and an override cannot unlock the hold");
const crossVerse = ok(planImportConflicts(["A"], [rec("x", "A", "v1"), rec("x", "A", "v2"), rec("z", "A", "v2")]));
assert(verse(crossVerse, "v1").status === "held" && verse(crossVerse, "v2").status === "held", "a clash holds every verse it touches");
const sameProject = ok(planImportConflicts(["A", "B"], [rec("a1", "A", "v1"), rec("a2", "A", "v1"), rec("b1", "B", "v1")]));
assert(verse(sameProject, "v1").status === "held" && (verse(sameProject, "v1") as { reason: string }).reason === "same-project-conflict", "two eligible records from the top project are held");
assert(verse(sameProject, "v1").alternatives.length === 3, "a hold lists every eligible candidate");
const resolved = ok(planImportConflicts(["A", "B"], [rec("a1", "A", "v1"), rec("a2", "A", "v1")], { v1: "a2" }));
assert((verse(resolved, "v1") as { recordId: string }).recordId === "a2", "a same-project hold can be resolved by an explicit eligible choice");
const lowerDup = ok(planImportConflicts(["A", "B"], [rec("b1", "B", "v1"), rec("b2", "B", "v1"), rec("a1", "A", "v1")]));
assert((verse(lowerDup, "v1") as { recordId: string }).recordId === "a1", "a conflict inside a lower project does not matter when the top project wins");

// Invalid input fails closed and is reported, never thrown.
assert(JSON.stringify(planImportConflicts([], [])) === '{"ok":false,"error":"invalid-selection"}', "empty selection");
for (const bad of [[""], [" "], [1], [null], "A", undefined, [["A"]]]) assert(!planImportConflicts(bad as never, []).ok, "invalid selection");
const junk = ok(planImportConflicts(["A"], [null, {}, rec("", "A", "v1"), rec("r", "A", ""), rec("s", "A", "v1", { authorship: "OWN" }), rec("t", "A", "v1", { sourceAccess: true }), rec("p", 7 as never, "v1"), rec("ok", "A", "v9")] as never));
assert(junk.excluded.filter(e => e.reason === "invalid-record").length === 7 && junk.verses.length === 1 && verse(junk, "v9").status === "selected", "malformed records are excluded, the good one survives");
assert(junk.excluded[0].recordId === null && junk.excluded.some(e => e.recordId === "r"), "invalid records keep their id only when it is valid");

// Deterministic, order-stable, no mutation, Unicode ids intact, no content in output.
const input = Object.freeze([rec("a1", "A", "ברא.1.1"), rec("b1", "B", "ברא.1.1"), rec("a2", "A", "Ἰω.1.1")].map(r => Object.freeze(r)));
const one = planImportConflicts(Object.freeze(["A", "B"]), input), two = planImportConflicts(["A", "B"], [...input].reverse());
assert(JSON.stringify(planImportConflicts(["A", "B"], input)) === JSON.stringify(one), "deterministic");
assert(JSON.stringify(ok(one).verses.map(v => v.verseId)) === '["ברא.1.1","Ἰω.1.1"]', "verses keep first-appearance order and Hebrew/Greek ids stay exact");
assert(JSON.stringify(ok(two).verses.map(v => v.status === "selected" && v.recordId).sort()) === JSON.stringify(ok(one).verses.map(v => v.status === "selected" && v.recordId).sort()), "reversed input picks the same winners");
assert(!JSON.stringify(planImportConflicts(["A"], [{ ...rec("r1", "A", "v1"), body: "SECRET TEXT" } as never])).includes("SECRET"), "no record content in the plan");
// Mutation-driven edge cases.
const tied = ok(planImportConflicts(["A"], [rec("a9", "B", "v1"), rec("b2", "A", "v1"), rec("a1", "B", "v1")]));
assert((verse(tied, "v1") as { recordId: string }).recordId === "b2" && JSON.stringify(verse(tied, "v1").alternatives.map(a => a.recordId)) === "[]", "unselected projects never appear as alternatives");
const ties = ok(planImportConflicts(["A", "B"], [rec("b2", "B", "v1"), rec("b1", "B", "v1"), rec("a1", "A", "v1")]));
assert(JSON.stringify(verse(ties, "v1").alternatives.map(a => a.recordId)) === '["b1","b2"]', "alternatives inside one project sort by record id");
const repeated = ok(planImportConflicts(["A", "B", "A"], [rec("b1", "B", "v1"), rec("a1", "A", "v1")]));
assert((verse(repeated, "v1") as { recordId: string }).recordId === "a1", "a repeated selection entry keeps its first position");
assert(JSON.stringify(verse(over, "v1").alternatives) === '[{"recordId":"b1","projectId":"B"}]', "the chosen override is not its own alternative");
assert(ok(planImportConflicts(["A"], [rec("a1", "A", "toString"), rec("a2", "A", "constructor")])).rejectedOverrides.length === 0, "inherited object keys are not overrides");
console.log("import conflict plan checks passed");
