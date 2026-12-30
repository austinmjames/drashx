"use server";

import { loadProjectChapterContent } from "./chapter-content";
import type { CommentaryRoute } from "./context";

export async function readProjectVersePanel(route: CommentaryRoute, verse: string) {
  const { panels, panelRevisions, coverage, notice } = await loadProjectChapterContent(route);
  // A partial read can look like "No commentary on this verse yet". It never replaces what is already open.
  return !notice && Object.hasOwn(panels, verse) ? { panel: panels[verse], revision:panelRevisions[verse], commentaryCount: coverage[verse]?.commentaryCount, attention: coverage[verse]?.attention } : null;
}

export async function loadAdjacentProjectChapter(route:CommentaryRoute) {
  // Reuse the same project membership and per-verse permissions as direct navigation.
  const {chapter,panels,panelRevisions,coverage,english,verseStart,introductionPanel,fallbackIntro,notice} = await loadProjectChapterContent(route);
  return {chapter,panels,panelRevisions,coverage,english,verseStart,introductionPanel,fallbackIntro,notice};
}
