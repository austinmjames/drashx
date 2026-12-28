import type { ProjectTranslationEditingStatus } from "@/lib/catalog-rights";
import type { PublicTranslationChoice, PublicTranslationTexts } from "@/lib/public-translation-choice";

import type {PublicOriginalChoice,PublicOriginalTexts} from "@/lib/public-original-source";

export type VerseHighlight = {
  start: number;
  end: number;
};

export type ReaderVerse = {
  osisId: string;
  number: number;
  original: string;
  translation: string;
  publicTranslationTexts?: PublicTranslationTexts;
  publicOriginalTexts?: PublicOriginalTexts;
  omittedInBase: boolean;
  parashah: string | null;
};

export type ChapterPointer = {
  slug: string;
  chapter: number;
  title: string;
  osis: string;
};

export type ReaderChapter = {
  osis: string;
  slug: string;
  title: string;
  chapter: number;
  direction: "rtl" | "ltr";
  languageCode: string;
  translationTitle: string;
  /** Explicit active project translation identity, distinct from comparison choices. */
  activeTranslation?: import("./reader-translation-label").ReaderTranslationIdentity & {custom?:boolean};
  /** Project workflow capability, separate from the base-edition rights. */
  translationEditing?: ProjectTranslationEditingStatus;
  publicTranslationChoices?: PublicTranslationChoice[];
  sourceEditionDiscovery?: boolean;
  publicOriginalChoices?:PublicOriginalChoice[];
  workTitle: string;
  work?: string;
  chapterLabel?: string;
  verseLabel?: string;
  sourceAttribution?: string;
  showWorkTitle?: boolean;
  source: "database" | "files";
  notice: string | null;
  verses: ReaderVerse[];
  prev: ChapterPointer | null;
  next: ChapterPointer | null;
};

export type PickerBook = {
  osis: string;
  slug: string;
  title: string;
  chapters: number;
};

export type PickerDivision = {
  id: string;
  title: string;
  books: PickerBook[];
};

export function parseVerseQuery(value: string | undefined): VerseHighlight | null {
  if (!value) return null;
  const match = /^(\d+)(?:-(\d+))?$/.exec(value);
  if (!match) return null;
  const start = Number(match[1]);
  const end = match[2] ? Number(match[2]) : start;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < 1) return null;
  return { start: Math.min(start, end), end: Math.max(start, end) };
}
