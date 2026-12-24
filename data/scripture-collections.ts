/** Catalog work identifiers. Bible works stay `tanakh` and `nt`. */
export const SCRIPTURE_WORKS = [
  "tanakh",
  "nt",
  "book-of-mormon",
  "doctrine-and-covenants",
  "pearl-of-great-price",
  "quran",
] as const;

export type ScriptureWork = (typeof SCRIPTURE_WORKS)[number];

export const SCRIPTURE_LICENSES = ["public-domain", "cc-by-3.0", "cc-by-4.0"] as const;
export type ScriptureLicense = (typeof SCRIPTURE_LICENSES)[number];

export type ScriptureRights = {
  license: ScriptureLicense;
  attribution: string;
  sourceUrl: string;
  /** Explicit verified adaptation permission; an open license alone does not make a pending edition editable. */
  editable: boolean;
};

export type ScriptureStructure = "chapter-verse" | "section-verse" | "surah-ayah";

export type ScriptureCollection = {
  id: ScriptureWork;
  title: string;
  pickerTitle: string;
  languageCode: string;
  direction: "rtl" | "ltr";
  structure: ScriptureStructure;
  chapterLabel: string;
  verseLabel: string;
  originalLabel: string;
  translationTitle: string;
  translationSlug: string;
  original: ScriptureRights;
  translation: ScriptureRights;
  books: readonly CollectionBook[];
};

export type CollectionBook = {
  osis: string;
  slug: string;
  title: string;
  sortOrder: number;
};

function books(rows: readonly [string, string, string][], startOrder: number): CollectionBook[] {
  return rows.map(([osis, slug, title], index) => ({
    osis,
    slug,
    title,
    sortOrder: startOrder + index,
  }));
}

const BOOK_OF_MORMON_BOOKS = books([
  ["1Ne", "1-nephi", "1 Nephi"],
  ["2Ne", "2-nephi", "2 Nephi"],
  ["Jacob", "jacob", "Jacob"],
  ["Enos", "enos", "Enos"],
  ["Jarom", "jarom", "Jarom"],
  ["Omni", "omni", "Omni"],
  ["WofM", "words-of-mormon", "Words of Mormon"],
  ["Mosiah", "mosiah", "Mosiah"],
  ["Alma", "alma", "Alma"],
  ["Hel", "helaman", "Helaman"],
  ["3Ne", "3-nephi", "3 Nephi"],
  ["4Ne", "4-nephi", "4 Nephi"],
  ["Morm", "mormon", "Mormon"],
  ["Ether", "ether", "Ether"],
  ["Moro", "moroni", "Moroni"],
], 1);

const DOCTRINE_AND_COVENANTS_BOOKS = books([
  ["DC", "doctrine-and-covenants", "Doctrine and Covenants"],
], 1);

const PEARL_OF_GREAT_PRICE_BOOKS = books([
  ["Moses", "moses", "Moses"],
  ["Abr", "abraham", "Abraham"],
  ["JS-M", "joseph-smith-matthew", "Joseph Smith—Matthew"],
  ["JS-H", "joseph-smith-history", "Joseph Smith—History"],
  ["AofF", "articles-of-faith", "Articles of Faith"],
], 1);

