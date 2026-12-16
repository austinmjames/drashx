import { parseReference, type ParsedReference } from "./references";
import { canonicalNumberedRange, displayChapterEntry, resolvesEnglishNumbering, type VerseNumbering } from "./verse-numbering";

export function canonicalProjectReferences(reference: ParsedReference, numbering: VerseNumbering): ParsedReference[] {
  if (numbering === "hebrew" || !resolvesEnglishNumbering(reference.osis) || reference.chapter == null) return [reference];
  if (reference.verseStart == null) {
    const address = displayChapterEntry(reference.osis, reference.chapter);
    return address ? [{...reference, chapter: address.chapter, verseStart: address.verse, verseEnd: address.verse}] : [];
  }
  return canonicalNumberedRange(reference.osis, reference.chapter, reference.verseStart, reference.verseEnd ?? reference.verseStart)
    .map(range => ({ ...reference, chapter: range.chapter, verseStart: range.start, verseEnd: range.end }));
}

/** Plain typed addresses use the project scheme; Hebrew: opts into the original address. */
export function typedProjectReference(query: string, numbering: VerseNumbering) {
  const value = /^(?:Hebrew)\s*:\s*(.+)$/iu.exec(query)?.[1];
  const reference = parseReference(value ?? query);
  return reference ? {
    reference,
    explicitHebrew: Boolean(value),
    targets: canonicalProjectReferences(reference, value ? "hebrew" : numbering),
  } : null;
}
