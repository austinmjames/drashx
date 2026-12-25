// Claude (#196): first slice of the automatic table of contents.
// A pure, ordered collector over the print sections the exporter already built.
// It reads only section metadata (never block HTML), so notes, replies and other
// body text cannot reach it. It invents no page numbers: pagination is a later slice.
import type { PrintSection } from "./project-export-content";

export type TocEntry = {
  // Stable for the same sections: ordinal-based, never derived from user text.
  id: string;
  depth: 1 | 2;
  kind: "book" | "chapter" | "section";
  label: string;
  direction: "rtl" | "ltr";
  // Index into the PrintSection[] this entry points at, so a renderer can find its page later.
  sectionIndex: number;
};

const HEBREW_OR_ARABIC = /[\u0590-\u05ff\ufb1d-\ufb4f\u0600-\u06ff\u0750-\u077f]/u;
const LATIN_OR_GREEK = /[A-Za-z\u00c0-\u024f\u0370-\u03ff\u1f00-\u1fff]/u;

// Collapse whitespace and drop control characters; keep every other Unicode character as written.
function cleanLabel(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f-\u009f]/gu, " ").replace(/\s+/gu, " ").trim();
}

// Direction of the first strong letter, matching how the browser would pick it.
export function labelDirection(label: string): "rtl" | "ltr" {
  const rtl = label.search(HEBREW_OR_ARABIC);
  const ltr = label.search(LATIN_OR_GREEK);
  return rtl !== -1 && (ltr === -1 || rtl < ltr) ? "rtl" : "ltr";
}

export function collectTocEntries(sections: readonly Pick<PrintSection, "title" | "chapter">[]): TocEntry[] {
  const entries: TocEntry[] = [];
  const push = (entry: Omit<TocEntry, "id" | "direction">) => {
    entries.push({ ...entry, id: `toc-${entries.length + 1}`, direction: labelDirection(entry.label) });
  };
  let currentBook: string | null = null;
  sections.forEach((section, sectionIndex) => {
    const title = cleanLabel(String(section.title ?? ""));
    if (!title) return;
    if (section.chapter === undefined) {
      currentBook = null;
      push({ depth: 1, kind: "section", label: title, sectionIndex });
      return;
    }
    // A book heading appears once, before the first chapter section of each consecutive run.
    if (currentBook !== title) {
      currentBook = title;
      push({ depth: 1, kind: "book", label: title, sectionIndex });
    }
    push({ depth: 2, kind: "chapter", label: `${title} ${section.chapter}`, sectionIndex });
  });
  return entries;
}
