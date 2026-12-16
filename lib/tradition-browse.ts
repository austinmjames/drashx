import { NT_BOOKS, TANAKH_BOOKS, TANAKH_DIVISIONS, type BookSpec } from "@/scripts/catalog";
import { readerBookName, type ReaderNaming } from "./reader-names";

export type TraditionId = "judaism" | "christianity";
type TraditionSection = { id: string; title: string; sections?: TraditionSection[]; books?: readonly BookSpec[]; book?: BookSpec };
export type Tradition = { id: TraditionId; title: string; naming: ReaderNaming; sections: TraditionSection[] };

// An order for the 39 books available here, not a claim about every Christian canon.
const oldTestamentOrder = "Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal".split(" ");
const hebrewByOsis = new Map(TANAKH_BOOKS.map(book => [book.osis, book]));
const oldTestament = oldTestamentOrder.map(osis => {
  const book = hebrewByOsis.get(osis);
  if (!book) throw new Error(`Unknown Old Testament book: ${osis}`);
  return book;
});

export const traditions: readonly Tradition[] = [
  { id: "judaism", title: "Judaism", naming: "jewish", sections: [{
    id: "tanakh", title: "Tanakh", sections: TANAKH_DIVISIONS.map(group => ({
      id: group.id, title: group.title, books: group.books,
    })),
  }] },
  { id: "christianity", title: "Christianity", naming: "christian", sections: [
    { id: "old-testament", title: "Old Testament", books: oldTestament },
    { id: "new-testament", title: "New Testament", sections: [
      { id: "gospels", title: "Gospels", books: NT_BOOKS.slice(0, 4) },
      { id: "acts", title: "Acts", book: NT_BOOKS[4] },
      { id: "epistles", title: "Epistles", books: NT_BOOKS.slice(5, 26) },
      { id: "revelation", title: "Revelation", book: NT_BOOKS.at(-1)! },
    ] },
  ] },
];

export function traditionForNaming(naming: ReaderNaming): TraditionId | null {
  return traditions.find(tradition => tradition.naming === naming)?.id ?? null;
}

export function traditionPathForBook(id: TraditionId, slug: string): string[] | undefined {
  function locate(sections: TraditionSection[], path: string[]): string[] | undefined {
    for (const section of sections) {
      const here = [...path, section.id];
      if (section.book?.slug === slug) return here;
      if (section.books?.some(book => book.slug === slug)) return [...here, slug];
      const nested = section.sections && locate(section.sections, here);
      if (nested) return nested;
    }
  }
  return locate(traditions.find(t => t.id === id)?.sections ?? [], [id]);
}

type Step = { label: string; path: string[] };
export type TraditionView = {
  tradition: Tradition;
  title: string;
  trail: Step[];
  options: (Step & { book?: BookSpec })[];
  book?: BookSpec;
};

export function traditionView(path: readonly string[]): TraditionView | null {
  const tradition = traditions.find(candidate => candidate.id === path[0]);
  if (!tradition) return null;
  const trail = [{label: tradition.title, path: [tradition.id] as string[]}];
  let sections = tradition.sections;
  let books: readonly BookSpec[] = [];
  for (let index = 1; index < path.length; index++) {
    const segment = path[index];
    const section = sections.find(item => item.id === segment);
    const prefix = path.slice(0, index + 1);
    if (section) {
      trail.push({label: section.title, path: prefix});
      if (section.book) return index === path.length - 1 ? {tradition, title: section.title, trail, options: [], book: section.book} : null;
      sections = section.sections ?? [];
      books = section.books ?? [];
    } else {
      // Some works and books are homonyms. The tree resolves each by depth.
      const book = books.find(item => item.slug === segment);
      if (!book || index !== path.length - 1) return null;
      const title = readerBookName(tradition.naming, book.slug, book.title);
      return {tradition, title, trail: [...trail, {label: title, path: prefix}], options: [], book};
    }
  }
  return {
    tradition, trail, title: trail.at(-1)!.label,
    options: [
      ...sections.map(section => ({ label: section.title, path: [...path, section.id], book: section.book })),
      ...books.map(book => ({ label: readerBookName(tradition.naming, book.slug, book.title), path: [...path, book.slug], book })),
    ],
  };
}
