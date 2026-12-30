import type { ReaderChapter } from "@/lib/reader-types";

export const MOST_VERSIONS = 4;
export type Version = {
  /** "original", "translation" (the reader's own English) or an edition's slug. */
  id: string;
  title: string; short: string; lang: string; dir: "ltr" | "rtl";
  /** This text is asked for separately, because the chapter does not carry it. */
  fetched: boolean;
};
// Names readers already know, for the row of choices. The full title heads each column.
const short = (title: string) => /\((JPS 1917)\)/.exec(title)?.[1] ?? title.replace("American Standard Version (1901)", "ASV 1901").split(" · ")[0];
const languages: Record<string, string> = { he: "Hebrew", hbo: "Hebrew", grc: "Greek", ar: "Arabic", en: "English" };

/** Every version of this chapter that can be lined up by verse. */
export function chapterVersions(chapter: ReaderChapter): Version[] {
  const versions: Version[] = [];
  if (chapter.languageCode !== "en" && chapter.verses.some(verse => verse.original)) {
    const name = languages[chapter.languageCode] ?? "Original";
    versions.push({ id: "original", title: name, short: name, lang: chapter.languageCode === "hbo" ? "he" : chapter.languageCode, dir: chapter.direction, fetched: false });
  }
  versions.push({ id: "translation", title: chapter.translationTitle, short: short(chapter.translationTitle), lang: "en", dir: "ltr", fetched: false });
  for (const choice of chapter.publicTranslationChoices ?? []) {
    // An edition with its own page has its own verse numbers, so it cannot be lined up here.
    if (choice.kind || (!choice.language && !chapter.verses.some(verse => verse.publicTranslationTexts?.[choice.slug]))) continue;
    versions.push({ id: choice.slug, title: choice.title, short: choice.compactTitle ?? short(choice.title), lang: choice.language ?? "en", dir: choice.language === "ar" ? "rtl" : "ltr", fetched: Boolean(choice.language) });
  }
  return versions;
}

/** The requested versions this chapter has, in the page's order. With fewer than two, the first two translations. */
export function pickVersions(versions: readonly Version[], asked: string): string[] {
  const wanted = new Set(asked.split(","));
  const found = versions.filter(version => wanted.has(version.id)).slice(0, MOST_VERSIONS).map(version => version.id);
  if (found.length >= Math.min(2, versions.length)) return found;
  const translations = versions.filter(version => version.id !== "original");
  return (translations.length > 1 ? translations : versions).slice(0, 2).map(version => version.id);
}

/** Two versions at least and four at most; the order never changes. */
export function toggleVersion(versions: readonly Version[], picked: readonly string[], id: string): string[] {
  const next = new Set(picked);
  if (next.has(id)) { if (next.size > 2) next.delete(id); } else if (next.size < MOST_VERSIONS) next.add(id);
  return versions.filter(version => next.has(version.id)).map(version => version.id);
}

export function comparisonHref(at: string, picked: readonly string[] = []): string {
  return `/research/translations?${new URLSearchParams({ at, ...(picked.length ? { with: picked.join(",") } : {}) })}`;
}
