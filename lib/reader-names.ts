export const readerNamings = ["neutral", "jewish", "christian"] as const;
export type ReaderNaming = (typeof readerNamings)[number];

const hebrewTitles: Readonly<Record<string,string>> = {
  genesis:"Bereishit", exodus:"Shemot", leviticus:"Vayikra", numbers:"Bamidbar", deuteronomy:"Devarim",
  joshua:"Yehoshua", judges:"Shoftim", "1-samuel":"I Shmuel", "2-samuel":"II Shmuel",
  "1-kings":"I Melakhim", "2-kings":"II Melakhim", isaiah:"Yeshayahu", jeremiah:"Yirmeyahu", ezekiel:"Yechezkel",
  hosea:"Hoshea", joel:"Yoel", amos:"Amos", obadiah:"Ovadiah", jonah:"Yonah", micah:"Mikhah", nahum:"Nachum",
  habakkuk:"Chavakuk", zephaniah:"Tzefaniah", haggai:"Chaggai", zechariah:"Zekhariah", malachi:"Malakhi",
  psalms:"Tehillim", proverbs:"Mishlei", job:"Iyov", "song-of-songs":"Shir HaShirim", ruth:"Rut",
  lamentations:"Eikhah", ecclesiastes:"Kohelet", esther:"Esther", daniel:"Daniel", ezra:"Ezra", nehemiah:"Nechemiah",
  "1-chronicles":"I Divrei HaYamim", "2-chronicles":"II Divrei HaYamim",
};

export function readerNaming(selected: string | null | undefined, legacy?: string | null): ReaderNaming {
  const value = (selected ?? legacy ?? "").trim().toLowerCase();
  if (value === "judaism" || value === "jewish") return "jewish";
  if (["christianity","christian","catholic","protestant","latter-day saint"].includes(value)) return "christian";
  return "neutral";
}
export function readerBookName(naming: ReaderNaming, slug: string, title: string) {
  return naming === "jewish" ? hebrewTitles[slug] ?? title : title;
}
export function hebrewBibleName(naming: ReaderNaming) {
  return naming === "jewish" ? "Tanakh" : naming === "christian" ? "Old Testament" : "Hebrew Bible";
}
export const readerHebrewAlias = hebrewTitles;
