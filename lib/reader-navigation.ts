import { expansionBrowseReligions, expansionReligionForCollection } from "./browse-expansion-religions";
import { hebrewBibleName, readerBookName, type ReaderNaming } from "@/lib/reader-names";
import { bookRef, categoryBySlug, childCategories, rootCategories } from "@/lib/library";
import { traditionForNaming, traditionPathForBook, traditions, traditionView } from "./tradition-browse";
import { displayChapterEntry, exportLastChapter, resolvesEnglishNumbering, type VerseNumbering } from "./verse-numbering";
import { projectPassageHref, publicPassageHref } from "@/lib/project-passage";

export type ChapterIndex = Record<string, readonly number[]>;
export type BrowserLevel = { kind: "library" } | { kind: "category" | "book"; slug: string; path?: string[] };

export function readerLocation(pathname: string) {
  const match = /^(?:\/read|\/projects\/([^/]+)\/commentary)\/([a-z0-9-]+)\/(\d+)\/?$/.exec(pathname);
  if (!match) return null;
  const book = bookRef(match[2]);
  if (!book) return null;
  const chapter = Number(match[3]);
  if (!Number.isSafeInteger(chapter) || chapter < 1) return null;
  try {
    return { project: match[1] ? decodeURIComponent(match[1]) : undefined, book, chapter };
  } catch {
    return null;
  }
}

export function chapterDestination(project: string | undefined, book: string, chapter: number, verse?: number, end?:number) {
  return project ? projectPassageHref(project, book, chapter, verse,end) : publicPassageHref(book, chapter, verse,end);
}

export function numberedChapterDestination(project: string | undefined, book: string, chapter: number, numbering: VerseNumbering) {
  const canonical = bookRef(book);
  if (project && numbering === "english" && canonical && resolvesEnglishNumbering(canonical.osis)) {
    const entry = displayChapterEntry(canonical.osis, chapter);
    return entry ? projectPassageHref(project, book, entry.chapter, entry.verse) : null;
  }
  return chapterDestination(project, book, chapter);
}

export function numberedChapterIndex(chapters: ChapterIndex, numbering: VerseNumbering): ChapterIndex {
  if (numbering !== "english") return chapters;
  return Object.fromEntries(Object.entries(chapters).map(([slug, source]) => {
    const osis = bookRef(slug)?.osis;
    if (!osis || !resolvesEnglishNumbering(osis)) return [slug,source];
    const max = exportLastChapter(numbering,osis,source.at(-1) ?? 0);
    return [slug,Array.from({length:max},(_,i)=>i+1).filter(chapter => {
      const entry = displayChapterEntry(osis,chapter);
      return entry && source.includes(entry.chapter);
    })];
  }));
}

export function browserStart(book?: string, naming: ReaderNaming = "neutral"): BrowserLevel {
  const tradition = traditionForNaming(naming);
  if (!book || !bookRef(book)) return tradition ? {kind: "category", slug: tradition, path: [tradition]} : {kind: "library"};
  const christianPath = traditionPathForBook("christianity",book);
  const path = (tradition ? traditionPathForBook(tradition, book) : undefined)
    ?? (christianPath?.[1] === "new-testament" ? christianPath : undefined);
  return {kind: "book", slug: book, ...(path ? {path} : {})};
}

/** Book picker opens at the current book's parent rather than its chapters. */
export function bookPickerStart(book: string, chapters: ChapterIndex, naming: ReaderNaming = "neutral"): BrowserLevel {
  return browserView(browserStart(book,naming),chapters,naming).parent ?? {kind:"library"};
}

const categoryLabel = (title: string) => title === "Nevi'im" ? "Prophets" : title === "Ketuvim" ? "Writings" : title;

