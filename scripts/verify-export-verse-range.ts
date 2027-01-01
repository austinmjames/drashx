/** Exporting from one verse to another, also across chapters (#200). */
import assert from "node:assert/strict";
import type { PrintChapter, PrintNote, PrintVerse } from "../lib/project-export-data";
import { groupEnglishExport, trimExportVerses } from "../lib/project-export-numbering";
import { defaultsForExport, parseExportOptions } from "../lib/project-export-options";

const book = { id: 1, osis: "Gen", title: "Genesis", chapterCount: 50, sort: 1, work: 1, language: "he" };
const note: PrintNote = { id: 1, kind: "note", title: null, lemma: null, body: "Commentary", commentary_footnotes: [] };
const verse = (label: string, more: Partial<PrintVerse> = {}): PrintVerse => ({ label, original: "א", translation: "text", notes: [], footnotes: [], ...more });
const chapter = (number: number, count: number, own = book): PrintChapter => ({ book: own, number, verses: Array.from({ length: count }, (_, i) => verse(String(i + 1))) });
const shown = (chapters: PrintChapter[]) => chapters.map(c => `${c.number}:${c.verses.map(v => v.label).join(",")}`);

// Settings: blank verses mean whole chapters, and older settings are unchanged.
const base = { ...defaultsForExport("Range", [1]), range: "chapters", book: 1, start: 1, end: 2 };
const parsed = (more: object) => parseExportOptions({ ...base, ...more }, [book]);
const whole = parsed({}); assert(typeof whole === "object" && !("startVerse" in whole) && !("endVerse" in whole));
const cross = parsed({ startVerse: 29, endVerse: 3 }); assert(typeof cross === "object" && cross.startVerse === 29 && cross.endVerse === 3);
const wrong = "Enter a valid first and last verse.";
assert.equal(parsed({ end: 1, startVerse: 5, endVerse: 4 }), wrong, "one chapter, backwards");
assert.equal(typeof parsed({ end: 1, startVerse: 5, endVerse: 5 }), "object", "a single verse");
for (const bad of [0, -1, 1.5, "3", null, 1000]) assert.equal(parsed({ startVerse: bad }), wrong, String(bad));
const project = parsed({ range: "project", startVerse: 4 }); assert(typeof project === "object" && !("startVerse" in project), "verses belong to a chapter range only");

// Across chapters.
const genesis = [chapter(1, 31), chapter(2, 25), chapter(3, 24)];
assert.equal(trimExportVerses(genesis, { start: 1, end: 3 }), genesis, "nothing changes without verses");
assert.deepEqual(shown(trimExportVerses(genesis.slice(0, 2), { start: 1, end: 2, startVerse: 29, endVerse: 3 })), ["1:29,30,31", "2:1,2,3"]);
const three = shown(trimExportVerses(genesis, { start: 1, end: 3, startVerse: 31, endVerse: 1 })); assert.equal(three[0], "1:31"); assert.equal(three[1].split(",").length, 25); assert.equal(three[2], "3:1");
assert.deepEqual(shown(trimExportVerses([genesis[0]], { start: 1, end: 1, startVerse: 30 })), ["1:30,31"]);
assert.deepEqual(shown(trimExportVerses([{ ...genesis[0], verses: [verse("3"), verse("3a"), verse("4")] }], { start: 1, end: 1, endVerse: 3 })), ["1:3,3a"], "a suffixed verse goes with its number");

// Commentary on a passage goes with the passage's first verse, and no passage prints without its commentary.
const passage = [verse("4", { passageGroup: 4, notes: [note] }), verse("5", { passageGroup: 4 }), verse("6", { passageGroup: 4 })];
assert.deepEqual(shown(trimExportVerses([{ ...genesis[0], verses: passage }], { start: 1, end: 1, startVerse: 5 })), ["1:"]);
assert.deepEqual(shown(trimExportVerses([{ ...genesis[0], verses: passage }], { start: 1, end: 1, endVerse: 5 })), ["1:4,5"]);

// The range follows the printed numbering: English Joel 2:28 is Hebrew Joel 3:1.
const joel = { ...book, osis: "Joel", title: "Joel", chapterCount: 4 }, range = { start: 2, end: 3, startVerse: 28, endVerse: 1 };
const english = trimExportVerses(groupEnglishExport([chapter(2, 27, joel), chapter(3, 5, joel), chapter(4, 21, joel)], range).chapters, range);
assert.deepEqual(shown(english), ["2:28,29,30,31,32", "3:1"]);
// A psalm's heading is printed apart in English numbering and belongs with verse 1.
const psalm = { ...book, osis: "Ps", title: "Psalms", chapterCount: 150 }, third = groupEnglishExport([chapter(3, 9, psalm)]).chapters;
assert.equal(third[0].verses[0].label, "Heading");
assert.deepEqual(shown(trimExportVerses(third, { start: 3, end: 3, startVerse: 1, endVerse: 2 })), ["3:Heading,1,2"]);
assert.deepEqual(shown(trimExportVerses(third, { start: 3, end: 3, startVerse: 2, endVerse: 3 })), ["3:2,3"]);
console.log("Export verse range: settings, across chapters, passages, English numbering and headings PASS");
