export type WordReference = {
  osisId: string;
  book: string;
  title: string;
  chapter: number;
  verse: number;
  original: string;
  translation: string;
  translationTitle: string;
  lang: "he" | "grc";
};

/** How often the word occurs in one book, across everything indexed. */
export type WordReferenceBook = { book: string; title: string; times: number };

export type WordReferencePage = {
  indexed: boolean;
  /** Only with the first unfiltered page. */
  books?: WordReferenceBook[];
  matches: WordReference[];
  next: number | null;
};
