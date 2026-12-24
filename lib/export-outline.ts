// Claude (#196): one book-preview outline built from the same ordered print model as the PDF.
// It lists only headings of sections the selected export actually prints. No page numbers.
import { collectTocEntries, type TocEntry } from "./toc-entries";
import { hasPrintableChapter, type ExportOptions } from "./project-export-options";
import { withBookApparatus } from "./book-apparatus";
import { sectionsForPrint } from "./project-export-content";
import type { ExportData } from "./project-export-data";

export const MAX_OUTLINE_ENTRIES = 3000;

export function exportOutline(project: ExportData, options: ExportOptions): { entries: TocEntry[]; truncated: boolean } {
  const printable = { ...project, chapters: project.chapters.filter(chapter => hasPrintableChapter(chapter, options)) };
  const all = collectTocEntries(withBookApparatus(sectionsForPrint(printable, options), options));
  return { entries: all.slice(0, MAX_OUTLINE_ENTRIES), truncated: all.length > MAX_OUTLINE_ENTRIES };
}
