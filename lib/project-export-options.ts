import { RESEARCH_MAP_SIZES, type ResearchMapSize, type ResearchTimelineDetail } from "./research-print-choices";
import type { CitationStyle } from "./source-formatting";
import { parseParagraphStyles } from "./export-paragraph-styles";
import type { ParagraphStylePreset } from "./paragraph-style-presets";
import { parseArticleExclusions } from "./export-article-selection";
import type { ReaderNaming } from "./reader-names";
import { parseExportCredits, contributorIdPattern, EXPORT_LINKED_CREDIT_LIMIT, type ExportCredit } from "./export-credits";
import { DEFAULT_VERSE_NUMBERING, exportLastChapter, parseVerseNumbering, type VerseNumbering } from "./verse-numbering";
import {
  DEFAULT_HARDCOVER_TRIM_INDEX,
  KDP_HARDCOVER_TRIMS,
  type HardcoverMarginPreset,
} from "./print";

export type ExportBook = { id: number; title: string; osis?: string; chapterCount: number; sort: number; work: number; language: string };
export const EXPORT_FIELDS = ["title", "subtitle", "author", "translator", "edition", "publisher", "year", "copyrightHolder", "isbn", "rights"] as const;
export type ExportFields = Record<typeof EXPORT_FIELDS[number], string>;

export const MAX_INDEX_TEXT = 8000;

export const VERSE_LAYOUTS = [
  {value:"study-facing",label:"Study edition · translation left, original right"},
  {value:"stacked",label:"Stacked on each page"},
  {value:"parallel",label:"Side by side on each page"},
  {value:"original-left",label:"Original on left page · English on right"},
  {value:"translation-left",label:"English on left page · Original on right"},
] as const;
export type VerseLayout = typeof VERSE_LAYOUTS[number]["value"];

export type ExportOptions = {
  trim: number;
  margins: HardcoverMarginPreset;
  original: boolean;
  translation: boolean;
  commentary: boolean;
  annotatedOnly: boolean;
  articlePlacement: "inline" | "separate";
  range: "project" | "book" | "chapters";
  book: number;
  bookIds: number[];
  bookNaming?: ReaderNaming;
  numbering?: "project" | VerseNumbering;
  start: number;
  end: number;
  /** In a chapter range, where to begin and stop. Absent means the whole chapter. */
  startVerse?: number;
  endVerse?: number;
  verseColumns: 1 | 2;
  verseLayout?: VerseLayout;
  commentaryColumns: 1 | 2;
  footnoteColumns: 1 | 2;
  sidenotes: boolean;
  // Only the kinds that differ from the standard look.
  paragraphStyles?: ParagraphStylePreset[];
  front: boolean;
  back: boolean;
  // Exclusions keep newly created articles selected, even with a saved preset.
  excludedArticles?: string[];
  researchArtifacts?: string[];
  // Half page, and titles with dates, when absent.
  researchMapSize?: ResearchMapSize;
  researchTimelineDetail?: ResearchTimelineDetail;
  contentsPage?: boolean;
  referenceIndex?: boolean;
  // One index term per line; alternate spellings follow after semicolons.
  subjectTerms?: string;
  authorTerms?: string;
  // Prints the project's saved sources after the last page of text.
  bibliography?: CitationStyle;
  /** Only the saved sources this export cites. Absent means every saved source. */
  citedSourcesOnly?: boolean;
  fields: ExportFields;
  // Absent means older settings. An explicit empty list clears inherited credits.
  credits?: ExportCredit[];
  creditExclusions?: string[];
  /** Optional extra website credit for formatted PDF, independent of future plan branding. */
  drashxColophon?: boolean;
};

export type VerseRange = Pick<ExportOptions, "start" | "end" | "startVerse" | "endVerse">;
const MAX_VERSE = 999;
const validExportVerse = (value: unknown) => value === undefined || Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_VERSE;
export function verseRangeInOrder({ start, end, startVerse, endVerse }: VerseRange): boolean {
  return start < end || startVerse === undefined || endVerse === undefined || startVerse <= endVerse;
}

export function inlineAnnotatedScripture(options: Pick<ExportOptions,"original"|"translation"> & Partial<Pick<ExportOptions,"commentary"|"annotatedOnly">>): boolean {
  return Boolean(options.commentary && options.annotatedOnly && (options.original || options.translation));
}

export function effectiveVerseLayout(options: Pick<ExportOptions,"original"|"translation"|"verseColumns"|"verseLayout"> & Partial<Pick<ExportOptions,"commentary"|"annotatedOnly">>): VerseLayout {
  if (inlineAnnotatedScripture(options)) return "stacked";
  if (!options.original || !options.translation) return "stacked";
  return options.verseLayout ?? (options.verseColumns === 2 ? "parallel" : "stacked");
}

