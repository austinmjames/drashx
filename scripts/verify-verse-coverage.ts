// Claude (#185): synthetic tests for the missing-verse coverage helper.
import { verseCoverage } from "../lib/verse-coverage";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const j = (value: unknown) => JSON.stringify(value);
const ids = (n: number) => Array.from({ length: n }, (_, i) => `Syn.1.${i + 1}`);
const e = ids(6);

// Complete and in order.
const full = verseCoverage(e, e);
assert(full.ok && full.covered === 6 && full.expectedCount === 6 && !full.missing.length, "complete run is ok");

// Missing verses, reported in expected order whatever the saved order was.
const gaps = verseCoverage(e, ["Syn.1.5", "Syn.1.1", "Syn.1.6"]);
assert(j(gaps.missing) === j(["Syn.1.2", "Syn.1.3", "Syn.1.4"]) && gaps.covered === 3 && !gaps.ok, "missing in expected order");
assert(j(verseCoverage(e, []).missing) === j(e) && verseCoverage([], e).expectedCount === 0, "nothing saved, or nothing expected");

// Intentional omissions are listed separately and do not count as gaps.
const om = verseCoverage(e, ["Syn.1.1", "Syn.1.2", "Syn.1.4", "Syn.1.5", "Syn.1.6"], ["Syn.1.3"]);
assert(om.ok && j(om.omitted) === j(["Syn.1.3"]) && !om.missing.length && om.covered === 5, "omitted verse is not a gap");
const partial = verseCoverage(e, ["Syn.1.1"], ["Syn.1.3", "Syn.9.9"]);
assert(j(partial.omitted) === j(["Syn.1.3"]) && partial.missing.length === 4, "only omitted ids that are expected count");
assert(verseCoverage(e, e, ["Syn.1.2"]).ok && verseCoverage(e, e, ["Syn.1.2"]).omitted.length === 0, "saved verse marked omitted counts as saved");

// Duplicates.
const dup = verseCoverage(e, ["Syn.1.1", "Syn.1.2", "Syn.1.2", "Syn.1.3", "Syn.1.2", "Syn.1.4", "Syn.1.4", "Syn.1.5", "Syn.1.6"]);
assert(j(dup.duplicates) === j([{ id: "Syn.1.2", count: 3 }, { id: "Syn.1.4", count: 2 }]) && !dup.ok && !dup.outOfOrder.length, "duplicates counted, not out of order");

// Out of order: one moved verse is the only one flagged.
assert(j(verseCoverage(e, ["Syn.1.2", "Syn.1.3", "Syn.1.4", "Syn.1.5", "Syn.1.6", "Syn.1.1"]).outOfOrder) === j(["Syn.1.1"]), "late first verse flagged");
assert(j(verseCoverage(e, ["Syn.1.1", "Syn.1.6", "Syn.1.2", "Syn.1.3", "Syn.1.4", "Syn.1.5"]).outOfOrder) === j(["Syn.1.6"]), "early last verse flagged");
const swapped = verseCoverage(e, ["Syn.1.1", "Syn.1.3", "Syn.1.2", "Syn.1.4", "Syn.1.5", "Syn.1.6"]);
assert(swapped.outOfOrder.length === 1 && !swapped.ok, "a swap flags exactly one verse");
const reversed = verseCoverage(e, [...e].reverse());
assert(reversed.outOfOrder.length === 5, "reversed run keeps one verse in place");
assert(j(verseCoverage(e, ["Syn.1.3", "Syn.1.1", "Syn.1.3", "Syn.1.2"]).outOfOrder) === j(["Syn.1.3"]), "order uses first appearance of a duplicate");

// Unexpected ids.
const odd = verseCoverage(e, ["Syn.1.1", "Other.2.1", "Syn.1.2", "Other.2.1", "Syn.1.3", "Syn.1.4", "Syn.1.5", "Syn.1.6"]);
assert(j(odd.unexpected) === j(["Other.2.1"]) && j(odd.duplicates) === j([{ id: "Other.2.1", count: 2 }]) && !odd.ok, "unexpected id reported once");

// Bad input is ignored and counted; duplicate expected ids are surfaced.
const bad = verseCoverage(["Syn.1.1", "", null as unknown as string, "Syn.1.2", "Syn.1.1"], ["Syn.1.1", 5 as unknown as string, "", "Syn.1.2"], [undefined as unknown as string]);
assert(bad.invalid === 5 && j(bad.repeatedExpected) === j(["Syn.1.1"]) && bad.expectedCount === 2 && bad.ok, "invalid ids ignored and counted");

// Unicode, RTL and script-independent ids are opaque and exact.
const heb = ["בראשית.1.1", "בראשית.1.2", "בראשית.1.3"];
assert(j(verseCoverage(heb, ["בראשית.1.1", "בראשית.1.3"]).missing) === j(["בראשית.1.2"]), "Hebrew ids work");
assert(verseCoverage(["é"], ["e\u0301"]).missing.length === 1, "ids are not normalised, so a different encoding is a different verse");
assert(!verseCoverage(["__proto__", "constructor"], ["constructor"]).ok && j(verseCoverage(["__proto__", "constructor"], ["constructor"]).missing) === j(["__proto__"]), "prototype-like ids are plain ids");

// Deterministic, input not mutated, scales.
const frozen = Object.freeze([...e]);
assert(j(verseCoverage(frozen, Object.freeze([...e].reverse()), Object.freeze([]))) === j(verseCoverage(e, [...e].reverse())), "frozen inputs, same result");
const many = Array.from({ length: 50_000 }, (_, i) => `B.1.${i}`);
const started = Date.now();
assert(verseCoverage(many, [...many].reverse()).outOfOrder.length === 49_999 && Date.now() - started < 2000, "50k verses reversed stays fast");
assert(Object.keys(full).sort().join() === "covered,duplicates,expectedCount,invalid,missing,ok,omitted,outOfOrder,repeatedExpected,unexpected", "output shape is fixed");

console.log("verse coverage checks passed");
