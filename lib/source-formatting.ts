// Formats stored sources (#156, #157, #166) as in-text citations and a printable bibliography.
import { collectBibliography } from "./bibliography-collection";
import { formatCitation, type CitationName, type CitationStyle as PlainStyle } from "./citation-formatting";
import type { CitationRecord } from "./citation-records";
import { escapePrint, isolatedText, type PrintSection } from "./project-export-content";
import { runsText, sblCitation, sblOrder, type CitationRun } from "./sbl-citations";

export type CitationStyle = PlainStyle | "sbl";
export const BIBLIOGRAPHY_STYLES = [{ value: "author-date", label: "Author and date" }, { value: "numeric", label: "Numbered" }, { value: "sbl", label: "SBL" }] as const;

// "Buber, Martin" has a family name. A name with no comma is printed exactly as written.
function name(text: string): CitationName {
  const at = text.indexOf(",");
  const family = at < 0 ? "" : text.slice(0, at).trim(), given = at < 0 ? "" : text.slice(at + 1).trim();
  return family && given ? { family, given } : { organization: text };
}
function details(source: CitationRecord): string {
  const sentence = (parts: (string | undefined | false)[]) => { const text = parts.filter(Boolean).join(", "); return text ? `${text}.` : ""; };
  if (source.kind === "book") return [sentence([source.edition]), sentence([[source.place, source.publisher].filter(Boolean).join(": ")]), source.isbn && `ISBN ${source.isbn}.`].filter(Boolean).join(" ");
  if (source.kind === "article") {
    const volume = source.volume ? `${source.volume}${source.issue ? `(${source.issue})` : ""}` : source.issue && `no. ${source.issue}`;
    return [sentence([source.containerTitle, volume, source.pages]), source.doi && `https://doi.org/${source.doi}`].filter(Boolean).join(" ");
  }
  return [sentence([source.siteName]), source.url, source.accessed && `Accessed ${source.accessed}.`].filter(Boolean).join(" ");
}

export type FormattedSource = { source: CitationRecord; inText: string; reference: string; /** The reference without publisher, link or other details. */ work: string;
  /** The reference and the note with their italics, where the style has any. */ runs?: CitationRun[]; note?: CitationRun[]; /** The authors, for a style that replaces a repeated one with a dash. */ lead?: string };
/** Sorted for print. A numbered style numbers sources in that same order. */
export function formatSources(sources: readonly CitationRecord[], style: CitationStyle): FormattedSource[] {
  const byId = new Map(sources.map(source => [source.id, source]));
  if (style === "sbl") return collectBibliography(sources).entries.map(entry => byId.get(entry.id)!).sort(sblOrder).map(source => {
    const made = sblCitation(source);
    // SBL cites in notes, so the short form is the note itself.
    return { source, inText: runsText(made.note), reference: runsText(made.entry), work: made.noteWork, runs: made.entry, note: made.note, lead: made.lead };
  });
  return collectBibliography(sources).entries.map((entry, index) => {
    const source = byId.get(entry.id)!;
    const made = formatCitation({ authors: source.authors.map(name), year: source.year, title: source.title }, style, { number: index + 1 });
    return { source, inText: made.inText, work: made.reference, reference: [made.reference, details(source)].filter(Boolean).join(" ") };
  });
}

const firstStrong = (text: string) => /[\p{L}]/u.exec(text)?.[0] ?? "";
/** A whole right-to-left name or title stays one piece, so "כהן, דוד" keeps its order around the comma. */
const rowHtml = (text: string) => text.split(/(\u2068[^\u2068\u2069]*\u2069)/u).map((part, i) => {
  const first = i % 2 ? firstStrong(part) : "";
  return /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/u.test(first) ? `<bdi${/[\u0590-\u05ff\ufb1d-\ufb4f]/u.test(first) ? ' lang="he"' : ""} dir="rtl">${escapePrint(part.slice(1, -1))}</bdi>` : isolatedText(part);
}).join("");
const runsHtml = (runs: readonly CitationRun[]) => runs.map(run => run.italic ? `<em>${rowHtml(run.text)}</em>` : rowHtml(run.text)).join("");
/** The same authors as the entry above become a dash. */
function repeated(row: FormattedSource, above: FormattedSource | undefined): CitationRun[] {
  const [first, ...rest] = row.runs!;
  return row.lead && row.lead === above?.lead && first.text.startsWith(row.lead) ? [{ ...first, text: `———${ended(row.lead) ? "." : ""}${first.text.slice(row.lead.length)}` }, ...rest] : row.runs!;
}
const ended = (text: string) => text.endsWith(".");
export function bibliographySection(sources: readonly CitationRecord[], style: CitationStyle): PrintSection | null {
  const rows = formatSources(sources, style);
  return rows.length ? { title: "Bibliography", folio: "arabic", startOnRecto: false, blocks: [
    { html: `<h1>${escapePrint("Bibliography")}</h1>`, notes: [] },
    ...rows.map((row, i) => ({ html: `<p${style === "numeric" ? "" : ' class="source"'}>${row.runs ? runsHtml(repeated(row, rows[i - 1])) : rowHtml(row.reference)}</p>`, notes: [] })),
  ] } : null;
}