export function browserView(level: BrowserLevel, chapters: ChapterIndex, naming: ReaderNaming = "neutral") {
  const hasChapters = (slug: string): boolean => {
    const node = categoryBySlug(slug);
    return !!node && (node.books.some(book => chapters[book]?.length)
      || childCategories(slug).some(child => hasChapters(child.slug)));
  };
  if (level.kind === "library") {
    const expansion = expansionBrowseReligions
      .filter(religion => religion.collections.some(hasChapters))
      .map(religion => ({
        level: {kind:"category" as const, slug:religion.id},
        label: religion.label,
      }));
    return {
      title: "All religions", parent: null, chapters: [], scope: null,
      options: [
        ...traditions.filter(tradition => hasTraditionChapters([tradition.id], chapters)).map(tradition => ({
          level: {kind: "category" as const, slug: tradition.id, path: [tradition.id]}, label: tradition.title,
        })),
        ...expansion,
      ],
    };
  }
  if (level.path) {
    const view = traditionView(level.path);
    if (view) {
      const above = view.trail.at(-2)?.path;
      const parent: BrowserLevel = above ? {kind: "category", slug: above.at(-1)!, path: above} : {kind: "library"};
      return {
        title: view.title, parent, scope: view.tradition.id, chapters: view.book ? chapters[view.book.slug] ?? [] : [],
        options: view.options.filter(option => hasTraditionChapters(option.path, chapters)).map(option => ({
          level: {kind: option.book ? "book" as const : "category" as const, slug: option.path.at(-1)!, path: option.path},
          label: option.label,
        })),
      };
    }
  }
  const religion = level.kind === "category" ? expansionBrowseReligions.find(item => item.id === level.slug) : undefined;
  if (religion) return {
    title: religion.label, parent: {kind:"library"} satisfies BrowserLevel, scope:null, chapters:[],
    options: religion.collections.filter(hasChapters).flatMap(slug => {
      const category=categoryBySlug(slug);
      return category?[{level:{kind:"category" as const,slug},label:category.name}]:[];
    }),
  };
  const displayCategory = (slug: string, name: string) => slug === "tanakh" ? hebrewBibleName(naming)
    : naming === "jewish" ? name : categoryLabel(name);
  if (level.kind === "book") {
    const book = bookRef(level.slug);
    if (book) return {
      scope: null,
      title: readerBookName(naming, book.slug, book.title),
      parent: { kind: "category", slug: book.categorySlug } satisfies BrowserLevel,
      options: [],
      chapters: chapters[level.slug] ?? [],
    };
  }
  const category = level.kind === "category" ? categoryBySlug(level.slug) : null;
  const children = category ? childCategories(category.slug) : rootCategories();
  const options: Array<{ level: Exclude<BrowserLevel, { kind: "library" }>; label: string }> = children.filter(child => hasChapters(child.slug)).map(child => ({
    level: { kind: "category" as const, slug: child.slug },
    label: displayCategory(child.slug, child.name),
  }));
  for (const slug of category?.books ?? []) {
    const book = bookRef(slug);
    if (book && chapters[slug]?.length) options.push({ level: { kind: "book", slug }, label: readerBookName(naming, book.slug, book.title) });
  }
  const parent: BrowserLevel | null = category
    ? category.parentSlug ? { kind: "category", slug: category.parentSlug }
      : expansionReligionForCollection(category.slug) ? {kind:"category",slug:expansionReligionForCollection(category.slug)!.id}
      : category.slug === "tanakh" ? {kind:"category",slug:"judaism",path:["judaism"]}
      : category.slug === "new-testament" ? {kind:"category",slug:"christianity",path:["christianity"]}
      : { kind: "library" }
    : null;
  return { scope: null, title: category ? displayCategory(category.slug, category.name) : "All texts", parent, options, chapters: [] };
}

function hasTraditionChapters(path: string[], chapters: ChapterIndex): boolean {
  const view = traditionView(path);
  return !!view && (view.book ? Boolean(chapters[view.book.slug]?.length)
    : view.options.some(option => hasTraditionChapters(option.path, chapters)));
}
