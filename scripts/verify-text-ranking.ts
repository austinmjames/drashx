// #59/#60/#61: order, category and fallback rules for editions.
import assert from "node:assert/strict";
import { availableRanking, parseRanking, parseRankingInput, rankEdition, rankingCategory, rankingKey } from "../lib/text-ranking";

assert.equal(rankingCategory("genesis"), rankingCategory("malachi"));
assert.notEqual(rankingCategory("genesis"), rankingCategory("matthew"));
assert.equal(rankingCategory("unlisted-book"), "unlisted-book");
assert.notEqual(rankingKey("translation", "tanakh"), rankingKey("translation", "tanakh", "my-project"));
assert.notEqual(rankingKey("translation", "tanakh"), rankingKey("original", "tanakh"));

assert.deepEqual(parseRanking([]), []);
assert.deepEqual(parseRanking(["asv", "luther-1912"]), ["asv", "luther-1912"]);
for (const bad of [null, "asv", ["asv", "asv"], ["A b"], [1], ["a", "b", "c", "d", "e", "f"]]) assert.equal(parseRanking(bad), null);
assert.deepEqual(parseRankingInput({ project: null, category: "tanakh", kind: "translation", editions: ["asv"], user: "x" }), { project: null, category: "tanakh", kind: "translation", editions: ["asv"] });
for (const bad of [null, {}, { project: null, category: "x y", kind: "translation", editions: [] }, { project: null, category: "tanakh", kind: "notes", editions: [] }, { category: "tanakh", kind: "original", editions: [] }])
  assert.equal(parseRankingInput(bad), null);

assert.deepEqual(rankEdition([], 0, "asv"), ["asv"]);
assert.deepEqual(rankEdition(["asv"], 1, "luther-1912"), ["asv", "luther-1912"]);
assert.deepEqual(rankEdition(["asv", "luther-1912", "segond-1910"], 0, "segond-1910"), ["segond-1910", "luther-1912"]);
assert.deepEqual(rankEdition(["asv", "luther-1912", "segond-1910"], 1, null), ["asv"]);
assert.deepEqual(rankEdition(["asv", "luther-1912"], 0, null), []);
assert.deepEqual(rankEdition(["a", "b", "c", "d", "e"], 4, "f"), ["a", "b", "c", "d", "f"]);

const choices = [{ slug: "segond-1910" }, { slug: "asv" }];
assert.deepEqual(availableRanking(["luther-1912", "asv", "segond-1910"], choices).map(c => c.slug), ["asv", "segond-1910"], "the reader's order decides, not the list's");
assert.deepEqual(availableRanking(["asv"], undefined), []);
console.log("Text rankings PASS");
