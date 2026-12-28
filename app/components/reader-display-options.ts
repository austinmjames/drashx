"use client";

import {interlinearEligible} from "@/lib/interlinear";
import { useSyncExternalStore } from "react";
import { projectPassageHref, publicPassageHref } from "@/lib/project-passage";
import type {PublicOriginalChoice} from "@/lib/public-original-source";
import type { PublicTranslationChoice } from "@/lib/public-translation-choice";
import type { ReaderChapter } from "@/lib/reader-types";

export type ChapterDisplayOptions = {
  slug: string;
  translationTitle: string;
  activeTranslation?:ReaderChapter["activeTranslation"];
  chapterNumber?: number;
  sourceEditionDiscovery?: boolean;
  publicTranslationChoices: PublicTranslationChoice[];
  hasHebrew: boolean;
  originalDirection:"rtl"|"ltr";
  publicOriginalChoices:PublicOriginalChoice[];
  hasInterlinear:boolean;
};

const optionsByPath = new Map<string, ChapterDisplayOptions>();
const listeners = new Set<() => void>();
function notify() { listeners.forEach(listener => listener()); }
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const serverSnapshot = () => null;

export function chapterDisplayOptions(chapter: ReaderChapter): ChapterDisplayOptions {
  const available = new Set(chapter.verses.flatMap(verse => Object.keys(verse.publicTranslationTexts ?? {})));
  return {
      slug: chapter.slug,
      translationTitle: chapter.translationTitle,
      activeTranslation:chapter.activeTranslation,
      chapterNumber: chapter.chapter,
      sourceEditionDiscovery: chapter.sourceEditionDiscovery,
      publicTranslationChoices: (chapter.publicTranslationChoices ?? []).filter(choice => choice.kind==="named-base"||choice.language||available.has(choice.slug)),
      originalDirection:chapter.direction,
      publicOriginalChoices:chapter.publicOriginalChoices??[],
      hasInterlinear:interlinearEligible(chapter.languageCode)&&chapter.verses.some(verse=>verse.original.trim()&&!verse.omittedInBase),
      hasHebrew: /^(?:he|hbo)(?:-|$)/i.test(chapter.languageCode) && chapter.verses.some(verse => verse.original.trim()),
  };
}

/** Only expose language and edition metadata for chapters mounted by this reader. */
export function registerChapterDisplayOptions(project: string | undefined, chapters: readonly ReaderChapter[]) {
  const registered = chapters.map(chapter => {
    const path = project ? projectPassageHref(project, chapter.slug, chapter.chapter) : publicPassageHref(chapter.slug, chapter.chapter);
    const data = chapterDisplayOptions(chapter);
    optionsByPath.set(path, data);
    return { path, data };
  });
  notify();
  return () => {
    for (const { path, data } of registered) {
      if (optionsByPath.get(path) === data) optionsByPath.delete(path);
    }
    notify();
  };
}

export type SectionDisplayOptions = {
  hasOriginal: boolean;
  hasTranslation: boolean;
};
const sectionOptionsByPath = new Map<string, SectionDisplayOptions>();

export function useSectionDisplayOptions(path: string) {
  return useSyncExternalStore(subscribe, () => sectionOptionsByPath.get(path.replace(/\/$/, "")) ?? null, serverSnapshot);
}

/** The header exposes controls only for a mounted section with readable text.
 * No language-availability guess is made from a work title or route alone. */
export function registerSectionDisplayOptions(path: string, data: SectionDisplayOptions) {
  const key=path.replace(/\/$/,"");
  if (!data.hasOriginal && !data.hasTranslation) return () => {};
  sectionOptionsByPath.set(key,data);
  notify();
  return () => {
    if (sectionOptionsByPath.get(key)===data) sectionOptionsByPath.delete(key);
    notify();
  };
}
