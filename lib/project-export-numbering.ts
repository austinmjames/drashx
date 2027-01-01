import type { PrintChapter, PrintVerse } from "./project-export-data";
import type { VerseRange } from "./project-export-options";
import { displayedVerseAddresses, type VerseAddress } from "./verse-numbering";

const addressPattern = /(\d+)(?::(\d+)| heading)/g;

/**
 * Keeps the verses from the first to the last chosen one, which may be in different chapters (#200).
 * Verses are compared as printed, so the range follows the chosen numbering. A psalm heading goes with
 * verse 1. Commentary on a passage goes with the passage's first verse, as elsewhere in the export.
 */
export function trimExportVerses(source: PrintChapter[], range: VerseRange): PrintChapter[] {
  if (range.startVerse === undefined && range.endVerse === undefined) return source;
  const place = (chapter: number, verse: number) => chapter * 1000 + verse;
  const first = place(range.start, range.startVerse ?? 0), last = place(range.end, range.endVerse ?? 999);
  return source.map(chapter => {
    const kept = chapter.verses.filter(verse =>
      [...(verse.reference ?? `${chapter.number}:${verse.label}`).matchAll(addressPattern)].some(([, number, own]) => {
        const at = place(Number(number), Math.max(1, Number(own ?? 1)));
        return at >= first && at <= last;
      }));
    const explained = new Set(kept.filter(verse => verse.notes.length).map(verse => verse.passageGroup));
    return { ...chapter, verses: kept.filter(verse => verse.passageGroup === undefined || explained.has(verse.passageGroup)) };
  });
}

type ChapterRange = { start: number; end: number };

function verseAddresses(source: PrintChapter, verse: PrintVerse) {
  return displayedVerseAddresses("english", source.book.osis ?? "", {
    chapter: source.number, verse: Number(/^\d+/.exec(verse.label)?.[0]),
  });
}

const contains = (range: ChapterRange | undefined, chapter: number) =>
  !range || (chapter >= range.start && chapter <= range.end);

const englishLabel = (value: VerseAddress, bucket: number, suffix: string) => value.verse === 0
  ? "Heading"
  : `${value.chapter === bucket ? "" : value.chapter + ":"}${value.verse}${suffix}`;

/** Rebucket by the display chapters; canonical text, note ownership and order remain intact. */
export function groupEnglishExport(source: PrintChapter[], range?: ChapterRange): { chapters: PrintChapter[]; withheld: number } {
  const books = new Map<number, Map<number, PrintChapter>>();
  const bookIntroductions = new Map<number, NonNullable<PrintChapter["bookIntros"]>>();
  const bookEndings = new Map<number, NonNullable<PrintChapter["endArticles"]>>();
  let withheld = 0;
  for (const chapter of source) {
    let groups = books.get(chapter.book.id);
    if (!groups) books.set(chapter.book.id, groups = new Map());
    const bucket = (number: number) => {
      let group = groups!.get(number);
      if (!group) groups!.set(number, group = {book: chapter.book, number, verses: []});
      return group;
    };
    const used = new Set<number>();
    const annotationBuckets=new Map<number,number>();
    for(const verse of chapter.verses){
      if(verse.passageGroup===undefined||!verse.notes.length||annotationBuckets.has(verse.passageGroup))continue;
      const aliases=verseAddresses(chapter,verse),active=aliases.filter(address=>contains(range,address.chapter));
      if(aliases.length&&!active.length||!aliases.length&&!contains(range,chapter.number))continue;
      annotationBuckets.set(verse.passageGroup,active[0]?.chapter??chapter.number);
    }
    for (const verse of chapter.verses) {
      const aliases = verseAddresses(chapter, verse);
      const active = aliases.filter(address => contains(range, address.chapter));
      if (aliases.length && !active.length) continue;
      if (!aliases.length && !contains(range, chapter.number)) continue;
      if(verse.passageGroup!==undefined&&!annotationBuckets.has(verse.passageGroup))continue;
      const displayChapter = verse.passageGroup!==undefined?annotationBuckets.get(verse.passageGroup)!:active[0]?.chapter ?? chapter.number;
      const suffix = verse.label.replace(/^\d+/, "");
      const label = active.length ? active.map(address => englishLabel(address, displayChapter, suffix)).join(", ") : `Hebrew ${chapter.number}:${verse.label}`;
      const reference = active.length ? active.map(address => address.verse === 0 ? `${address.chapter} heading` : `${address.chapter}:${address.verse}${suffix}`).join(", ") : label;
      bucket(displayChapter).verses.push({...verse, label, reference});
      used.add(displayChapter);
      if (!aliases.length) withheld++;
    }
    const titleAnchor = displayedVerseAddresses("english", chapter.book.osis ?? "", {chapter: chapter.number, verse: 1})[0]?.chapter ?? chapter.number;
    const first = [...used].sort((a,b) => a-b)[0];
    const bookArticles = chapter.bookIntros ?? (chapter.bookIntro ? [chapter.bookIntro] : []);
    const portionArticles = chapter.parshahArticleGroups ?? [];
    if (bookArticles.length) bookIntroductions.set(chapter.book.id,[...(bookIntroductions.get(chapter.book.id) ?? []),...bookArticles]);
    if (portionArticles.length) {
      const target = first ?? (contains(range, titleAnchor) ? titleAnchor : null);
      if (target !== null) {
        const group = bucket(target);
        group.parshahArticleGroups = [...(group.parshahArticleGroups ?? []), ...portionArticles];
      }
    }
    const chapterArticles = chapter.chapterIntros ?? (chapter.chapterIntro ? [chapter.chapterIntro] : []);
    if (chapterArticles.length && contains(range, titleAnchor)) {
      const group = bucket(titleAnchor);
      group.chapterIntros = [...(group.chapterIntros ?? []), ...chapterArticles];
    }
    const last = [...used].sort((a,b) => b-a)[0];
    for (const ending of chapter.endArticles ?? []) {
      if (ending.scope === "book") {
        bookEndings.set(chapter.book.id, [...(bookEndings.get(chapter.book.id) ?? []), ending]);
        // An articles-only book can have no verse or introductory bucket at all.
        if (!groups.size) bucket(range ? Math.min(range.end, Math.max(range.start, titleAnchor)) : titleAnchor);
        continue;
      }
      // A canonical chapter may span multiple English chapters.
      const target = last ?? titleAnchor;
      if (!contains(range, target)) continue;
      const group = bucket(target);
      group.endArticles = [...(group.endArticles ?? []), ...(ending.scope === "chapter" ? [{...ending, title: `Chapter ${target}`}] : [ending])];
    }
  }
  const chapters = [...books.values()].flatMap(groups => {
    const ordered = [...groups.values()].sort((a,b) => a.number-b.number);
    if (ordered[0]) ordered[0].bookIntros = bookIntroductions.get(ordered[0].book.id);
    const closing = ordered.at(-1), endings = closing && bookEndings.get(closing.book.id);
    if (closing && endings) closing.endArticles = [...(closing.endArticles ?? []), ...endings];
    return ordered;
  });
  return {chapters, withheld};
}
