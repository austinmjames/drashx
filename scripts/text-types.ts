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

export type ScriptureLicense = "public-domain" | "cc-by-3.0" | "cc-by-4.0" | "cc-by-sa-4.0" | "cc-by-nd-4.0";

export type WorkManifest = {
  slug: string;
  title: string;
  languageCode: string;
  direction: "rtl" | "ltr";
  license: string;
  sourceUrl: string;
  attribution: string;
  /** Public-domain and CC BY works may be edited; omitted means editable. */
  editable?: boolean;
  baseTranslation: {
    slug: string;
    title: string;
    languageCode: "en";
    license: string;
    sourceUrl: string;
    attribution: string;
    editable?: boolean;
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
  work: "tanakh" | "nt" | "book-of-mormon" | "doctrine-and-covenants" | "pearl-of-great-price" | "quran";
  direction: "rtl" | "ltr";
  languageCode: string;
  translationTitle: string;
  license?: ScriptureLicense;
  attribution?: string;
  editable?: boolean;
  translationLicense?: ScriptureLicense;
  translationAttribution?: string;
  translationEditable?: boolean;
  /** Chapter numbers that actually occur, in order. */
  chapters: number[];
  verses: number;
};

export type CatalogWorkRights = {
  slug: string;
  original: {
    license: ScriptureLicense;
    attribution: string;
    sourceUrl: string;
    editable: boolean;
  };
  translation: {
    license: ScriptureLicense;
    attribution: string;
    sourceUrl: string;
    editable: boolean;
  };
};

export type TextCatalog = {
  generatedAt: string;
  books: CatalogBook[];
  works?: CatalogWorkRights[];
};
