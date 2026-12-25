/** One stored word, already decoded. The browser does not parse morph codes. */
export type LexiconToken = {
  position: number;
  surface: string;
  lemma: string | null;
  root: string | null;
  prefixes: string | null;
  suffixes: string | null;
  partOfSpeech: string | null;
  gender: string | null;
  number: string | null;
  person: string | null;
  tenseOrStem: string | null;
  gloss: string | null;
  /** Display-only complete primary dictionary label, distinct from the full gloss. */
  interlinearGloss?: string | null;
  lexiconId: string | null;
  morphCode: string | null;
};

export function tokenHasEntry(token: LexiconToken | null): boolean {
  if (!token) return false;
  return Boolean(
    token.lemma ||
      token.root ||
      token.prefixes ||
      token.suffixes ||
      token.partOfSpeech ||
      token.gender ||
      token.number ||
      token.person ||
      token.tenseOrStem ||
      token.gloss ||
      token.lexiconId ||
      token.morphCode,
  );
}
