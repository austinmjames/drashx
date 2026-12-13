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

/** Small index so the reader can list books without parsing every verse file. */
export type CatalogBook = {
  osis: string;
  slug: string;
  title: string;
  abbreviation: string;
  sortOrder: number;
  work: "tanakh" | "nt";
  direction: "rtl" | "ltr";
  languageCode: string;
  translationTitle: string;
  /** Chapter numbers that actually occur, in order. */
  chapters: number[];
  verses: number;
};

export type TextCatalog = {
  generatedAt: string;
  books: CatalogBook[];
};
