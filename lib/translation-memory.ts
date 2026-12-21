export type TranslationMemoryCandidate = {
  verseId: number;
  osisId: string;
  source: string;
  language: string;
  translation: string;
};

export type TranslationMemoryMatch = {
  verseId: number;
  osisId: string;
  translation: string;
};

/** Collapse spacing only. Pointing, accents, and letters stay part of the source. */
export function normalizeMemorySource(text: string): string {
  return text.normalize("NFC").replace(/\s+/g, " ").trim();
}

/** Exact same-language matches from this project's edited translations. Never includes the open verse. */
export function translationMemoryMatches(
  source: string,
  language: string,
  currentVerseId: number,
  candidates: readonly TranslationMemoryCandidate[],
  limit = 5,
): TranslationMemoryMatch[] {
  const key = normalizeMemorySource(source);
  if (!key || !language) return [];
  const seen = new Set<string>();
  return candidates
    .filter((candidate) =>
      candidate.verseId !== currentVerseId &&
      candidate.language === language &&
      normalizeMemorySource(candidate.source) === key &&
      candidate.translation.trim().length > 0,
    )
    .sort((a, b) => a.verseId - b.verseId || a.osisId.localeCompare(b.osisId))
    .filter((candidate) => {
      const translation = candidate.translation.trim();
      if (seen.has(translation)) return false;
      seen.add(translation);
      return true;
    })
    .slice(0, limit)
    .map(({ verseId, osisId, translation }) => ({ verseId, osisId, translation: translation.trim() }));
}
