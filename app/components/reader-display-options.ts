"use client";

import { useSyncExternalStore } from "react";
import { projectPassageHref, publicPassageHref } from "@/lib/project-passage";
import type { PublicTranslationChoice } from "@/lib/public-translation-choice";
import type { ReaderChapter } from "@/lib/reader-types";

export type ChapterDisplayOptions = {
  slug: string;
  translationTitle: string;
  publicTranslationChoices: PublicTranslationChoice[];
  hasHebrew: boolean;
};

const optionsByPath = new Map<string, ChapterDisplayOptions>();
const listeners = new Set<() => void>();
function notify() { listeners.forEach(listener => listener()); }
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const serverSnapshot = () => null;

export function useChapterDisplayOptions(path: string) {
  return useSyncExternalStore(subscribe, () => optionsByPath.get(path.replace(/\/$/, "")) ?? null, serverSnapshot);
}

/** Only expose language and edition metadata for chapters mounted by this reader. */
export function registerChapterDisplayOptions(project: string | undefined, chapters: readonly ReaderChapter[]) {
  const registered = chapters.map(chapter => {
    const path = project ? projectPassageHref(project, chapter.slug, chapter.chapter) : publicPassageHref(chapter.slug, chapter.chapter);
    const available = new Set(chapter.verses.flatMap(verse => Object.keys(verse.publicTranslationTexts ?? {})));
    const data = {
      slug: chapter.slug,
      translationTitle: chapter.translationTitle,
      publicTranslationChoices: (chapter.publicTranslationChoices ?? []).filter(choice => available.has(choice.slug)),
      hasHebrew: /^(?:he|hbo)(?:-|$)/i.test(chapter.languageCode) && chapter.verses.some(verse => verse.original.trim()),
    };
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
