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

export type WordReferencePage = {
  indexed: boolean;
  matches: WordReference[];
  next: number | null;
};
