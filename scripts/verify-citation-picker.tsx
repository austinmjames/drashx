// Claude (#156): synthetic checks for citation picker search, incomplete marking and server markup.
import { renderToStaticMarkup } from "react-dom/server";
import { CitationPicker } from "../app/components/citation-picker";
import { citationSearchKey, searchCitations } from "../lib/citation-picker";
import { missingCitationFields, normalizeCitation, normalizeCitations } from "../lib/citation-records";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const raw = [
  { kind: "book", title: "Synthetic Commentary on Ruth", authors: ["A. Example"], year: 2001, publisher: "Test Press" },
  { kind: "article", title: "מָבוֹא לְסֵפֶר רוּת", authors: ["דוגמה כהן"], containerTitle: "Journal" },
  { kind: "web", title: "Εἰσαγωγὴ εἰς τὸν λόγος", authors: [], url: "https://example.org/a", accessed: "2026-01-02" },
  { kind: "book", title: "Untitled Draft" },
];
const { records } = normalizeCitations(raw);
assert(records.length === 4, "fixtures are valid");
const titles = (query: string, kind: Parameters<typeof searchCitations>[2] = "all") => searchCitations(records, query, kind).map(r => records.indexOf(r)).join();

assert(titles("") === "0,1,2,3" && titles("   ") === "0,1,2,3", "empty query keeps source order");
assert(titles("RUTH") === "0" && titles("example commentary") === "0" && titles("commentary nobody") === "", "every word, title or author, any case");
assert(titles("מבוא לספר") === "1" && titles("כהן") === "1" && titles("רות\u200f") === "1", "Hebrew without points or direction marks");
assert(titles("εισαγωγη") === "2" && titles("ΛΟΓΟΣ") === "2", "Greek without accents, final sigma");
assert(titles("", "book") === "0,3" && titles("", "article") === "1" && titles("", "web") === "2" && titles("ruth", "web") === "", "type filter");
assert(titles("Test Press") === "", "publisher is not searched");
assert(citationSearchKey("בֵּית־אֵל") === "בית אל", "maqaf separates words");

// The same "incomplete" rule as the validator, for every fixture.
for (const [i, input] of raw.entries()) assert(missingCitationFields(records[i]).join() === normalizeCitation(input).missing.join(), `missing fields match validator ${i}`);
assert(missingCitationFields(records[0]).length === 0 && missingCitationFields(records[3]).join() === "authors,publisher,year", "complete and incomplete");

const noop = () => {};
assert(renderToStaticMarkup(<CitationPicker open={false} records={records} onSelect={noop} onCancel={noop} />) === "", "closed renders nothing");
const html = renderToStaticMarkup(<CitationPicker open records={records} onSelect={noop} onCancel={noop} />);
assert(html.includes("Incomplete: missing author, publisher, year") && html.split("Incomplete:").length === 3, "incomplete records are marked, complete ones are not");
assert(html.includes("4 sources") && html.includes('dir="auto"'), "status and direction");
assert(/<button type="submit"[^>]*disabled=""/.test(html), "nothing selected, nothing to confirm");
const chosen = renderToStaticMarkup(<CitationPicker open records={records} selectedId={records[1].id} onSelect={noop} onCancel={noop} />);
assert(!/<button type="submit"[^>]*disabled=""/.test(chosen) && chosen.includes('checked=""'), "preselected record can be confirmed");
assert(/<button type="submit"[^>]*disabled=""/.test(renderToStaticMarkup(<CitationPicker open records={records} selectedId="cite-gone" onSelect={noop} onCancel={noop} />)), "unknown selection cannot be confirmed");
assert(renderToStaticMarkup(<CitationPicker open records={[]} onSelect={noop} onCancel={noop} />).includes("No sources yet."), "empty state");
console.log("citation picker checks passed");
