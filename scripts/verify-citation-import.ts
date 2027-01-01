// Pasted citations (#156): BibTeX and RIS become sources, and nothing is invented or lost silently.
import assert from "node:assert/strict";
import { readPastedCitations as read } from "../lib/citation-import";
import { normalizeDocument } from "../lib/project-tools";

const plain = (text: string) => read(text).records.map(({ id, ...rest }) => { assert(id); return rest; });
const bib = String.raw`Anything before an entry is ignored.
@string{jbl = "Journal of Biblical Literature"} @comment{not an entry} @preamble{"x"}
@book{buber, author = {Martin Buber}, title = {{Moses}: The Revelation \& the Covenant}, year = 1946, publisher = "East and West Library", address = {Oxford}, isbn = {978-0-06-061027-2 (cloth), 0060610271}, abstract = {Ignored {nested} text}}
@Article{m, author = {M{\"u}ller, Hans and Ludwig van Beethoven and others}, title = {On {\'E}mile}, journal = "The " # jbl, volume = 12, number = {3}, pages = {10--22}, date = {1999-04}, doi = {https://doi.org/10.2307/123},}
@incollection(c, author = {{Barnes and Noble, Inc.}}, title = {An Essay}, subtitle = {Notes}, booktitle = {Big Book}, editor = {King, Jr., Martin Luther}, year = {2001}, pages = {1--5}, series = {AB}, number = 3, publisher = {Brill})
@misc{w, title = {Site}, url = {https://example.org/a\_b}, urldate = {2024-01-02}}`;
assert.deepEqual(plain(bib), [
  { kind: "book", title: "Moses: The Revelation & the Covenant", authors: ["Buber, Martin"], year: 1946, publisher: "East and West Library", place: "Oxford", isbn: "9780060610272" },
  { kind: "article", title: "On Émile", authors: ["Müller, Hans", "van Beethoven, Ludwig"], year: 1999, containerTitle: "The Journal of Biblical Literature", volume: "12", issue: "3", pages: "10-22", doi: "10.2307/123" },
  { kind: "chapter", title: "An Essay: Notes", authors: ["Barnes and Noble Inc."], year: 2001, editors: ["King, Martin Luther, Jr."], containerTitle: "Big Book", pages: "1-5", publisher: "Brill", series: "AB 3" },
  { kind: "web", title: "Site", authors: [], url: "https://example.org/a_b", accessed: "2024-01-02" },
]);
assert.equal(normalizeDocument("sources", read(bib).records).problem, null, "every source passes the same checks as a typed one");

const ris = "TY  - JOUR\r\nAU  - Smith, Jane\r\nAU  - Lee, Ann\r\nTI  - A study\r\nof words\r\nT2  - Vetus Testamentum\r\nVL  - 4\r\nIS  - 2\r\nSP  - 10\r\nEP  - 20\r\nPY  - 2003/01//\r\nN2  - Ignored\r\nER  - \r\n\r\nTY  - CHAP\r\nAU  - כהן, דוד\r\nA2  - Levi, Dan\r\nTI  - פרק\r\nT2  - Book\r\nT3  - Series 3\r\nPY  - 2010\r\nER  -";
assert.deepEqual(plain(ris), [
  { kind: "article", title: "A study of words", authors: ["Smith, Jane", "Lee, Ann"], year: 2003, containerTitle: "Vetus Testamentum", volume: "4", issue: "2", pages: "10-20" },
  { kind: "chapter", title: "פרק", authors: ["כהן, דוד"], year: 2010, editors: ["Levi, Dan"], containerTitle: "Book", series: "Series 3" },
]);

