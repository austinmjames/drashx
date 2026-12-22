"use server";

import { loadProjectChapterContent } from "./chapter-content";
import type { CommentaryRoute } from "./context";

export async function readProjectVersePanel(route: CommentaryRoute, verse: string) {
  const { panels, coverage, notice } = await loadProjectChapterContent(route);
  return Object.hasOwn(panels, verse)
    ? { panel: panels[verse], commentaryCount: notice ? undefined : coverage[verse]?.commentaryCount }
    : null;
}

export async function loadAdjacentProjectChapter(route:CommentaryRoute) {
  // Reuse the same project membership and per-verse permissions as direct navigation.
  const {chapter,panels,coverage,english,verseStart,introductionPanel,fallbackIntro,notice} = await loadProjectChapterContent(route);
  return {chapter,panels,coverage,english,verseStart,introductionPanel,fallbackIntro,notice};
}
