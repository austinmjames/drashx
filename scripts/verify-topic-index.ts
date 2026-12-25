import assert from "node:assert/strict";
import { buildTopicIndex, foldTopicKey, MAX_TOPICS } from "../lib/topic-index";

const t = (id: string, label: string, passages: unknown = ["Gen 1:1"], aliases?: unknown) => ({ id, label, passages, ...(aliases === undefined ? {} : { aliases }) });
const codes = (fixtures: unknown) => buildTopicIndex(fixtures).issues.map(i => `${i.index}:${i.code}${i.item === undefined ? "" : `:${i.item}`}`);

// Fold: case, points, accents, direction marks, final forms and spacing; real letters stay.
assert.equal(foldTopicKey("  Covenant  Love "), "covenant love");
assert.equal(foldTopicKey("חֶסֶד"), foldTopicKey("חסד"));
assert.equal(foldTopicKey("שָׁלוֹם"), foldTopicKey("שלומ"));
assert.equal(foldTopicKey("\u200Fחסד\u200E"), "חסד");
assert.equal(foldTopicKey("ἀγάπη"), foldTopicKey("αγαπη"));
assert.equal(foldTopicKey("ΛΟΓΟΣ"), foldTopicKey("λόγος"));
assert.equal(foldTopicKey("e\u0301"), foldTopicKey("\u00E9"));
assert.equal(foldTopicKey("א\u0591"), "א");
assert.equal(foldTopicKey("λογοσ"), foldTopicKey("λογος"));
assert.notEqual(foldTopicKey("חסד"), foldTopicKey("חסר"));
for (const v of ["", "  ", "\u05B8", null, 5]) assert.equal(foldTopicKey(v), null, String(v));

// Basic index: display text keeps original spelling; passages sort canonically; aliases sort.
const index = buildTopicIndex([
  t("covenant-love", "Covenant love", ["Ps 136:1", "Gen 1:1-3", "Exod 34:6", "Ps 23", "Genesis 1:1-3"], ["חֶסֶד", "lovingkindness", "ἀγάπη"]),
  t("creation", "Creation", ["Gen 1", "John 1:3"], ["Beginnings"]),
]);
assert.deepEqual(index.issues.map(i => `${i.index}:${i.code}:${i.item}`), ["0:duplicate-passage:4"]);
assert.deepEqual(index.topics.map(x => x.id), ["covenant-love", "creation"]);
const cl = index.topics[0];
assert.deepEqual(cl.passages.map(p => p.key), ["Gen 1:1-3", "Exod 34:6-6", "Ps 23", "Ps 136:1-1"]);
assert.deepEqual(cl.aliases, ["lovingkindness", "ἀγάπη", "חֶסֶד"].sort());
assert.deepEqual(cl.passages[2], { osis: "Ps", chapter: 23, verseStart: null, verseEnd: null, key: "Ps 23" });
assert.equal(cl.label, "Covenant love");

// Lookup by id, label and alias, Unicode-safe, case-insensitive; misses return null.
for (const q of ["covenant-love", "COVENANT LOVE", "  covenant   love ", "חסד", "חֶסֶד", "\u200Fחסד", "αγαπη", "ἀγάπη", "Lovingkindness"]) assert.equal(index.find(q)?.id, "covenant-love", q);
assert.equal(index.find("beginnings")?.id, "creation");
for (const q of ["", "  ", "love", "covenant", "unknown", "חס"]) assert.equal(index.find(q), null, q);
assert.equal(index.find(5 as never), null);
assert.equal(index.find("COVENANT-LOVE")!, cl);

// Sort: by folded label (not by id, case or input order), then id.
const sorted = buildTopicIndex([t("z", "alpha"), t("a", "Beta"), t("m", "ALPHA"), t("b", "Ärger")]);
assert.deepEqual(sorted.topics.map(x => x.id), ["m", "z", "b", "a"]);
assert.deepEqual(buildTopicIndex([t("z", "alpha"), t("a", "Beta"), t("b", "Zed"), t("c", "alpha")]).topics.map(x => x.id), ["c", "z", "a", "b"]);
const set = [t("one", "Fear", ["Gen 1:1"], ["dread"]), t("two", "Faith", ["Heb 11:1"]), t("three", "Hope", ["Rom 8:24"])];
assert.deepEqual(buildTopicIndex([...set].reverse()).topics.map(x => x.id), buildTopicIndex(set).topics.map(x => x.id));
assert.deepEqual(buildTopicIndex(set).topics.map(x => x.id), ["two", "one", "three"]);

