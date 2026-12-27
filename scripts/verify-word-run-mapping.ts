// Claude (#193): synthetic fixture tests for the printable-manifest to Word run mapping.
import { MAX_WORD_NESTING, mapPrintableToWord, type WordPrintable, type WordRichNode } from "../lib/word-run-mapping";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const j = (value: unknown) => JSON.stringify(value);
const t = (text: string, ...marks: string[]): WordRichNode => ({ type: "text", text, ...(marks.length ? { marks: marks.map(type => ({ type })) } : {}) });
const p = (...content: WordRichNode[]): WordRichNode => ({ type: "paragraph", content });
const doc = (...content: WordRichNode[]) => ({ rich: { type: "doc", content } });
const one = (blocks: unknown[], title = "Synthetic Chapter"): WordPrintable => ({ sections: [{ title, blocks: blocks as never }] });
const map = (blocks: unknown[], title?: string) => mapPrintableToWord(one(blocks, title));
const body = (blocks: unknown[]) => map(blocks).paragraphs.slice(1);

// Section title becomes a Heading1 that starts a section.
const basic = map([doc(p(t("Plain text")))]);
assert(j(basic.paragraphs[0]) === j({ sectionIndex: 0, style: "Heading1", direction: "ltr", startsSection: true, runs: [{ text: "Synthetic Chapter" }] }), "section title paragraph");
assert(j(basic.paragraphs[1]) === j({ sectionIndex: 0, style: "Normal", direction: "ltr", runs: [{ text: "Plain text" }] }) && !basic.issues.length && basic.droppedMarks === 0, "a plain paragraph");
assert(mapPrintableToWord({ sections: [] }).paragraphs.length === 0 && mapPrintableToWord(null as never).paragraphs.length === 0 && mapPrintableToWord({ sections: "x" } as never).paragraphs.length === 0, "empty and bad manifests");

// Headings.
const head = body([doc({ type: "heading", attrs: { level: 1 }, content: [t("Inner heading")] }, p(t("After")))]);
assert(head[0].style === "Heading2" && head[0].runs[0] && j(head[0].runs) === j([{ text: "Inner heading" }]) && head[1].style === "Normal", "heading nodes become Heading2, whatever their level attribute");

// Inline marks, in any order, merging only identical formatting.
const marks = body([doc(p(t("a "), t("bold", "bold"), t(" and "), t("both", "italic", "bold"), t("u", "underline"), t("all", "underline", "bold", "italic")))])[0];
assert(j(marks.runs) === j([{ text: "a " }, { text: "bold", bold: true }, { text: " and " }, { text: "both", bold: true, italic: true }, { text: "u", underline: true }, { text: "all", bold: true, italic: true, underline: true }]), "marks become flags");
assert(j(body([doc(p(t("x", "bold"), t("y", "bold"), t("z")))])[0].runs) === j([{ text: "xy", bold: true }, { text: "z" }]), "adjacent identical runs merge");
const unknown = map([doc(p(t("x", "bold", "comment", "highlight", "link"), t("y", "mention")))]);
assert(unknown.droppedMarks === 4 && j(unknown.paragraphs[1].runs) === j([{ text: "x", bold: true }, { text: "y" }]), "unknown marks are dropped and counted");

// Line breaks.
const br = body([doc(p(t("one"), { type: "hardBreak" }, t("two"), { type: "hardBreak" }, { type: "hardBreak" }, t("end")))])[0];
assert(j(br.runs) === j([{ text: "one" }, { break: true }, { text: "two" }, { break: true }, { break: true }, { text: "end" }]), "hard breaks stay as break runs, even doubled");
const plain = body([{ text: "First line\nsecond line\n\nNew paragraph\n   \n\n  Third  " }]);
assert(plain.length === 3 && j(plain[0].runs) === j([{ text: "First line" }, { break: true }, { text: "second line" }]) && j(plain[1].runs) === j([{ text: "New paragraph" }]) && j(plain[2].runs) === j([{ text: "  Third" }]), "plain text: blank lines split paragraphs, single newlines break lines, the whole body is trimmed but inner spacing is kept");

