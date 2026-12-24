// Claude (#200): first slice of the publishing preflight checklist.
// Pure and deterministic: it reads only what the export selection already includes
// and returns structured findings with no user text, ids or telemetry.
import { hasPrintableChapter, type ExportOptions } from "./project-export-options";

export type PreflightFinding =
  | { code: "empty-manuscript" }
  // `position` is the 1-based place of the book in the selection, never a database id.
  | { code: "book-without-printable-content"; position: number };

export type PreflightResult = { ok: boolean; findings: PreflightFinding[] };

type PreflightChapter = Parameters<typeof hasPrintableChapter>[0] & { book: { id: number } };

// Scope the export will actually include, in selection order and without duplicates.
export function selectedBookIds(options: Pick<ExportOptions, "range" | "book" | "bookIds">): number[] {
  const ids = options.range === "project" ? options.bookIds : [options.book];
  return [...new Set(ids)];
}

export function exportPreflight(
  data: { chapters: readonly PreflightChapter[] },
  options: Pick<ExportOptions, "range" | "book" | "bookIds" | "commentary" | "original" | "translation">,
): PreflightResult {
  const withContent = new Set<number>();
  for (const chapter of data.chapters) {
    // Same predicate the exporter uses, so the check cannot drift from the output.
    if (hasPrintableChapter(chapter, options)) withContent.add(chapter.book.id);
  }
  const findings: PreflightFinding[] = [];
  const scope = selectedBookIds(options);
  if (!scope.some(id => withContent.has(id))) findings.push({ code: "empty-manuscript" });
  else scope.forEach((id, index) => {
    if (!withContent.has(id)) findings.push({ code: "book-without-printable-content", position: index + 1 });
  });
  return { ok: findings.length === 0, findings };
}

const MAX_TITLE = 80;
export type PreflightAdvice = { blocking: string | null; warnings: string[] };

// Plain-language text for the Export preview. `titles` are the display names of the selected books
// in selection order (as returned by selectedBookIds); a missing title falls back to its position.
export function describePreflight(result: PreflightResult, titles: readonly (string | undefined)[] = []): PreflightAdvice {
  const advice: PreflightAdvice = { blocking: null, warnings: [] };
  for (const finding of result.findings) {
    if (finding.code === "empty-manuscript") {
      advice.blocking = "Nothing in this selection has printable content with the current settings, so the export cannot be built. Include original text, translation or commentary, or choose a different book or range.";
    } else {
      const title = titles[finding.position - 1]?.replace(/\s+/gu, " ").trim().slice(0, MAX_TITLE);
      advice.warnings.push(`${title ? `\u201C${title}\u201D` : `Book ${finding.position} in your selection`} has nothing printable with these settings and is left out. The rest of the export is unaffected.`);
    }
  }
  return advice;
}
