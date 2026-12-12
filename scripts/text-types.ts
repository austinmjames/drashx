export type VerseRecord = {
  osisId: string;
  chapter: number;
  number: number;
  original: string;
  omittedInBase: boolean;
  /** Empty when the base translation has no text for this verse. */
  translation: string;
};

export type BookFile = {
  osis: string;
  slug: string;
  title: string;
  abbreviation: string;
  sortOrder: number;
  verses: VerseRecord[];
};

export type WorkManifest = {
  slug: string;
  title: string;
  languageCode: string;
  direction: "rtl" | "ltr";
  license: string;
  sourceUrl: string;
  attribution: string;
  baseTranslation: {
    slug: string;
    title: string;
    languageCode: "en";
    license: string;
    sourceUrl: string;
    attribution: string;
  };
  books: { file: string }[];
};

export type Manifest = {
  generatedAt: string;
  works: WorkManifest[];
};