const QURAN_SURAHS = books([
  ["S001", "al-fatiha", "Al-Fatiha"],
  ["S002", "al-baqarah", "Al-Baqarah"],
  ["S003", "ali-imran", "Ali 'Imran"],
  ["S004", "an-nisa", "An-Nisa"],
  ["S005", "al-maidah", "Al-Ma'idah"],
  ["S006", "al-anam", "Al-An'am"],
  ["S007", "al-araf", "Al-A'raf"],
  ["S008", "al-anfal", "Al-Anfal"],
  ["S009", "at-tawbah", "At-Tawbah"],
  ["S010", "yunus", "Yunus"],
  ["S011", "hud", "Hud"],
  ["S012", "yusuf", "Yusuf"],
  ["S013", "ar-rad", "Ar-Ra'd"],
  ["S014", "ibrahim", "Ibrahim"],
  ["S015", "al-hijr", "Al-Hijr"],
  ["S016", "an-nahl", "An-Nahl"],
  ["S017", "al-isra", "Al-Isra"],
  ["S018", "al-kahf", "Al-Kahf"],
  ["S019", "maryam", "Maryam"],
  ["S020", "ta-ha", "Ta-Ha"],
  ["S021", "al-anbiya", "Al-Anbiya"],
  ["S022", "al-hajj", "Al-Hajj"],
  ["S023", "al-muminun", "Al-Mu'minun"],
  ["S024", "an-nur", "An-Nur"],
  ["S025", "al-furqan", "Al-Furqan"],
  ["S026", "ash-shuara", "Ash-Shu'ara"],
  ["S027", "an-naml", "An-Naml"],
  ["S028", "al-qasas", "Al-Qasas"],
  ["S029", "al-ankabut", "Al-'Ankabut"],
  ["S030", "ar-rum", "Ar-Rum"],
  ["S031", "luqman", "Luqman"],
  ["S032", "as-sajdah", "As-Sajdah"],
  ["S033", "al-ahzab", "Al-Ahzab"],
  ["S034", "saba", "Saba"],
  ["S035", "fatir", "Fatir"],
  ["S036", "ya-sin", "Ya-Sin"],
  ["S037", "as-saffat", "As-Saffat"],
  ["S038", "sad", "Sad"],
  ["S039", "az-zumar", "Az-Zumar"],
  ["S040", "ghafir", "Ghafir"],
  ["S041", "fussilat", "Fussilat"],
  ["S042", "ash-shura", "Ash-Shura"],
  ["S043", "az-zukhruf", "Az-Zukhruf"],
  ["S044", "ad-dukhan", "Ad-Dukhan"],
  ["S045", "al-jathiyah", "Al-Jathiyah"],
  ["S046", "al-ahqaf", "Al-Ahqaf"],
  ["S047", "muhammad", "Muhammad"],
  ["S048", "al-fath", "Al-Fath"],
  ["S049", "al-hujurat", "Al-Hujurat"],
  ["S050", "qaf", "Qaf"],
  ["S051", "adh-dhariyat", "Adh-Dhariyat"],
  ["S052", "at-tur", "At-Tur"],
  ["S053", "an-najm", "An-Najm"],
  ["S054", "al-qamar", "Al-Qamar"],
  ["S055", "ar-rahman", "Ar-Rahman"],
  ["S056", "al-waqiah", "Al-Waqi'ah"],
  ["S057", "al-hadid", "Al-Hadid"],
  ["S058", "al-mujadila", "Al-Mujadila"],
  ["S059", "al-hashr", "Al-Hashr"],
  ["S060", "al-mumtahanah", "Al-Mumtahanah"],
  ["S061", "as-saff", "As-Saff"],
  ["S062", "al-jumuah", "Al-Jumu'ah"],
  ["S063", "al-munafiqun", "Al-Munafiqun"],
  ["S064", "at-taghabun", "At-Taghabun"],
  ["S065", "at-talaq", "At-Talaq"],
  ["S066", "at-tahrim", "At-Tahrim"],
  ["S067", "al-mulk", "Al-Mulk"],
  ["S068", "al-qalam", "Al-Qalam"],
  ["S069", "al-haqqah", "Al-Haqqah"],
  ["S070", "al-maarij", "Al-Ma'arij"],
  ["S071", "nuh", "Nuh"],
  ["S072", "al-jinn", "Al-Jinn"],
  ["S073", "al-muzzammil", "Al-Muzzammil"],
  ["S074", "al-muddaththir", "Al-Muddaththir"],
  ["S075", "al-qiyamah", "Al-Qiyamah"],
  ["S076", "al-insan", "Al-Insan"],
  ["S077", "al-mursalat", "Al-Mursalat"],
  ["S078", "an-naba", "An-Naba"],
  ["S079", "an-naziat", "An-Nazi'at"],
  ["S080", "abasa", "'Abasa"],
  ["S081", "at-takwir", "At-Takwir"],
  ["S082", "al-infitar", "Al-Infitar"],
  ["S083", "al-mutaffifin", "Al-Mutaffifin"],
  ["S084", "al-inshiqaq", "Al-Inshiqaq"],
  ["S085", "al-buruj", "Al-Buruj"],
  ["S086", "at-tariq", "At-Tariq"],
  ["S087", "al-ala", "Al-A'la"],
  ["S088", "al-ghashiyah", "Al-Ghashiyah"],
  ["S089", "al-fajr", "Al-Fajr"],
  ["S090", "al-balad", "Al-Balad"],
  ["S091", "ash-shams", "Ash-Shams"],
  ["S092", "al-layl", "Al-Layl"],
  ["S093", "ad-duhaa", "Ad-Duhaa"],
  ["S094", "ash-sharh", "Ash-Sharh"],
  ["S095", "at-tin", "At-Tin"],
  ["S096", "al-alaq", "Al-'Alaq"],
  ["S097", "al-qadr", "Al-Qadr"],
  ["S098", "al-bayyinah", "Al-Bayyinah"],
  ["S099", "az-zalzalah", "Az-Zalzalah"],
  ["S100", "al-adiyat", "Al-'Adiyat"],
  ["S101", "al-qariah", "Al-Qari'ah"],
  ["S102", "at-takathur", "At-Takathur"],
  ["S103", "al-asr", "Al-'Asr"],
  ["S104", "al-humazah", "Al-Humazah"],
  ["S105", "al-fil", "Al-Fil"],
  ["S106", "quraysh", "Quraysh"],
  ["S107", "al-maun", "Al-Ma'un"],
  ["S108", "al-kawthar", "Al-Kawthar"],
  ["S109", "al-kafirun", "Al-Kafirun"],
  ["S110", "an-nasr", "An-Nasr"],
  ["S111", "al-masad", "Al-Masad"],
  ["S112", "al-ikhlas", "Al-Ikhlas"],
  ["S113", "al-falaq", "Al-Falaq"],
  ["S114", "an-nas", "An-Nas"],
], 1);