// Ids: unique, slug-shaped. First one wins on duplicates.
const dup = buildTopicIndex([t("a", "First"), t("a", "Second")]);
assert.deepEqual(dup.issues.map(i => i.code), ["duplicate-id"]);
assert.deepEqual(dup.topics.map(x => x.label), ["First"]);
for (const id of ["", "A", "a b", "-a", "a_b", "é", "x".repeat(65), 5, null]) assert.deepEqual(codes([t(id as string, "L")]), ["0:invalid-id"], String(id));
assert.deepEqual(codes([t("x".repeat(64), "L")]), []);
assert.equal(buildTopicIndex([t("a", "Alpha"), t("b", "Beta")]).find("a")?.id, "a");

// Labels and aliases.
for (const label of ["", "  ", "\u05B8", 5, undefined, "x".repeat(101)]) assert.deepEqual(codes([t("a", label as string)]), ["0:invalid-label"], String(label));
assert.deepEqual(codes([t("a", "x".repeat(100))]), []);
assert.deepEqual(codes([t("a", "L", ["Gen 1:1"], "nope")]), ["0:invalid-alias"]);
assert.deepEqual(codes([t("a", "L", ["Gen 1:1"], Array(21).fill("x"))]), ["0:invalid-alias"]);
assert.deepEqual(codes([t("a", "L", ["Gen 1:1"], Array.from({ length: 20 }, (_, i) => `x${i}`))]), []);
assert.deepEqual(codes([t("a", "L", ["Gen 1:1"], ["ok", "", 5, "x".repeat(101)])]), ["0:invalid-alias:1", "0:invalid-alias:2", "0:invalid-alias:3"]);
// An alias repeating the topic's own id, label or an earlier alias is a duplicate, and is skipped.
const own = buildTopicIndex([t("grace", "Grace", ["Eph 2:8"], ["GRACE", "Favor", "favor", "grace"])]);
assert.deepEqual(own.issues.map(i => `${i.code}:${i.item}`), ["duplicate-alias:0", "duplicate-alias:2", "duplicate-alias:3"]);
assert.deepEqual(own.topics[0].aliases, ["Favor"]);
assert.equal(own.topics[0].passages.length, 1);

const ownIdLabel = buildTopicIndex([t("x1", "Alpha", ["Gen 1:1"], ["X1", "ALPHA"])]);
assert.deepEqual(ownIdLabel.issues.map(i => `${i.code}:${i.item}`), ["duplicate-alias:0", "duplicate-alias:1"]);
assert.deepEqual(ownIdLabel.topics[0].aliases, []);
const spaced = buildTopicIndex([t("sp", "  Spaced   Out ", ["Gen 1:1"], ["e\u0301  tude"])]);
assert.equal(spaced.topics[0].label, "Spaced Out");
assert.deepEqual(spaced.topics[0].aliases, ["\u00E9 tude"]);

// Ambiguity: a name claimed by two topics resolves to neither, whichever came first.
const amb1 = buildTopicIndex([t("a", "Alpha", ["Gen 1:1"], ["shared", "mine-a"]), t("b", "Beta", ["Gen 1:2"], ["Shared", "mine-b"])]);
const amb2 = buildTopicIndex([t("b", "Beta", ["Gen 1:2"], ["Shared", "mine-b"]), t("a", "Alpha", ["Gen 1:1"], ["shared", "mine-a"])]);
for (const x of [amb1, amb2]) {
  assert.equal(x.find("shared"), null);
  assert.equal(x.find("mine-a")?.id, "a");
  assert.equal(x.find("mine-b")?.id, "b");
  assert.deepEqual(x.topics.map(y => [y.id, y.aliases]), [["a", ["mine-a"]], ["b", ["mine-b"]]]);
  assert.deepEqual(x.issues.map(i => i.code), ["ambiguous-alias", "ambiguous-alias"]);
}
// An alias that equals another topic's label or id is ambiguous too; the label itself stays findable by no one.
const amb3 = buildTopicIndex([t("a", "Alpha", ["Gen 1:1"], ["beta"]), t("b", "Beta", ["Gen 1:2"])]);
assert.equal(amb3.find("beta"), null);
assert.equal(amb3.find("alpha")?.id, "a");
assert.equal(amb3.find("b")?.id, "b");
assert.deepEqual(amb3.issues.map(i => `${i.index}:${i.code}`), ["0:ambiguous-alias", "1:ambiguous-name"]);
const idEqLabel = buildTopicIndex([t("grace", "Grace", ["Gen 1:1"]), t("b", "Beta", ["Gen 1:2"], ["grace"])]);
assert.deepEqual(idEqLabel.issues.map(i => `${i.index}:${i.code}`), ["0:ambiguous-name", "1:ambiguous-alias"]);
const ordered = buildTopicIndex([t("a", "Alpha", ["Gen 1:1", "Gen 1:1"], ["beta"]), t("b", "Beta", ["Gen 1:2"])].reverse());
assert.deepEqual(ordered.issues.map(i => i.index), [...ordered.issues.map(i => i.index)].sort((x, y) => x - y));
// Two topics with the same folded label are both listed, neither is findable by that label, but ids still work.
const same = buildTopicIndex([t("one", "שלום"), t("two", "שָׁלוֹם")]);
assert.equal(same.topics.length, 2);
assert.equal(same.find("שלום"), null);
assert.equal(same.find("one")?.id, "one");
assert.deepEqual(same.issues.map(i => i.code), ["ambiguous-name", "ambiguous-name"]);

