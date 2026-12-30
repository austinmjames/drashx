// Formats stored sources (#156, #157, #166) as in-text citations and a printable bibliography.
import { collectBibliography } from "./bibliography-collection";
import { formatCitation, type CitationName, type CitationStyle } from "./citation-formatting";
import type { CitationRecord } from "./citation-records";
import { escapePrint, isolatedText, type PrintSection } from "./project-export-content";

export const BIBLIOGRAPHY_STYLES = [{ value: "author-date", label: "Author and date" }, { value: "numeric", label: "Numbered" }] as const;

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

export type FormattedSource = { source: CitationRecord; inText: string; reference: string; /** The reference without publisher, link or other details. */ work: string };
/** Sorted for print. A numbered style numbers sources in that same order. */
export function formatSources(sources: readonly CitationRecord[], style: CitationStyle): FormattedSource[] {
  const byId = new Map(sources.map(source => [source.id, source]));
  return collectBibliography(sources).entries.map((entry, index) => {
    const source = byId.get(entry.id)!;
    const made = formatCitation({ authors: source.authors.map(name), year: source.year, title: source.title }, style, { number: index + 1 });
    return { source, inText: made.inText, work: made.reference, reference: [made.reference, details(source)].filter(Boolean).join(" ") };
  });
}

export function bibliographySection(sources: readonly CitationRecord[], style: CitationStyle): PrintSection | null {
  const rows = formatSources(sources, style);
  return rows.length ? { title: "Bibliography", folio: "arabic", startOnRecto: false, blocks: [
    { html: `<h1>${escapePrint("Bibliography")}</h1>`, notes: [] },
    ...rows.map(row => ({ html: `<p>${isolatedText(row.reference)}</p>`, notes: [] })),
  ] } : null;
}