// Bidirectional text: Hebrew and Greek runs split out, direction by the script most of the letters use.
const bidi = body([doc(p(t("In "), t("בְּרֵאשִׁ֖ית בָּרָ֣א", "bold"), t(" and Ἐν ἀρχῇ ἦν.")))])[0];
assert(j(bidi.runs) === j([{ text: "In " }, { text: "בְּרֵאשִׁ֖ית בָּרָ֣א", bold: true, rtl: true, lang: "he" }, { text: " and " }, { text: "Ἐν ἀρχῇ ἦν", lang: "grc" }, { text: "." }]) && bidi.direction === "ltr", "mixed Latin, Hebrew and Greek");
const rtl = body([doc(p(t("בראשית ברא"), t(" God "), t("אלהים")))])[0];
assert(rtl.direction === "rtl" && j(rtl.runs.map(r => ("text" in r ? r.lang ?? "-" : "br"))) === j(["he", "-", "he"]), "a mostly Hebrew paragraph is rtl");
assert(body([doc(p(t("\u200fאבג")))])[0].direction === "rtl" && body([doc(p(t("123 ... ")))])[0].direction === "ltr" && body([doc(p())])[0].direction === "ltr", "marks and neutrals do not decide direction; empty is ltr");
assert(body([doc(p(t("Ἐν ἀρχῇ")))])[0].direction === "ltr", "Greek paragraphs are ltr");
assert(j(body([doc(p(t("אבג־דהו זחט")))])[0].runs) === j([{ text: "אבג־דהו זחט", rtl: true, lang: "he" }]), "maqaf and spaces keep a Hebrew phrase in one run");
assert(j(body([doc(p(t("אבג"), t("דהו", "bold")))])[0].runs) === j([{ text: "אבג", rtl: true, lang: "he" }, { text: "דהו", bold: true, rtl: true, lang: "he" }]), "formatting still splits Hebrew runs");
// Text is never normalized.
const exact = "\u05d1\u05bc\u05b0\u05e8 \u200fא\u200f e\u0301 é \u200d";
assert(body([doc(p(t(exact)))])[0].runs.map(r => ("text" in r ? r.text : "")).join("") === exact, "points, marks, joiners and decomposed accents survive exactly");
const heading = map([], "\u200fבראשית\u200f Genesis");
assert(heading.paragraphs[0].runs.map(r => ("text" in r ? r.text : "")).join("") === "\u200fבראשית\u200f Genesis", "title text is exact too");

// Lists and quotes.
const lists = body([doc(
  { type: "bulletList", content: [{ type: "listItem", content: [p(t("a")), { type: "orderedList", attrs: { start: 3, listStyle: "lower-alpha" }, content: [{ type: "listItem", content: [p(t("a1"))] }] }] }, { type: "listItem", content: [p(t("b"))] }] },
  { type: "orderedList", content: [{ type: "listItem", content: [p(t("n"))] }] },
  { type: "blockquote", content: [p(t("quoted")), { type: "bulletList", content: [{ type: "listItem", content: [p(t("q-item"))] }] }] },
)]);
assert(j(lists.map(x => [x.runs.map(r => ("text" in r ? r.text : "")).join(""), x.style, x.list ?? null])) === j([
  ["a", "Normal", { id: 1, kind: "bullet", level: 0 }],
  ["a1", "Normal", { id: 2, kind: "number", level: 1, start: 3, format: "lowerLetter" }],
  ["b", "Normal", { id: 1, kind: "bullet", level: 0 }],
  ["n", "Normal", { id: 3, kind: "number", level: 0, format: "decimal" }],
  ["quoted", "Quote", null],
  ["q-item", "Quote", { id: 4, kind: "bullet", level: 0 }],
]), "nested lists keep kind, level, start and format; blockquotes become Quote");
const startBad = body([doc({ type: "orderedList", attrs: { start: 0, listStyle: "upper-alpha" }, content: [{ type: "listItem", content: [p(t("x"))] }] }, { type: "orderedList", attrs: { start: 10000 }, content: [{ type: "listItem", content: [p(t("y"))] }] }, { type: "orderedList", attrs: { start: "5" }, content: [{ type: "listItem", content: [p(t("z"))] }] })]);
assert(j(startBad.map(x => x.list)) === j([{ id: 1, kind: "number", level: 0, format: "upperLetter" }, { id: 2, kind: "number", level: 0, format: "decimal" }, { id: 3, kind: "number", level: 0, start: 5, format: "decimal" }]), "list start only when a sensible integer");
let deepList: WordRichNode = p(t("leaf"));
for (let i = 0; i < 12; i++) deepList = { type: "bulletList", content: [{ type: "listItem", content: [deepList] }] };
assert(body([doc(deepList)])[0].list?.level === 8, "list level is capped at 8");

// A second paragraph in one list item is marked as continued; the next item is not.
const twice = body([doc({ type: "bulletList", content: [{ type: "listItem", content: [p(t("one")), { type: "blockquote", content: [p(t("more"))] }] }, { type: "listItem", content: [p(t("two"))] }] })]);
assert(j(twice.map(x => x.list?.continued ?? false)) === j([false, true, false]), "one marker per list item");

