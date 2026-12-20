import type { BookChoiceNode } from "../app/projects/new/project-book-taxonomy";
import { hebrewBibleName, readerBookName, type ReaderNaming } from "./reader-names";

export const EXPORT_BOOK_FILTERS = [
  { value: "worked", label: "Commentary or translation edits" },
  { value: "commentary", label: "Commentary" },
  { value: "translated", label: "Translation edits" },
  { value: "all", label: "All books" },
] as const;
export type ExportBookFilter = typeof EXPORT_BOOK_FILTERS[number]["value"];
export type ExportBookCoverage = Record<number, { commentary: boolean; translated: boolean }>;

export function parseExportBookCoverage(value: unknown): ExportBookCoverage | null {
  if (!value || typeof value !== "object" || !("books" in value) || !Array.isArray(value.books)) return null;
  const result: ExportBookCoverage = {};
  for (const row of value.books) {
    if (!row || !Number.isSafeInteger(row.id) || row.id <= 0 ||
      !Number.isSafeInteger(row.covered) || row.covered < 0 ||
      !Number.isSafeInteger(row.translated) || row.translated < 0) return null;
    result[row.id] = { commentary: row.covered > 0, translated: row.translated > 0 };
  }
  return result;
}

export function exportBookMatches(id: number, filter: ExportBookFilter, coverage: ExportBookCoverage | null) {
  if (filter === "all" || !coverage) return true;
  const selected = coverage[id];
  if (filter === "commentary") return Boolean(selected?.commentary);
  if (filter === "translated") return Boolean(selected?.translated);
  return Boolean(selected?.commentary || selected?.translated);
}

type CatalogName = { id:number; slug:string; title:string };
export function displayExportBook(book: CatalogName, naming: ReaderNaming) {
  return readerBookName(naming, book.slug, book.title);
}

export function namedExportTaxonomy(
  roots: BookChoiceNode[], books: CatalogName[], naming: ReaderNaming,
  match: (id: number) => boolean,
): BookChoiceNode[] {
  const names = new Map(books.map(book => [book.id, displayExportBook(book,naming)]));
  const visit = (node: BookChoiceNode): BookChoiceNode | null => {
    if (!node.children.length) {
      const ids = node.ids.filter(match);
      if (!ids.length) return null;
      return {...node, ids, title:names.get(ids[0]) ?? node.title, hebrew:naming==="jewish"?node.hebrew:undefined};
    }
    const children = node.children.flatMap(child=>{
      const matched = visit(child);
      return matched ? [matched] : [];
    });
    if (!children.length) return null;
    return {...node, children, ids:children.flatMap(child=>child.ids),
      title:node.key==="tanakh"?hebrewBibleName(naming):node.key==="torah"&&naming!=="jewish"?"Pentateuch":node.title,
      hebrew:naming==="jewish"?node.hebrew:undefined};
  };
  return roots.flatMap(node=>{const result=visit(node);return result?[result]:[];});
}
