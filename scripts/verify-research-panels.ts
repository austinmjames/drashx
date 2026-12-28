import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Module from "node:module";
import { movePanels, panelsHref, type PanelState } from "../lib/research-panels";
import { parseReference } from "../lib/references";
import { ALL_BOOKS } from "./catalog";
import { quranSurahsByOsis } from "../lib/quran-reference";

const at = (slug: string, chapter: number, verse: number | null = null) => ({ slug, chapter, verse });
const same: PanelState = { linked: true, left: at("genesis", 1), right: at("genesis", 1), moved: null };

// One book: both panels stay on the same verse and chapter, whichever is moved.
let state = movePanels(same, { type: "scroll", panel: "left", place: at("genesis", 1, 5) });
assert.deepEqual([state.right.verse, state.moved], [5, "left"]);
assert.equal(movePanels(state, { type: "scroll", panel: "right", place: at("genesis", 1, 5) }), state, "an echo of the same place changes nothing");
state = movePanels(state, { type: "open", panel: "right", place: at("genesis", 2) });
assert.deepEqual([state.left.chapter, state.left.verse, state.moved], [2, null, null]);
// A scroll reported late, by a chapter no longer open, is ignored.
assert.equal(movePanels(state, { type: "scroll", panel: "left", place: at("genesis", 1, 30) }), state);

// Unlinked panels move alone; linking again brings the second to the first.
state = movePanels(movePanels(state, { type: "link", linked: false }), { type: "open", panel: "left", place: at("genesis", 9, 4) });
assert.equal(state.right.chapter, 2);
state = movePanels(state, { type: "link", linked: true });
assert.deepEqual([state.right.chapter, state.right.verse, state.left.chapter], [9, 4, 9]);

// Two books: scrolling moves one panel; a picked verse opens its listed match.
const two: PanelState = { linked: true, left: at("matthew", 3), right: at("mark", 9), moved: null };
assert.deepEqual(movePanels(two, { type: "scroll", panel: "left", place: at("matthew", 3, 13) }).right, two.right);
state = movePanels(two, { type: "follow", panel: "left", verse: 13, links: { 13: "1.9" } });
assert.deepEqual([state.right.chapter, state.right.verse, state.right.picked, state.left.verse], [1, 9, true, 13]);
for (const verse of [14, "constructor" as unknown as number]) assert.equal(movePanels(two, { type: "follow", panel: "left", verse, links: { 13: "1.9" } }), two);
assert.equal(movePanels({ ...two, linked: false }, { type: "follow", panel: "left", verse: 13, links: { 13: "1.9" } }).right.chapter, 9);
assert.equal(panelsHref(state, { left: "original", right: "both" }), "/research/panels?left=matthew+3%3A13&right=mark+1%3A9&left-text=original&right-text=both");

// Every book's address opens the same book again.
for (const book of ALL_BOOKS) {
  // Each Quran book represents a surah; its canonical chapter number is the
  // surah number, not chapter 1 for every book. Do not encode invalid links.
  const surah = quranSurahsByOsis.get(book.osis), chapter = surah?.number ?? 1;
  const left = new URL(panelsHref({ ...two, left: at(book.slug, chapter, 2) }, { left: "", right: "" }), "https://example.test").searchParams.get("left")!, ref = parseReference(left);
  assert.deepEqual([ref?.slug, ref?.chapter, ref?.verseStart], [book.slug, chapter, 2], left);
  if (surah) {
    const direct = parseReference(`Quran ${chapter}:2`);
    assert.deepEqual([direct?.slug, direct?.chapter, direct?.verseStart], [book.slug, chapter, 2]);
    if (chapter !== 1) assert.equal(parseReference(`${book.slug} 1:2`), null, "mismatched surah/chapter is not a valid panel address");
  }
}

// A failed lookup is an error to try again, never "no matches" (#624).
const page = readFileSync("app/research/panels/research-panels.tsx", "utf8");
assert.match(page, /if \(!response\.ok\) throw/u);
assert.match(page, /failed && <StatusNotice tone="error"[^\n]*retry=/u);
assert.match(page, /found \? any \?/u);

// Matches come from the same lists as Related passages.
const load = (Module as unknown as { _load: (...args: unknown[]) => unknown })._load;
(Module as unknown as { _load: (...args: unknown[]) => unknown })._load = function (this: unknown, ...args: unknown[]) { return args[0] === "server-only" ? {} : load.apply(this, args); };
void (async () => {
  const { chapterLinks } = await import("../lib/related-passages-server"), began = performance.now();
  const mark = chapterLinks({ osis: "Matt", chapter: 3, verses: Array.from({ length: 17 }, (_, i) => i + 1) }, "Mark");
  assert.equal(mark[13], "1.9");
  assert.ok(Object.values(chapterLinks({ osis: "Ps", chapter: 119, verses: Array.from({ length: 176 }, (_, i) => i + 1) }, "Matt")).every(match => /^\d+\.\d+$/.test(match)));
  console.log(`Research panels: linked, separate, late and matched moves PASS (${Math.round(performance.now() - began)} ms for two chapters)`);
})();