// Passages: parser anchors, chapter or verse level, no whole books, no reversed ranges, at least one.
assert.deepEqual(codes([t("a", "L", ["Gen"])]), ["0:passage-not-chapter-or-verse:0"]);
assert.deepEqual(codes([t("a", "L", ["Gen 1:1", "Nowhere 1:1", 5])]), ["0:invalid-passage:1", "0:invalid-passage:2"]);
assert.deepEqual(codes([t("a", "L", ["Gen 1:3-1"])]), ["0:reversed-range:0"]);
assert.deepEqual(codes([t("a", "L", ["Gen 1:3-3"])]), []);
assert.deepEqual(codes([t("a", "L", ["Gen 1:1-2:3"])]), ["0:invalid-passage:0"]);
for (const p of [[], "Gen 1:1", Array(201).fill("Gen 1:1")]) assert.deepEqual(codes([t("a", "L", p)]), ["0:no-passages"]);
assert.deepEqual(codes([{ id: "a", label: "L" }]), ["0:no-passages"]);
assert.equal(buildTopicIndex([t("a", "L", Array.from({ length: 200 }, (_, i) => `Gen 1:${i + 1}`))]).topics.length, 1);
assert.equal(buildTopicIndex([t("a", "L", ["Gen 1:1", "Genesis 1:1"])]).topics[0].passages.length, 1);
assert.equal(buildTopicIndex([t("a", "L", ["Gen 1:1-3", "Gen 1:1"])]).topics[0].passages.length, 2);
// Passage order: book order, chapter numerically, chapter-level before its verses, shorter range first.
assert.deepEqual(buildTopicIndex([t("a", "L", ["Matt 1:1", "Gen 10:1", "Gen 2:1", "Gen 2:1-3", "Gen 2", "Exod 1:1"])]).topics[0].passages.map(p => p.key), ["Gen 2", "Gen 2:1-1", "Gen 2:1-3", "Gen 10:1-1", "Exod 1:1-1", "Matt 1:1-1"]);
assert.deepEqual(buildTopicIndex([t("a", "L", ["Gen 1:5", "Gen 1:2-9", "Gen 1:2"])]).topics[0].passages.map(p => p.key), ["Gen 1:2-2", "Gen 1:2-9", "Gen 1:5-5"]);

// Containers: bad entries are reported and do not shift others; fatal problems drop the topic, soft ones do not.
assert.deepEqual(buildTopicIndex("x").issues, [{ index: -1, code: "invalid-fixture" }]);
assert.equal(buildTopicIndex("x").find("a"), null);
assert.deepEqual(codes([null, 5, [], "s"]), ["0:invalid-fixture", "1:invalid-fixture", "2:invalid-fixture", "3:invalid-fixture"]);
assert.deepEqual([buildTopicIndex([]).topics, buildTopicIndex([]).issues], [[], []]);
const mixed = buildTopicIndex([t("ok", "Fine"), t("BAD", "Bad"), t("ok2", "Fine two")]);
assert.deepEqual(mixed.topics.map(x => x.id), ["ok", "ok2"]);
assert.deepEqual(mixed.issues, [{ index: 1, code: "invalid-id" }]);
const many = buildTopicIndex(Array.from({ length: MAX_TOPICS + 3 }, (_, i) => t(`t${i}`, `Topic ${i}`)));
assert.equal(MAX_TOPICS, 500);
assert.equal(many.topics.length, 500);
assert.equal(buildTopicIndex(Array.from({ length: 500 }, (_, i) => t(`t${i}`, `Topic ${i}`))).issues.length, 0);
assert.equal(many.issues.filter(i => i.code === "too-many-topics").length, 1);
// Issues never echo input; input is not mutated; results are copies.
assert.ok(!JSON.stringify(buildTopicIndex([t("SECRET", "x", ["SECRET-REF"], ["SECRET"])]).issues).includes("SECRET"));
const raw = [t("a", "Alpha", ["Gen 1:2", "Gen 1:1"], ["z", "y"])]; const snap = JSON.stringify(raw); buildTopicIndex(raw); assert.equal(JSON.stringify(raw), snap);

console.log("topic index verified");