const pendingOriginal = (attribution: string, sourceUrl: string, license: ScriptureLicense, editable: boolean): ScriptureRights => ({
  license, attribution, sourceUrl, editable,
});

export const EXPANSION_COLLECTIONS: readonly ScriptureCollection[] = [
  {
    id: "book-of-mormon",
    title: "Book of Mormon",
    pickerTitle: "Book of Mormon",
    languageCode: "en",
    direction: "ltr",
    structure: "chapter-verse",
    chapterLabel: "Chapter",
    verseLabel: "Verse",
    originalLabel: "English",
    translationTitle: "1920 edition",
    translationSlug: "bom-1920",
    original: pendingOriginal(
      "1830 Palmyra edition (U.S. public domain). Digitized by BYU OpenScripture, WordCruncher and BYU Office of Digital Humanities, CC BY 4.0. Source revision 5bb892306b4cf27e6aabd2f675fb67bbbc57eb5d.",
      "https://github.com/BYU-ODH/OpenScripture/tree/5bb892306b4cf27e6aabd2f675fb67bbbc57eb5d",
      "cc-by-4.0",
      true,
    ),
    translation: pendingOriginal(
      "1920 edition (U.S. public domain). Digitized by BYU OpenScripture, WordCruncher and BYU Office of Digital Humanities, CC BY 4.0. Verse text only; 1981/2013 Church headings and footnotes excluded.",
      "https://github.com/BYU-ODH/OpenScripture/tree/5bb892306b4cf27e6aabd2f675fb67bbbc57eb5d",
      "cc-by-4.0",
      true,
    ),
    books: BOOK_OF_MORMON_BOOKS,
  },
  {
    id: "doctrine-and-covenants",
    title: "Doctrine and Covenants",
    pickerTitle: "Doctrine and Covenants",
    languageCode: "en",
    direction: "ltr",
    structure: "section-verse",
    chapterLabel: "Section",
    verseLabel: "Verse",
    originalLabel: "English",
    translationTitle: "1921 edition",
    translationSlug: "dc-1921",
    original: pendingOriginal(
      "1835 edition, public domain. Import pending.",
      "https://www.drashx.com",
      "public-domain",
      false,
    ),
    translation: pendingOriginal(
      "1921 edition, public domain. Import pending.",
      "https://www.drashx.com",
      "public-domain",
      false,
    ),
    books: DOCTRINE_AND_COVENANTS_BOOKS,
  },
  {
    id: "pearl-of-great-price",
    title: "Pearl of Great Price",
    pickerTitle: "Pearl of Great Price",
    languageCode: "en",
    direction: "ltr",
    structure: "chapter-verse",
    chapterLabel: "Chapter",
    verseLabel: "Verse",
    originalLabel: "English",
    translationTitle: "1921 edition",
    translationSlug: "pgp-1921",
    original: pendingOriginal(
      "1851 edition, public domain. Import pending.",
      "https://www.drashx.com",
      "public-domain",
      false,
    ),
    translation: pendingOriginal(
      "1921 edition, public domain. Import pending.",
      "https://www.drashx.com",
      "public-domain",
      false,
    ),
    books: PEARL_OF_GREAT_PRICE_BOOKS,
  },
  {
    id: "quran",
    title: "Quran",
    pickerTitle: "Quran",
    languageCode: "ar",
    direction: "rtl",
    structure: "surah-ayah",
    chapterLabel: "Surah",
    verseLabel: "Ayah",
    originalLabel: "Arabic",
    translationTitle: "Pickthall 1930",
    translationSlug: "pickthall-1930",
    original: pendingOriginal(
      "Tanzil Uthmani Arabic, CC BY 3.0; verbatim only under Tanzil terms. Import pending.",
      "https://tanzil.net/docs/Text_License",
      "cc-by-3.0",
      false,
    ),
    translation: pendingOriginal(
      "Marmaduke Pickthall (1930), public-domain original publication in the US. Exact digital witness and verse alignment not yet verified.",
      "https://en.wikisource.org/wiki/File:The_Meaning_of_the_Glorious_Koran_(1930).pdf",
      "public-domain",
      false,
    ),
    books: QURAN_SURAHS,
  },
];

