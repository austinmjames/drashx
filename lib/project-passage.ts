import { canonicalChapterForBook } from "@/data/scripture-collections";
import type { ProjectBadgeStyle } from "./project-badge";
import type { VerseNumbering } from "./verse-numbering";

export const READER_VISIBLE_REFERENCE = "drashx:visible-reference";
export const PROJECT_RESUME_CHANGED = "drashx:project-resume";
export const PROJECT_READER_SELECTION = "drashx:reader-selection";

export type ReaderProject = { slug: string; title: string; role: string; numbering?: VerseNumbering; badge?: ProjectBadgeStyle; reviewAttention?: number;sectionStartHref?:string;canTranslate?:boolean };

/** Targets the same passage when entering or switching a writing project. */
export function projectPassageHref(project: string, book: string, chapter: number, verse?: number, end?: number) {
  const href = `/projects/${encodeURIComponent(project)}/commentary/${encodeURIComponent(book)}/${canonicalChapterForBook(book,chapter)}`;
  if (verse === undefined || !Number.isSafeInteger(verse) || verse < 1) return href;
  const range = end !== undefined && Number.isSafeInteger(end) && end > verse ? `${verse}-${end}` : verse;
  return `${href}?v=${range}#verse-number-${verse}`;
}

export function publicPassageHref(book: string, chapter: number, verse?: number, end?:number) {
  const range = verse!==undefined && Number.isSafeInteger(end) && end!>verse ? `${verse}-${end}` : verse;
  return `/read/${encodeURIComponent(book)}/${canonicalChapterForBook(book,chapter)}${range ? `?v=${range}` : ""}`;
}

export function projectCreationHref({ book, chapter, verse, error, flash, openCommentary }: { book?: string; chapter?: number; verse?: number; error?: string; flash?: boolean; openCommentary?:boolean } = {}) {
  const params = new URLSearchParams();
  if (book && chapter) {
    params.set("book", book);
    params.set("chapter", String(canonicalChapterForBook(book,chapter)));
    if (verse) { params.set("v", String(verse)); if(openCommentary)params.set("openCommentary","1"); }
  }
  if (error) params.set("error", error);
  if (flash) params.set("saveFailed", "1");
  return `/projects/new${params.size ? `?${params}` : ""}`;
}

/** Browser-local project resume cookie. The project directory and route still authorize access. */
export type ProjectResumePosition = {project:string;book:string;chapter:number;verse?:number;end?:number}
  | {project:string;section:string};
export function parseProjectResumePosition(raw:string):ProjectResumePosition|null {
  const chapter=/^([a-z0-9-]{1,64})~([a-z0-9-]{1,64})~([1-9]\d{0,3})(?:~([1-9]\d{0,3})(?:~([1-9]\d{0,3}))?)?$/.exec(raw);
  if(chapter)return {project:chapter[1],book:chapter[2],chapter:Number(chapter[3]),verse:chapter[4]?Number(chapter[4]):undefined,end:chapter[5]?Number(chapter[5]):undefined};
  const section=/^([a-z0-9-]{1,64})~section~([a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*)$/.exec(raw);
  if(section&&section[2].length<=2000&&section[2].split("/").length<=101&&section[2].split("/").every(segment=>segment.length<=120))return {project:section[1],section:section[2]};
  return null;
}
export function projectResumePositionHref(position:ProjectResumePosition) {
  return "section" in position ? `/projects/${encodeURIComponent(position.project)}/sections/${position.section}` :
    projectPassageHref(position.project,position.book,position.chapter,position.verse,position.end);
}

/** Separate the selected workspace from the last remembered verse. A browser cookie is only a hint. */
export function workspaceProjectCookieName(resumeCookie: string) {
  return resumeCookie.replace(/^dx-project-/, "dx-active-project-");
}

/** Open the selected verse's commentary directly when moving from the public reader to a project. */
export function projectCommentaryHref(project: string, book: string, chapter: number, verse: number) {
  const [path, hash] = projectPassageHref(project, book, chapter, verse).split("#");
  return `${path}${path.includes("?") ? "&" : "?"}openCommentary=1${hash ? "#" + hash : ""}`;
}