// Several sections keep order and index.
const multi = mapPrintableToWord({ sections: [{ title: "One", blocks: [doc(p(t("a")))] as never }, { title: "Two", blocks: [{ text: "b" }] }] });
assert(j(multi.paragraphs.map(x => [x.sectionIndex, x.style, x.startsSection ?? false])) === j([[0, "Heading1", true], [0, "Normal", false], [1, "Heading1", true], [1, "Normal", false]]), "sections in order, each starts itself");

// Unsupported and invalid content is reported, never thrown, never leaked.
const bad = map([doc({ type: "image", attrs: { src: "x" } }, p(t("kept")), { type: "pageReference" }, { type: "mystery", content: [p(t("hidden"))] }, p(t("a"), { type: "image" }, t("b"))), null, 5, {}, { rich: 5 }]);
assert(j(bad.issues) === j([{ code: "unsupported-node", section: 0, block: 0, node: "image" }, { code: "unsupported-node", section: 0, block: 0, node: "pageReference" }, { code: "unsupported-node", section: 0, block: 0, node: "other" }, { code: "unsupported-node", section: 0, block: 0, node: "image" }, { code: "invalid-block", section: 0, block: 1 }, { code: "invalid-block", section: 0, block: 2 }, { code: "invalid-block", section: 0, block: 3 }, { code: "invalid-block", section: 0, block: 4 }]), "issues carry kind and position only");
assert(bad.paragraphs.length === 2 && j(bad.paragraphs[1].runs) === j([{ text: "kept" }]) && !j(bad).includes("hidden"), "the rest still maps and unsupported content is left out whole");
assert(j(mapPrintableToWord({ sections: [null, { title: 5, blocks: [] }, { title: "ok" }, { title: "fine", blocks: [] }] } as never).issues.map(i => `${i.code}:${i.section}`)) === j(["invalid-section:0", "invalid-section:1", "invalid-section:2"]), "bad sections reported");

// Private discussion fields never reach the output, whatever the input carries.
const secret = {
  sections: [{
    title: "Public title", discussion: "SECRET-DISCUSSION", comments: [{ body: "SECRET-COMMENT" }], authorId: "SECRET-USER",
    blocks: [{
      text: "Public plain", replies: ["SECRET-REPLY"], privateNote: "SECRET-NOTE",
    }, {
      rich: {
        type: "doc", discussion: "SECRET-DISCUSSION2", attrs: { comment: "SECRET-ATTR", authorId: "SECRET-USER2" },
        content: [{ type: "paragraph", comments: ["SECRET-PARA"], attrs: { thread: "SECRET-THREAD" }, content: [
          { type: "text", text: "Public rich", threadId: "SECRET-TID", marks: [{ type: "bold", attrs: { author: "SECRET-MARK" } }, { type: "comment", attrs: { body: "SECRET-COMMENT-MARK" } }] },
          { type: "mention", attrs: { user: "SECRET-MENTION" }, content: [{ type: "text", text: "visible-mention-text" }] },
        ] }],
      },
    }],
  }],
};
const clean = mapPrintableToWord(secret as never);
assert(!/SECRET/.test(j(clean)), "no private field, mark attribute or comment text appears in the output");
assert(j(clean.paragraphs.map(x => x.runs)) === j([[{ text: "Public title" }], [{ text: "Public plain" }], [{ text: "Public rich", bold: true }, { text: "visible-mention-text" }]]), "only the printable text and formatting come through");
const allowed = new Set(["sectionIndex", "style", "direction", "startsSection", "list", "runs"]);
assert(clean.paragraphs.every(x => Object.keys(x).every(k => allowed.has(k))) && clean.paragraphs.every(x => x.runs.every(r => Object.keys(r).every(k => ["text", "bold", "italic", "underline", "rtl", "lang", "break"].includes(k)))), "paragraphs and runs have only allow-listed keys");
assert(!j(clean).includes("discussion") && !j(clean).includes("comment") && !j(clean).includes("replies") && !j(clean).includes("authorId"), "private field names do not appear either");
// A string that merely looks like a private field is plain text and is kept.
assert(j(body([{ text: "discussion" }])[0].runs) === j([{ text: "discussion" }]), "ordinary text containing the word is untouched");
// Prototype pollution style input.
const polluted = JSON.parse('{"sections":[{"title":"T","blocks":[{"rich":{"type":"doc","__proto__":{"polluted":true},"content":[{"type":"paragraph","constructor":{"x":1},"content":[{"type":"text","text":"ok","marks":[{"type":"__proto__"},{"type":"constructor"},{"type":"toString"}]}]}]}}]}]}');
const pol = mapPrintableToWord(polluted);
assert(pol.droppedMarks === 3 && j(pol.paragraphs[1].runs) === j([{ text: "ok" }]) && !("polluted" in {}), "prototype-like mark names are plain unknown marks");