export const EXPANSION_BOOKS: readonly CollectionBook[] = EXPANSION_COLLECTIONS.flatMap((collection) => [...collection.books]);

export const EXPANSION_COLLECTION_IDS = EXPANSION_COLLECTIONS.map((collection) => collection.id);

export function isScriptureWork(value: unknown): value is ScriptureWork {
  return typeof value === "string" && (SCRIPTURE_WORKS as readonly string[]).includes(value);
}

export function isScriptureLicense(value: unknown): value is ScriptureLicense {
  return typeof value === "string" && (SCRIPTURE_LICENSES as readonly string[]).includes(value);
}

export function scriptureCollection(id: string): ScriptureCollection | null {
  return EXPANSION_COLLECTIONS.find((collection) => collection.id === id) ?? null;
}

export function collectionForBookSlug(slug: string): ScriptureCollection | null {
  return EXPANSION_COLLECTIONS.find((collection) => collection.books.some((book) => book.slug === slug)) ?? null;
}

export function scriptureWorkTitle(work: string): string {
  if (work === "tanakh") return "Hebrew Bible";
  if (work === "nt") return "New Testament";
  return scriptureCollection(work)?.title ?? work;
}

export function scriptureOriginalLabel(languageCode: string, work?: string): string {
  if (languageCode === "hbo" || languageCode === "he") return "Hebrew";
  if (languageCode === "grc") return "Greek";
  if (languageCode === "ar") return "Arabic";
  if (languageCode === "en") return scriptureCollection(work ?? "")?.originalLabel ?? "English";
  return languageCode;
}

export function scriptureTranslationLabel(work: string, fallbackTitle?: string): string {
  if (work === "tanakh") return "JPS 1917";
  if (work === "nt") return "WEB";
  return scriptureCollection(work)?.translationTitle ?? fallbackTitle ?? "English";
}

/** Quran surahs keep one chapter whose number is the surah. */
export function canonicalChapterForBook(slug: string, chapter: number): number {
  const collection = collectionForBookSlug(slug);
  if (collection?.structure !== "surah-ayah") return chapter;
  const book = collection.books.find((item) => item.slug === slug);
  return book?.sortOrder ?? chapter;
}
