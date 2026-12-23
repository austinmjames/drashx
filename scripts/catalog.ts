import { EXPANSION_BOOKS } from "@/data/scripture-collections";

export type BookSpec = {
  osis: string;
  slug: string;
  title: string;
  sortOrder: number;
  /** Open Scriptures Hebrew Bible filename stem, Tanakh only. */
  morphhb?: string;
  /** Sefaria book title, Tanakh only. */
  sefaria?: string;
  /** SBLGNT text filename, New Testament only. */
  sbl?: string;
  /** TehShrike WEB JSON filename, New Testament only. */
  web?: string;
};

export const TANAKH_BOOKS: BookSpec[] = [
  ["Gen", "genesis", "Genesis", "Gen", "Genesis"],
  ["Exod", "exodus", "Exodus", "Exod", "Exodus"],
  ["Lev", "leviticus", "Leviticus", "Lev", "Leviticus"],
  ["Num", "numbers", "Numbers", "Num", "Numbers"],
  ["Deut", "deuteronomy", "Deuteronomy", "Deut", "Deuteronomy"],
  ["Josh", "joshua", "Joshua", "Josh", "Joshua"],
  ["Judg", "judges", "Judges", "Judg", "Judges"],
  ["1Sam", "1-samuel", "I Samuel", "1Sam", "I Samuel"],
  ["2Sam", "2-samuel", "II Samuel", "2Sam", "II Samuel"],
  ["1Kgs", "1-kings", "I Kings", "1Kgs", "I Kings"],
  ["2Kgs", "2-kings", "II Kings", "2Kgs", "II Kings"],
  ["Isa", "isaiah", "Isaiah", "Isa", "Isaiah"],
  ["Jer", "jeremiah", "Jeremiah", "Jer", "Jeremiah"],
  ["Ezek", "ezekiel", "Ezekiel", "Ezek", "Ezekiel"],
  ["Hos", "hosea", "Hosea", "Hos", "Hosea"],
  ["Joel", "joel", "Joel", "Joel", "Joel"],
  ["Amos", "amos", "Amos", "Amos", "Amos"],
  ["Obad", "obadiah", "Obadiah", "Obad", "Obadiah"],
  ["Jonah", "jonah", "Jonah", "Jonah", "Jonah"],
  ["Mic", "micah", "Micah", "Mic", "Micah"],
  ["Nah", "nahum", "Nahum", "Nah", "Nahum"],
  ["Hab", "habakkuk", "Habakkuk", "Hab", "Habakkuk"],
  ["Zeph", "zephaniah", "Zephaniah", "Zeph", "Zephaniah"],
  ["Hag", "haggai", "Haggai", "Hag", "Haggai"],
  ["Zech", "zechariah", "Zechariah", "Zech", "Zechariah"],
  ["Mal", "malachi", "Malachi", "Mal", "Malachi"],
  ["Ps", "psalms", "Psalms", "Ps", "Psalms"],
  ["Prov", "proverbs", "Proverbs", "Prov", "Proverbs"],
  ["Job", "job", "Job", "Job", "Job"],
  ["Song", "song-of-songs", "Song of Songs", "Song", "Song of Songs"],
  ["Ruth", "ruth", "Ruth", "Ruth", "Ruth"],
  ["Lam", "lamentations", "Lamentations", "Lam", "Lamentations"],
  ["Eccl", "ecclesiastes", "Ecclesiastes", "Eccl", "Ecclesiastes"],
  ["Esth", "esther", "Esther", "Esth", "Esther"],
  ["Dan", "daniel", "Daniel", "Dan", "Daniel"],
  ["Ezra", "ezra", "Ezra", "Ezra", "Ezra"],
  ["Neh", "nehemiah", "Nehemiah", "Neh", "Nehemiah"],
  ["1Chr", "1-chronicles", "I Chronicles", "1Chr", "I Chronicles"],
  ["2Chr", "2-chronicles", "II Chronicles", "2Chr", "II Chronicles"],
].map(([osis, slug, title, morphhb, sefaria], index) => ({
  osis,
  slug,
  title,
  morphhb,
  sefaria,
  sortOrder: index + 1,
}));