// Limits: nesting, size, determinism, speed, no mutation.
let nested: WordRichNode = p(t("deep"));
for (let i = 0; i < MAX_WORD_NESTING + 5; i++) nested = { type: "blockquote", content: [nested] };
const deep = map([doc(nested)]);
assert(deep.issues.length === 1 && deep.issues[0].code === "too-deep", "excess nesting is reported once");
let ok: WordRichNode = p(t("fine"));
for (let i = 0; i < MAX_WORD_NESTING - 3; i++) ok = { type: "blockquote", content: [ok] };
assert(map([doc(ok)]).issues.length === 0, "nesting inside the limit maps");
const frozen = Object.freeze({ sections: Object.freeze([Object.freeze({ title: "T", blocks: Object.freeze([Object.freeze(doc(p(t("x", "bold"))))]) })]) }) as unknown as WordPrintable;
assert(j(mapPrintableToWord(frozen)) === j(mapPrintableToWord(frozen)), "frozen input, deterministic");
const many = { sections: [{ title: "Big", blocks: Array.from({ length: 20_000 }, (_, i) => doc(p(t(`Verse ${i} `), t("בְּרֵאשִׁית", "bold"), t(" Ἐν ἀρχῇ")))) as never }] };
const started = Date.now();
assert(mapPrintableToWord(many).paragraphs.length === 20_001 && Date.now() - started < 5000, "20k paragraphs map quickly");
const flood = { sections: [{ title: "Flood", blocks: [{ text: Array.from({ length: 100_100 }, (_, i) => `p${i}`).join("\n\n") }] }] };
const capped = mapPrintableToWord(flood);
assert(capped.paragraphs.length === 100_000 && j(capped.issues) === j([{ code: "too-many-paragraphs", section: 0 }]), "paragraph cap reported once");

// Added after mutation review.
let inlineDeep: WordRichNode = t("x");
for (let i = 0; i < MAX_WORD_NESTING + 5; i++) inlineDeep = { type: "mention", content: [inlineDeep] };
const inlineResult = map([doc(p(inlineDeep))]);
assert(inlineResult.issues.length === 1 && inlineResult.issues[0].code === "too-deep" && inlineResult.paragraphs.length === 1, "deeply nested inline wrappers are reported and the paragraph is left out");
let inlineOk: WordRichNode = t("x");
for (let i = 0; i < 5; i++) inlineOk = { type: "mention", content: [inlineOk] };
assert(j(map([doc(p(inlineOk))]).paragraphs[1].runs) === j([{ text: "x" }]), "shallow inline wrappers contribute their text");
const noText = map([doc(p({ type: "text" }, { type: "text", text: 5 as unknown as string }, t("ok"), null as unknown as WordRichNode, 7 as unknown as WordRichNode))]);
assert(j(noText.paragraphs[1].runs) === j([{ text: "ok" }]) && !noText.issues.length, "text nodes without usable text are skipped, never thrown on");
assert(j(body([doc(p(t("a", "underline"), t("b"), t("c", "underline"), t("d", "underline")))])[0].runs) === j([{ text: "a", underline: true }, { text: "b" }, { text: "cd", underline: true }]), "underline difference keeps runs apart");
assert(body([{ text: "" }, { text: "   \n  " }, { text: "\n\n" }]).length === 0, "empty plain text makes no paragraphs");
assert(body([doc(p(t("مرحبا بالعالم")))])[0].direction === "rtl" && body([doc(p(t("בָּרָא means created")))])[0].direction === "ltr" && body([doc(p(t("... אבג é")))])[0].direction === "rtl", "Arabic is rtl; an English note that opens with a Hebrew word stays ltr");
const after = mapPrintableToWord({ sections: [{ title: "Flood", blocks: [{ text: Array.from({ length: 100_100 }, (_, i) => `p${i}`).join("\n\n") }] }, { title: "Later", blocks: [{ text: "x" }] }, null] } as never);
assert(after.paragraphs.length === 100_000 && after.issues.filter(i => i.code === "too-many-paragraphs").length === 1, "sections after the cap add nothing and the cap is reported once");

console.log("word run mapping checks passed");
