// USFM and USX (#191). Synthetic text only, written here.
import assert from "node:assert/strict";
import { previewProjectImport } from "../lib/project-import-csv";
import type { PrintChapter, PrintVerse } from "../lib/project-export-data";
import { exchangeParts, readScriptureExchange, usfmCode, writeScriptureExchange } from "../lib/scripture-exchange";
import { ALL_BOOKS } from "./catalog";

const bytes = (text: string) => new TextEncoder().encode(text);
const read = (text: string) => { const result = readScriptureExchange(bytes(text)); assert.equal(result.error, undefined, result.error); return result as Extract<typeof result, { verses: object }>; };
const flat = (text: string) => read(text).verses.map(verse => `${verse.book} ${verse.chapter}:${verse.verse} ${verse.text}`);
const refuse = (text: string | Uint8Array) => { const { error } = readScriptureExchange(typeof text === "string" ? bytes(text) : text); assert(error?.endsWith("."), String(error)); return error; };

const bible = ALL_BOOKS.slice(0, ALL_BOOKS.findIndex(book => book.osis === "Rev") + 1).map(book => usfmCode(book.osis));
assert.equal(new Set(bible).size, 66); assert(bible.every(code => /^[A-Z\d]{3}$/u.test(code ?? ""))); assert.equal(usfmCode("S001"), undefined); assert.equal(usfmCode("constructor"), undefined);

// The same passage in both formats reads the same way.
const hebrew = "בְּרֵאשִׁ֖ית בָּרָ֣א";
const usfm = `\ufeff\\id GEN A test\r\n\\usfm 3.0\r\n\\h Genesis\r\n\\mt1 Genesis\r\n\\ip Introduction \\bk text\\bk*.\r\n\\c 1\r\n\\s1 A heading\r\n\\p\r\n\\v 1 In the \\nd Beginning\\nd*\\f + \\fr 1:1 \\ft A note \\+it here\\+it*.\\f* of
one line, \\w word|lemma="x" strong="H1"\\w*.\\x - \\xt Exo 1:1\\x*\r\n\\v 2 ${hebrew}\r\n\\q1 a second line\r\n\\q2\r\n\\v 3-4 joined\r\n\\v 5a first part\r\n\\v 5b second part\r\n\\v 6\r\n\\zaln-s |x-strong="H2"\\*\\v 7 before\\zaln-e\\* after~all // now\r\n\\c 2\r\n\\d A title\r\n\\p\r\n\\v 1 End \\zmine odd\\zmine* one.`;
const usx = `<?xml version="1.0"?><usx version="3.0"><book code="GEN" style="id">A test</book><para style="h">Genesis</para><para style="ip">Introduction</para><chapter number="1" style="c" sid="GEN 1"/><para style="s1">A heading</para>
<para style="p"><verse number="1" style="v" sid="GEN 1:1"/>In the <char style="nd">Beginning</char><note caller="+" style="f"><char style="ft">A note</char></note> of
one line, <char style="w" lemma="x">word</char>.<note caller="-" style="x">Exo 1:1</note><verse eid="GEN 1:1"/><verse number="2" style="v"/>${hebrew}</para><para style="q1">a second line<verse eid="x"/></para><para style="q2"><verse number="3-4" style="v"/>joined<verse number="5a" style="v"/>first part
<verse number="5b" style="v"/>second part<verse number="6" style="v"/><verse number="7" style="v"/><ms style="qt-s"/>before after\u00a0all <optbreak/> now</para><chapter eid="GEN 1"/><chapter number="2" style="c"/><para style="d">A title</para><para style="p"><verse number="1" style="v"/>End <char style="zmine">odd</char> one.</para></usx>`;
const expected = ["Gen 1:1 In the Beginning of one line, word.", `Gen 1:2 ${hebrew}\na second line`, "Gen 1:5 first part\nsecond part", "Gen 1:7 before after\u00a0all now", "Gen 2:1 End odd one."];
assert.deepEqual(flat(usfm), expected); assert.deepEqual(flat(usx), expected);
for (const text of [usfm, usx]) {
  const notes = read(text).notes.join("\n");
  for (const part of ["1 footnote was left out", "1 cross-reference was left out", "1 heading without a verse number was left out", "Gen 1:3-4", "1 verse has no text", "zmine"]) assert(notes.includes(part), `${part} is reported`);
}
// A book DrashX does not hold is named, never placed somewhere else.
const mixed = read("\\id TOB x\n\\c 1\n\\p\n\\v 1 no\n\\id RUT x\n\\c 1\n\\p\n\\v 1 yes"); assert.deepEqual(mixed.verses.map(verse => verse.book), ["Ruth"]); assert(mixed.notes[0].includes("TOB"));

