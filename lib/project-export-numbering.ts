import type { PrintChapter, PrintVerse } from "./project-export-data";
import { displayedVerseAddresses, type VerseAddress } from "./verse-numbering";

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
  }
  const chapters = [...books.values()].flatMap(groups => {
    const ordered = [...groups.values()].sort((a,b) => a.number-b.number);
    if (ordered[0]) ordered[0].bookIntros = bookIntroductions.get(ordered[0].book.id);
    return ordered;
  });
  return {chapters, withheld};
}
