import assert from "node:assert/strict";
import { initialResearchPanels, reduceResearchPanels } from "../lib/research-panels";

const linked = reduceResearchPanels(initialResearchPanels, {
  type: "navigate", panel: "left", place: { book: "genesis", chapter: 2, verse: 4 }, sequence: 1,
});
assert.equal(linked.left.chapter, 2);
assert.equal(linked.right.book, "matthew");
assert.equal(linked.right.chapter, 2);
assert.equal(linked.right.verse, 4);

const stale = reduceResearchPanels(linked, {
  type: "navigate", panel: "right", place: { book: "matthew", chapter: 9, verse: 1 }, sequence: 1,
});
assert.equal(stale.right.chapter, 2);

const independent = reduceResearchPanels(linked, { type: "link", linked: false, sequence: 2 });
const moved = reduceResearchPanels(independent, {
  type: "navigate", panel: "right", place: { book: "john", chapter: 3, verse: 16 }, sequence: 3,
});
assert.equal(moved.left.chapter, 2);
assert.equal(moved.right.book, "john");
assert.equal(moved.right.chapter, 3);

const relinked = reduceResearchPanels(moved, { type: "link", linked: true, sequence: 4 });
assert.equal(relinked.right.book, "john");
assert.equal(relinked.right.chapter, 2);
assert.equal(relinked.right.verse, 4);
console.log("Research panels sync chapter and verse, ignore stale events, and stay independent when unlinked.");
