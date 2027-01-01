// Claude (#156): pure search and filtering for the citation picker, over already-visible records.
// Matching ignores case, accents, Hebrew points and direction marks; displayed text is never changed.
import type { CitationKind, CitationRecord } from "./citation-records";

export type CitationFilter = CitationKind | "all";

export function citationSearchKey(text: string): string {
  return text.normalize("NFKD").replace(/[\p{M}\p{Cf}]/gu, "").toLocaleLowerCase("und").replace(/ς/gu, "σ").replace(/[\s\u05be]+/gu, " ").trim();
}

// Every query word must appear in the title or a name. Source order is kept.
export function searchCitations(records: readonly CitationRecord[], query: string, kind: CitationFilter = "all"): CitationRecord[] {
  const words = citationSearchKey(query).split(" ").filter(Boolean);
  return records.filter(record => {
    if (kind !== "all" && record.kind !== kind) return false;
    const haystack = citationSearchKey([record.title, ...record.authors, ...(record.editors ?? []), ...(record.translators ?? [])].join("\n"));
    return words.every(word => haystack.includes(word));
  });
}