export function defaultsForExport(title: string, bookIds: number[] = []): ExportOptions {
  return {
    trim: DEFAULT_HARDCOVER_TRIM_INDEX, margins: "minimal",
    original: true, translation: true, commentary: true, annotatedOnly: false, articlePlacement: "inline",
    numbering: "project", range: "project", book: 0, bookIds, start: 1, end: 1,
    verseColumns: 1, verseLayout:"study-facing", commentaryColumns: 2, footnoteColumns: 1, sidenotes: true,
    front: true, back: true,
    fields: { title, subtitle: "", author: "", translator: "", edition: "", publisher: "", year: "", copyrightHolder: "", isbn: "", rights: "" },
  };
}

export function parseExportOptions(value: unknown, books: ExportBook[], restoring = false, projectNumbering = DEFAULT_VERSE_NUMBERING): ExportOptions | string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "Choose export settings.";
  const input = value as Record<string, unknown>;
  const bool = ["original", "translation", "commentary", "annotatedOnly", "sidenotes", "front", "back"] as const;
  if (bool.some(key => typeof input[key] !== "boolean")) return "Choose valid content options.";
  if (!input.original && !input.translation && !input.commentary) return "Turn on at least one content option.";
  if (!Number.isInteger(input.trim) || !KDP_HARDCOVER_TRIMS[input.trim as number]) return "Choose a hardcover trim.";
  if (input.margins !== "standard" && input.margins !== "minimal") return "Choose a margin preset.";
  if (input.range !== "project" && input.range !== "book" && input.range !== "chapters") return "Choose a range.";
  // Exports and saved defaults from before this option stay inline.
  const articlePlacement = input.articlePlacement === undefined ? "inline" : input.articlePlacement;
  if (articlePlacement !== "inline" && articlePlacement !== "separate") return "Choose how to place articles.";
  const available = new Set(books.map(book => book.id));
  const bookIds = Array.isArray(input.bookIds) ? [...new Set(input.bookIds.filter((id): id is number => typeof id === "number" && available.has(id)))] : [];
  if (!restoring && input.range === "project" && (!bookIds.length || bookIds.length !== (Array.isArray(input.bookIds) ? input.bookIds.length : 0))) return "Choose the books you want to export.";
  if (!restoring && input.range !== "project" && (typeof input.book !== "number" || !available.has(input.book))) return "Choose a book to export.";
  const bookNaming = input.bookNaming;
  if (bookNaming !== undefined && bookNaming !== "neutral" && bookNaming !== "jewish" && bookNaming !== "christian") return "Choose valid book names.";
  const numbering = input.numbering == null || input.numbering === "project" ? "project" : parseVerseNumbering(input.numbering);
  if (!numbering) return "Choose a verse numbering.";
  if (input.range === "chapters") {
    const book = books.find(book => book.id === input.book);
    const limit = book ? exportLastChapter(numbering === "project" ? projectNumbering : numbering, book.osis ?? "", book.chapterCount) : 0;
    if (!Number.isInteger(input.start) || !Number.isInteger(input.end) || (input.start as number) < 1 ||
        (input.end as number) > limit || (input.start as number) > (input.end as number)) return "Enter a valid first and last chapter.";
    if (![input.startVerse, input.endVerse].every(validExportVerse) || !verseRangeInOrder(input as VerseRange)) return "Enter a valid first and last verse.";
  }
  if (["verseColumns", "commentaryColumns", "footnoteColumns"].some(key => input[key] !== 1 && input[key] !== 2)) return "Choose one or two columns.";
  const explicitLayout = VERSE_LAYOUTS.find(layout=>layout.value === input.verseLayout)?.value;
  if (input.verseLayout !== undefined && !explicitLayout) return "Choose a language layout.";
  const bothLanguages = input.original === true && input.translation === true;
  if (!input.fields || typeof input.fields !== "object" || Array.isArray(input.fields)) return "Enter valid title-page fields.";
  const meta = input.fields as Record<string, unknown>;
  const excludedArticles = input.excludedArticles === undefined ? undefined : parseArticleExclusions(input.excludedArticles);
  if (excludedArticles === null) return "Choose a valid set of articles.";
  const research=input.researchArtifacts;
  if(research!==undefined&&(!Array.isArray(research)||research.length>40||research.some(x=>typeof x!=="string"||!(/^(map|timeline):[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u).test(x))))return "Choose a valid set of research maps and timelines.";
  const researchArtifacts=Array.isArray(research)?[...new Set(research as string[])]:undefined;
  if (input.researchMapSize !== undefined && !RESEARCH_MAP_SIZES.some(size => size === input.researchMapSize)) return "Choose a map size.";
  if (input.researchTimelineDetail !== undefined && input.researchTimelineDetail !== "titles" && input.researchTimelineDetail !== "full") return "Choose how much of a timeline to print.";
  if (input.drashxColophon!==undefined&&typeof input.drashxColophon!=="boolean") return "Choose a valid PDF colophon option.";
  if (["contentsPage","referenceIndex"].some(key => input[key] !== undefined && typeof input[key] !== "boolean")) return "Choose valid contents and index options.";
  if (["subjectTerms","authorTerms"].some(key => input[key] !== undefined && (typeof input[key] !== "string" || (input[key] as string).length > MAX_INDEX_TEXT))) return "Shorten the index terms.";
  if (input.bibliography !== undefined && input.bibliography !== "author-date" && input.bibliography !== "numeric" && input.bibliography !== "sbl") return "Choose a bibliography style.";
  if (input.citedSourcesOnly !== undefined && typeof input.citedSourcesOnly !== "boolean") return "Choose which sources to list.";
  const paragraphStyles = input.paragraphStyles === undefined ? undefined : parseParagraphStyles(input.paragraphStyles);
  if (paragraphStyles === null) return "Choose valid paragraph styles.";
  const credits = input.credits === undefined ? undefined : parseExportCredits(input.credits);
  if (credits === null) return "Enter a name and role for each credit, or remove the unfinished row.";
  const exclusions=input.creditExclusions;
  if(exclusions!==undefined&&(!Array.isArray(exclusions)||exclusions.length>EXPORT_LINKED_CREDIT_LIMIT||exclusions.some(id=>typeof id!=="string"||!contributorIdPattern.test(id))))return "Choose valid contributor exclusions.";
  const creditExclusions=Array.isArray(exclusions)?[...new Set(exclusions.map(id=>String(id).toLowerCase()))]:undefined;
  if(credits?.some(c=>c.contributorId&&creditExclusions?.includes(c.contributorId)))return "A credited contributor cannot also be excluded.";
  if (EXPORT_FIELDS.some(key => typeof meta[key] !== "string" || meta[key].length > (key === "rights" ? 2000 : 250))) return "Shorten the title or copyright fields.";
  return {
    trim: input.trim as number, margins: input.margins, numbering,
    original: input.original as boolean, translation: input.translation as boolean, commentary: input.commentary as boolean,
    annotatedOnly: input.commentary === true && input.annotatedOnly === true, articlePlacement, range: input.range,
    book: typeof input.book === "number" && available.has(input.book) ? input.book : 0,
    bookIds,
    ...(bookNaming !== undefined ? {bookNaming} : {}),
    start: typeof input.start === "number" ? input.start : 1,
    end: typeof input.end === "number" ? input.end : 1,
    ...(input.range === "chapters" && input.startVerse !== undefined ? {startVerse:input.startVerse as number} : {}),
    ...(input.range === "chapters" && input.endVerse !== undefined ? {endVerse:input.endVerse as number} : {}),
    verseColumns: bothLanguages && (explicitLayout ? explicitLayout === "parallel" : input.verseColumns === 2) ? 2 : 1,
    ...(bothLanguages && explicitLayout ? {verseLayout:explicitLayout} : {}),
    commentaryColumns: input.commentaryColumns as 1 | 2, footnoteColumns: input.footnoteColumns as 1 | 2,
    sidenotes: input.commentary === true && input.sidenotes === true, front: input.front as boolean, back: input.back as boolean,
    ...(excludedArticles?.length ? {excludedArticles} : {}),
    ...(researchArtifacts?.length?{researchArtifacts}:{}),
    ...(input.researchMapSize==="page"||input.researchMapSize==="sideways"?{researchMapSize:input.researchMapSize}:{}),
    ...(input.researchTimelineDetail==="full"?{researchTimelineDetail:"full" as const}:{}),
    ...(input.drashxColophon === true ? {drashxColophon:true} : {}),
    ...(input.contentsPage === true ? {contentsPage:true} : {}),
    ...(input.referenceIndex === true ? {referenceIndex:true} : {}),
    ...(typeof input.subjectTerms === "string" && input.subjectTerms.trim() ? {subjectTerms:input.subjectTerms.trim()} : {}),
    ...(typeof input.authorTerms === "string" && input.authorTerms.trim() ? {authorTerms:input.authorTerms.trim()} : {}),
    ...(input.bibliography !== undefined ? {bibliography:input.bibliography} : {}),
    ...(input.bibliography !== undefined && input.citedSourcesOnly === true ? {citedSourcesOnly:true} : {}),
    ...(paragraphStyles?.length ? {paragraphStyles} : {}),
    ...(credits && { credits }),
    ...(creditExclusions && {creditExclusions}),
    fields: Object.fromEntries(EXPORT_FIELDS.map(key => [key, (meta[key] as string).trim()])) as ExportFields,
  };
}


export function hasPrintableChapter(chapter: {
  bookIntro?: unknown;
  bookIntros?: readonly unknown[];
  chapterIntro?: unknown;
  chapterIntros?: readonly unknown[];
  parshahArticleGroups?: readonly unknown[];
  endArticles?: readonly unknown[];
  verses: readonly {original: string; translation: string; notes: readonly unknown[]}[];
}, options: Pick<ExportOptions, "commentary" | "original" | "translation">): boolean {
  return Boolean(chapter.bookIntro || chapter.bookIntros?.length || chapter.chapterIntro || chapter.chapterIntros?.length || chapter.parshahArticleGroups?.length || chapter.endArticles?.length) ||
    chapter.verses.some(verse => Boolean(
      (options.original && verse.original) || (options.translation && verse.translation) || (options.commentary && verse.notes.length),
    ));
}