// What cannot be used is named, never dropped in silence.
const mixed = read("@patent{p1, title = {Widget}}\n@book{k2, year = 2000}\n@book{b, title = {Bad}, author = {Doe, A}, isbn = {123}, year = 2000}");
assert.deepEqual(mixed.skipped, ["Widget", "k2"]);
assert.deepEqual(mixed.dropped, [{ title: "Bad", fields: ["isbn"] }]);
assert.equal(mixed.records.length, 1);
assert.deepEqual(read('@misc{x, title = {Bad}, url = {javascript:alert(1)}}'), { records: [], skipped: ["Bad"], dropped: [] }, "only web addresses are links");
for (const text of ["", "Only words, a@b.com", "@book{", "@book{a, title = {never closed", "@string{a = a # a}", "TY  - "]) assert.deepEqual(read(text).records, [], text);
assert.deepEqual([read("@book{one, title = {Never closed\n@book{two, title = {Fine}}")].map(({ records, skipped }) => [records.map(item => item.title), skipped])[0], [["Fine"], ["one"]], "an entry that never closes does not hide the next");
// Words every object knows are not types, macros or letters, and never stop the entries after them.
const ok = "\n@book{valid, title = {Visible}}", titles = (text: string) => { const { records, skipped } = read(text); return [records.map(item => item.title), skipped]; };
for (const word of ["constructor", "toString", "hasOwnProperty", "valueOf", "__proto__"]) {
  assert.deepEqual(titles(`@${word}{x, title = {Invalid}}${ok}`), [["Visible"], /^[a-z]+$/iu.test(word) ? ["Invalid"] : []], word);
  assert.deepEqual(titles(`@book{x, title = {A \\${word} B} # ${word}, ${word} = {c}}`)[0].length, 1, word);
}
assert.deepEqual(titles("@book{x, title = {A \\constructor B}}"), [["A B"], []]);
assert.deepEqual(titles(`TY  - constructor\nTI  - Invalid\nER  - \nTY  - BOOK\nTI  - Visible\nER  - `), [["Visible"], ["Invalid"]]);
// Nothing inside a comment or a preamble is an entry.
const draft = "@book{private, title = {Do not import}}";
for (const hidden of [`@comment{old draft ${draft}}`, `@Comment {a {b {c}} ${draft} \\} \\{ d}`, `@comment{5" wide, it's ${draft}}`, `@comment(see (old) (x) ${draft})`, `@comment{${draft}\n${draft}}`, `@comment{}`,
  `@preamble{"text ${draft}"}`, `@preamble{"a } b" # {${draft}} # macro}`, `@preamble("a ) b ${draft}")`, `@preamble{old draft ${draft}}`, `@preamble{"say {"}hi{"} \\" ${draft}"}`])
  assert.deepEqual(titles(hidden + ok), [["Visible"], []], hidden);
// Quoted text may hold the closing sign. An entry on a line of its own there is not read, and that is said.
for (const hidden of [`@comment("text ) ${draft}")`, `@comment{"text } ${draft}"}`, `@comment{a "say \\" } ${draft}" b}`, `@comment{"x {"} } ${draft}", "}"}`, `@preamble{old "text } ${draft}"}`, `@preamble(old "text ) ${draft}" )`, `@comment{5" } `, `% ${draft}`, `  %${draft} ${draft}`, `% @book{private,\n% title = {Do not import}\n% }`, `% @comment{`])
  for (const line of ["\n", "\r\n"]) assert.deepEqual(titles((hidden + ok).replaceAll("\n", line)), [["Visible"], []], hidden);
assert.deepEqual(titles(`@comment{say "hi}\n@book{a, title = "Seen"}${ok}`), [["Seen", "Visible"], []]);
assert.deepEqual(titles(`@comment{"text }\n${draft}"}${ok}`), [["Visible"], ["Entries between quotation marks in an @comment"]]);
// What comes first decides the format, so a RIS record inside BibTeX is not read, and BibTeX inside RIS is not either.
const record = "TY  - BOOK\nTI  - Do not import\nER  -\n";
for (const hidden of [`@comment{\n${record}}`, `@preamble{"\n${record}"}`]) assert.deepEqual(titles(hidden + ok), [["Visible"], []], hidden);
assert.deepEqual(titles(`@book{a, title = {Seen}, abstract = {\n${record}}}`), [["Seen"], []]);
for (const before of ["", "From me@example (today)\n", `% ${draft}\n`]) assert.deepEqual(titles(`${before}TY  - BOOK\nTI  - Seen\nN2  - ${draft}\nER  -`), [["Seen"], []], before);
// One that never closes could hold anything after it, so it is named and the rest is left alone.
for (const type of ["comment", "preamble"]) assert.deepEqual(titles(`@book{a, title = {Before}}\n@${type}{old {draft ${draft}${ok}`), [["Before"], [`Everything after an @${type} that never closes`]]);
// Damaged or hostile text ends quickly.
const begun = Date.now();
for (const text of ["@comment{".repeat(100_000), "@preamble{".repeat(100_000), "@comment{}".repeat(90_000), "@preamble{\"".repeat(90_000), "@comment{\"}".repeat(80_000), "@comment{ \"}\n".repeat(70_000), "@preamble{x \"}".repeat(60_000), "%@book{a}".repeat(90_000), "\n".repeat(900_000) + "@book{", "@book{a,".repeat(100_000), "{".repeat(900_000), "@book{a, title={" + "\\'".repeat(400_000), "@book{a, author={" + "a ".repeat(400_000) + "}, title={t}}", "TY  - BOOK\n" + "AU  - a\n".repeat(100_000)]) read(text);
assert(Date.now() - begun < 8000, "large input stays quick");
console.log("Pasted citations verified.");