refuse(""); refuse("hello"); refuse("\\id TOB x\n\\c 1\n\\v 1 a"); refuse("\\id GEN x\n\\v 1 a"); refuse("\\id GEN x\n\\c one\n\\v 1 a"); refuse("\\id GEN x\n\\c 1\n\\v 1 a \\f + never closed");
refuse(new Uint8Array([0x5c, 0x69, 0x64, 0x20, 0xff, 0xfe, 0xfa])); refuse("<html/>"); refuse('<!DOCTYPE usx [<!ENTITY a "b">]><usx version="3.0"/>'); refuse("<usx><book></usx>"); refuse(new Uint8Array(20_000_001));

// Rows go through the same checks as the CSV template.
const [part] = exchangeParts(read('\\id GEN x\n\\c 1\n\\p\n\\v 1 He said, "go", then\n\\p left.\n\\v 2 b\n\\v 2 again\n\\v 99 none').verses);
const catalog = [1, 2].map(verse => ({ book: "Gen", chapter: 1, verse, id: verse })), review = previewProjectImport(bytes(part.csv), "translation", "hebrew", catalog);
assert.deepEqual(review.rows.map(row => [row.verse.verse, row.body]), [[1, 'He said, "go", then\nleft.'], [2, "b"]]);
assert.deepEqual(review.errors.map(error => part.lines.get(error.line)), ["Gen 1:2", "Gen 1:99"]);
const long = exchangeParts(Array.from({ length: 50 }, (_, chapter) => Array.from({ length: 30 }, (_, verse) => ({ book: "Gen", chapter: chapter + 1, verse: verse + 1, text: "x" }))).flat());
assert.deepEqual(long.map(item => [item.label, item.lines.size]), [["Gen 1–33", 990], ["Gen 34–50", 510]]);

// Writing, and reading back what was written.
const verse = (label: string, translation: string, footnotes: PrintVerse["footnotes"] = []): PrintVerse => ({ label, original: "", translation, notes: [], footnotes });
const book = { id: 1, title: "Psalms & more", osis: "Ps", chapterCount: 2, sort: 1, work: 1, language: "he" };
const chapter = (number: number, verses: PrintVerse[]): PrintChapter => ({ book, number, verses });
const psalm = [chapter(3, [verse("Heading", "A song."), verse("1", `One{{fn:1}} <b> & ${hebrew}\nnext`, [{ sort_order: 1, body: "{{dx-footnote:v1}}See *Ich und Du*." }, { sort_order: 2, body: "Loose" }]), verse("2", "")]), chapter(4, [verse("Heading, 1", "Joined."), verse("2, 3", "Two."), verse("4", "a"), verse("4", "b")])];
const text = writeScriptureExchange(psalm, "usfm", "Mine");
assert.equal(text.code, "PSA");
assert.equal(text.text, `\\id PSA Mine\n\\usfm 3.0\n\\ide UTF-8\n\\h Psalms & more\n\\mt1 Psalms & more\n\\c 3\n\\d A song.\n\\p\n\\v 1 One\\f + \\ft See \\+it Ich und Du\\+it*.\\f* <b> & ${hebrew}\n\\p next\\f + \\ft Loose\\f*\n\\v 2\n\\c 4\n\\p\n\\v 1 Joined.\n\\v 2-3 Two.\n\\v 4 a b\n`);
const both = [text.text, writeScriptureExchange(psalm, "usx", "Mine").text].map(flat);
assert.deepEqual(both[0], [`Ps 3:1 One <b> & ${hebrew}\nnext`, "Ps 4:1 Joined.", "Ps 4:4 a b"]); assert.deepEqual(both[1], both[0]);
const single = (body: string, label = "1") => [chapter(3, [verse(label, body)])];
for (const body of ["a \\ b", "a~b", "http://x"]) { assert.throws(() => writeScriptureExchange(single(body), "usfm", "Mine"), /Psalms & more 3:1 has a character/u); assert(writeScriptureExchange(single(body), "usx", "Mine").text.includes(body)); }
assert.throws(() => writeScriptureExchange(single("x", "Hebrew 3:9"), "usfm", "Mine"), /Choose Hebrew Bible numbering/u);
assert.throws(() => writeScriptureExchange([{ ...psalm[0], book: { ...book, osis: "S001" } }], "usx", "Mine"), /no USFM book name/u);
console.log("USFM and USX: reading, left-out parts, refused files, import rows, long books, writing and round trips checked.");
