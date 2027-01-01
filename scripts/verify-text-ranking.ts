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
const sent = { account: "00000000-0000-4000-8000-00000000000a", revision: 0, project: null, category: "tanakh", kind: "translation", editions: ["asv"] };
assert.deepEqual(parseRankingInput({ ...sent, user: "x" }), sent);
for (const bad of [null, {}, { ...sent, category: "x y" }, { ...sent, kind: "notes" }, { ...sent, project: undefined }, { ...sent, account: undefined }, { ...sent, account: "a" }, { ...sent, revision: -1 }, { ...sent, revision: "1" }, { ...sent, editions: ["asv", "asv"] }])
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