export const NT_BOOKS: BookSpec[] = [
  ["Matt", "matthew", "Matthew", "Matt.txt", "matthew.json"],
  ["Mark", "mark", "Mark", "Mark.txt", "mark.json"],
  ["Luke", "luke", "Luke", "Luke.txt", "luke.json"],
  ["John", "john", "John", "John.txt", "john.json"],
  ["Acts", "acts", "Acts", "Acts.txt", "acts.json"],
  ["Rom", "romans", "Romans", "Rom.txt", "romans.json"],
  ["1Cor", "1-corinthians", "I Corinthians", "1Cor.txt", "1corinthians.json"],
  ["2Cor", "2-corinthians", "II Corinthians", "2Cor.txt", "2corinthians.json"],
  ["Gal", "galatians", "Galatians", "Gal.txt", "galatians.json"],
  ["Eph", "ephesians", "Ephesians", "Eph.txt", "ephesians.json"],
  ["Phil", "philippians", "Philippians", "Phil.txt", "philippians.json"],
  ["Col", "colossians", "Colossians", "Col.txt", "colossians.json"],
  ["1Thess", "1-thessalonians", "I Thessalonians", "1Thess.txt", "1thessalonians.json"],
  ["2Thess", "2-thessalonians", "II Thessalonians", "2Thess.txt", "2thessalonians.json"],
  ["1Tim", "1-timothy", "I Timothy", "1Tim.txt", "1timothy.json"],
  ["2Tim", "2-timothy", "II Timothy", "2Tim.txt", "2timothy.json"],
  ["Titus", "titus", "Titus", "Titus.txt", "titus.json"],
  ["Phlm", "philemon", "Philemon", "Phlm.txt", "philemon.json"],
  ["Heb", "hebrews", "Hebrews", "Heb.txt", "hebrews.json"],
  ["Jas", "james", "James", "Jas.txt", "james.json"],
  ["1Pet", "1-peter", "I Peter", "1Pet.txt", "1peter.json"],
  ["2Pet", "2-peter", "II Peter", "2Pet.txt", "2peter.json"],
  ["1John", "1-john", "I John", "1John.txt", "1john.json"],
  ["2John", "2-john", "II John", "2John.txt", "2john.json"],
  ["3John", "3-john", "III John", "3John.txt", "3john.json"],
  ["Jude", "jude", "Jude", "Jude.txt", "jude.json"],
  ["Rev", "revelation", "Revelation", "Rev.txt", "revelation.json"],
].map(([osis, slug, title, sbl, web], index) => ({
  osis,
  slug,
  title,
  sbl,
  web,
  sortOrder: index + 1,
}));

export const ALL_BOOKS = [...TANAKH_BOOKS, ...NT_BOOKS, ...EXPANSION_BOOKS];

/** Jewish order, matching TANAKH_BOOKS. Torah, then Nevi'im, then Ketuvim. */
export const TANAKH_DIVISIONS = [
  { id: "torah", title: "Torah", books: TANAKH_BOOKS.slice(0, 5) },
  { id: "neviim", title: "Nevi'im", books: TANAKH_BOOKS.slice(5, 26) },
  { id: "ketuvim", title: "Ketuvim", books: TANAKH_BOOKS.slice(26) },
] as const;

export const READER_DIVISIONS = [
  ...TANAKH_DIVISIONS,
  { id: "nt", title: "New Testament", books: NT_BOOKS },
] as const;

export function booksByOsis(codes: string[]): BookSpec[] {
  const wanted = new Set(codes);
  const found = ALL_BOOKS.filter((book) => wanted.has(book.osis));
  const missing = codes.filter((code) => !found.some((book) => book.osis === code));
  if (missing.length > 0) {
    throw new Error(`Unknown book code: ${missing.join(", ")}`);
  }
  return found;
}
