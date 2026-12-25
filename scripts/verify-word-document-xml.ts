// Claude (#193): round-trip checks for the WordprocessingML body writer, synthetic fixture only.
import { WORD_NAMESPACE, writeWordDocumentXml } from "../lib/word-document-xml";
import { mapPrintableToWord, type WordRichNode } from "../lib/word-run-mapping";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const j = (value: unknown) => JSON.stringify(value);

// A small strict XML reader: it throws on unbalanced tags, bad attributes or unescaped text.
type Element = { name: string; attrs: Record<string, string>; children: (Element | string)[] };
function parse(xml: string): Element {
  const decode = (value: string) => {
    assert(!/[<>]|&(?!(amp|lt|gt|quot);)/.test(value), `unescaped text: ${value}`);
    return value.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&amp;/g, "&");
  };
  const body = xml.replace(/^<\?xml [^?]*\?>\n/, "");
  const top: Element = { name: "#", attrs: {}, children: [] };
  const stack = [top];
  for (const token of body.match(/<[^>]*>|[^<]+/g) ?? []) {
    const parent = stack[stack.length - 1];
    if (!token.startsWith("<")) { parent.children.push(decode(token)); continue; }
    if (token.startsWith("</")) { assert(token.slice(2, -1) === parent.name, `mismatched ${token}`); stack.pop(); continue; }
    const match = /^<([\w:]+)((?: [\w:]+="[^"]*")*)(\/?)>$/.exec(token);
    assert(!!match, `bad tag ${token}`);
    const element: Element = { name: match[1], attrs: Object.fromEntries([...match[2].matchAll(/ ([\w:]+)="([^"]*)"/g)].map(a => [a[1], decode(a[2])])), children: [] };
    parent.children.push(element);
    if (!match[3]) stack.push(element);
  }
  assert(stack.length === 1 && top.children.length === 1, "one balanced root");
  return top.children[0] as Element;
}
const elements = (e: Element) => e.children.filter((c): c is Element => typeof c !== "string");
const all = (e: Element, name: string): Element[] => elements(e).flatMap(c => [...(c.name === name ? [c] : []), ...all(c, name)]);
const textOf = (e: Element): string => elements(e).map(c => c.name === "w:t" ? c.children.join("") : c.name === "w:br" ? "\n" : c.name === "w:tab" ? "\t" : c.name === "w:r" ? textOf(c) : "").join("");

const t = (text: string, ...marks: string[]): WordRichNode => ({ type: "text", text, marks: marks.map(type => ({ type })) });
const p = (...content: WordRichNode[]): WordRichNode => ({ type: "paragraph", content });
const li = (...content: WordRichNode[]): WordRichNode => ({ type: "listItem", content });
const hebrew = "בְּרֵאשִׁ֖ית בָּרָ֣א", exact = "e\u0301 é \u200f\u200d";
const mapping = mapPrintableToWord({ sections: [
  { title: "One <&> \"quoted\"", blocks: [{ rich: { type: "doc", content: [
    p(t("  lead  "), t("bold", "bold", "italic", "underline"), { type: "hardBreak" }, t("tab\there ]]> <w:p/>")),
    p(t(hebrew, "bold"), t(" and Ἐν ἀρχῇ")),
    p(t(exact)),
    { type: "heading", content: [t("Sub")] },
    { type: "orderedList", attrs: { start: 3, listStyle: "lower-alpha" }, content: [li(p(t("first")), p(t("first again"))), li(p(t("second")))] },
    { type: "orderedList", content: [li(p(t("restart")))] },
    { type: "blockquote", content: [p(t("quoted"))] },
  ] } }], discussion: "SECRET-SECTION" } as never,
  { title: "שְׁתַּיִם", blocks: [{ rich: { type: "doc", content: [{ type: "bulletList", content: [li(p(t("אבג")), p(t("דהו")))] }] } }, { text: "plain\nlines", authorId: "SECRET-BLOCK" } as never] },
] });
// Extra fields on mapped paragraphs and runs must not be written either.
const tainted = mapping.paragraphs.map(x => ({ ...x, note: "SECRET-PARAGRAPH", runs: x.runs.map(r => ({ ...r, author: "SECRET-RUN" })) }));
const { xml, lists, droppedCharacters } = writeWordDocumentXml(tainted);
const root = parse(xml);

assert(!xml.includes("SECRET") && droppedCharacters === 0, "only printable fields");
assert(root.name === "w:document" && root.attrs["xmlns:w"] === WORD_NAMESPACE && j(elements(root).map(e => e.name)) === j(["w:body"]), "namespaced document and body");
assert(writeWordDocumentXml(tainted).xml === xml, "deterministic");
const paragraphs = elements(elements(root)[0]);
assert(paragraphs.every(e => e.name === "w:p") && paragraphs.length === mapping.paragraphs.length, "one w:p per mapped paragraph");
assert(j(paragraphs.map(textOf)) === j([
  "One <&> \"quoted\"", "  lead  bold\ntab\there ]]> <w:p/>", `${hebrew} and Ἐν ἀρχῇ`, exact, "Sub", "first", "first again", "second", "restart", "quoted",
  "שְׁתַּיִם", "אבג", "דהו", "plain\nlines",
]), "text round-trips exactly, including spacing, points and decomposed accents");
assert(all(root, "w:t").every(e => e.attrs["xml:space"] === "preserve"), "whitespace preserved");

const prop = (index: number, name: string) => all(paragraphs[index], name)[0]?.attrs;
assert(j(paragraphs.map((_, i) => prop(i, "w:pStyle")?.["w:val"] ?? "")) === j(["Heading1", "", "", "", "Heading2", "", "", "", "", "Quote", "Heading1", "", "", ""]), "styles");
assert(j(paragraphs.map((_, i) => !!prop(i, "w:pageBreakBefore"))) === j(paragraphs.map((_, i) => i === 10)), "only later sections start a page");
assert(j(paragraphs.map((_, i) => prop(i, "w:numId")?.["w:val"] ?? "")) === j(["", "", "", "", "", "1", "", "1", "2", "", "", "3", "", ""]), "separate lists number separately; continuations have no marker");
assert(prop(6, "w:ind")?.["w:left"] === "720" && prop(12, "w:ind")?.["w:right"] === "720", "continuations indent on the reading side");
assert(j(lists) === j([{ numId: 1, kind: "number", level: 0, start: 3, format: "lowerLetter" }, { numId: 2, kind: "number", level: 0, format: "decimal" }, { numId: 3, kind: "bullet", level: 0 }]), "numbering instances");
assert(j(paragraphs.map((_, i) => !!all(paragraphs[i], "w:bidi").length)) === j(paragraphs.map((_, i) => [2, 10, 11, 12].includes(i))), "right-to-left paragraphs");

const runs = all(root, "w:r");
const propsOf = (text: string) => elements(all(runs.find(r => textOf(r) === text)!, "w:rPr")[0] ?? { name: "", attrs: {}, children: [] });
assert(j(propsOf("bold").map(e => e.name)) === j(["w:b", "w:bCs", "w:i", "w:iCs", "w:u"]) && propsOf("bold")[4].attrs["w:val"] === "single", "marks in schema order");
assert(j(propsOf(hebrew).map(e => e.name)) === j(["w:b", "w:bCs", "w:rtl", "w:lang"]) && propsOf(hebrew)[3].attrs["w:bidi"] === "he-IL", "Hebrew run");
assert(propsOf("Ἐν ἀρχῇ")[0].attrs["w:val"] === "grc" && propsOf("  lead  ").length === 0, "Greek language; plain runs carry no properties");

const odd = writeWordDocumentXml([{ sectionIndex: 0, style: "Normal", direction: "ltr", runs: [{ text: "a\u0000b\u000b\ud800c\ufffe\r\nd😀" }, { text: "\u0001" }] }]);
assert(odd.droppedCharacters === 5 && textOf(elements(elements(parse(odd.xml))[0])[0]) === "abc\nd😀" && all(parse(odd.xml), "w:r").length === 1, "illegal XML characters are dropped and counted, CRLF is one break, emoji survive");
assert(elements(elements(parse(writeWordDocumentXml([]).xml))[0]).length === 0, "empty body");
console.log("word document XML checks passed");
