import { canonicalChapterForBook } from "@/data/scripture-collections";
import { ALL_BOOKS } from "@/scripts/catalog";
import {
  LIBRARY_ROOTS,
  type LibraryCategory,
} from "@/data/library-catalog";

export type FlatCategory = {
  slug: string;
  name: string;
  parentSlug: string | null;
  books: readonly string[];
};

export type CatalogBookRef = {
  slug: string;
  osis: string;
  title: string;
  categorySlug: string;
};

const booksBySlug = new Map(ALL_BOOKS.map((book) => [book.slug, book]));

function flatten(nodes: readonly LibraryCategory[], parentSlug: string | null): FlatCategory[] {
  const rows: FlatCategory[] = [];
  for (const node of nodes) {
    rows.push({
      slug: node.slug,
      name: node.name,
      parentSlug,
      books: node.books,
    });
    rows.push(...flatten(node.children, node.slug));
  }
  return rows;
}

const FLAT = flatten(LIBRARY_ROOTS, null);
const bySlug = new Map(FLAT.map((category) => [category.slug, category]));

export function categoryBySlug(slug: string): FlatCategory | null {
  return bySlug.get(slug) ?? null;
}

export function rootCategories(): FlatCategory[] {
  return FLAT.filter((category) => category.parentSlug == null);
}

export function childCategories(parentSlug: string): FlatCategory[] {
  return FLAT.filter((category) => category.parentSlug === parentSlug);
}

/** Nearest category first, then each parent. */
export function categoryChain(slug: string): string[] {
  const chain: string[] = [];
  let current: string | null = slug;
  const seen = new Set<string>();
  while (current && !seen.has(current)) {
    seen.add(current);
    chain.push(current);
    current = bySlug.get(current)?.parentSlug ?? null;
  }
  return chain;
}

export function categoryHasText(slug: string): boolean {
  return bookRefs().some((book) => categoryChain(book.categorySlug).includes(slug));
}

export function bookRefs(): CatalogBookRef[] {
  const refs: CatalogBookRef[] = [];
  for (const category of FLAT) {
    for (const slug of category.books) {
      const book = booksBySlug.get(slug);
      if (!book) throw new Error(`Library catalog names an unknown book: ${slug}`);
      refs.push({
        slug: book.slug,
        osis: book.osis,
        title: book.title,
        categorySlug: category.slug,
      });
    }
  }
  return refs;
}

const bookPlacement = new Map(bookRefs().map((book) => [book.slug, book]));

export function bookRef(slug: string): CatalogBookRef | null {
  return bookPlacement.get(slug) ?? null;
}

export type PickerGroup = {
  id: string;
  title: string;
  books: { osis: string; slug: string; title: string }[];
};

/** Subcategory groups, in library order, containing only the given book slugs. */
export function libraryPickerGroups(slugs: readonly string[]): PickerGroup[] {
  const wanted = new Set(slugs);
  const groups: PickerGroup[] = [];
  for (const category of FLAT) {
    const books = category.books
      .filter((slug) => wanted.has(slug))
      .map((slug) => bookPlacement.get(slug))
      .filter((book): book is CatalogBookRef => book != null);
    if (books.length === 0) continue;
    const parent = category.parentSlug ? bySlug.get(category.parentSlug) : null;
    groups.push({
      id: parent ? `${parent.slug}/${category.slug}` : category.slug,
      title: category.name,
      books: books.map((book) => ({ osis: book.osis, slug: book.slug, title: book.title })),
    });
  }
  return groups;
}

/** A scroll boundary is the top-level corpus. */
export function readerCollectionForBook(slug: string): string | null {
  const book = bookRef(slug);
  return book ? categoryChain(book.categorySlug).at(-1) ?? null : null;
}

export function sameReaderCollection(first: string, second: string): boolean {
  if (first === second) return true;
  const collection = readerCollectionForBook(first);
  return collection !== null && collection === readerCollectionForBook(second);
}

/**
 * Next or previous library book inside the current top-level collection.
 */
export function neighborBookSlug(
  current: string,
  direction: "prev" | "next",
  librarySlugs: readonly string[],
  canonSlugs: readonly string[],
): string | null {
  const available = librarySlugs.filter(slug => sameReaderCollection(current, slug));
  const index = available.indexOf(current);
  if (index >= 0) {
    const step = direction === "next" ? index + 1 : index - 1;
    return available[step] ?? null;
  }
  const at = canonSlugs.indexOf(current);
  if (at < 0) return null;
  if (direction === "next") {
    return available.find((slug) => canonSlugs.indexOf(slug) > at) ?? null;
  }
  let previous: string | null = null;
  for (const slug of available) {
    if (canonSlugs.indexOf(slug) < at) previous = slug;
  }
  return previous;
}

export function browsePath(segments: readonly string[]): string {
  if (segments.length === 0) return "/browse";
  return `/browse/${segments.join("/")}`;
}

export type BrowseTarget =
  | { kind: "index" }
  | { kind: "category"; category: FlatCategory }
  | { kind: "subcategory"; category: FlatCategory; subcategory: FlatCategory }
  | { kind: "book"; category: FlatCategory; subcategory: FlatCategory | null; book: CatalogBookRef }
  | { kind: "missing" };

export function resolveBrowsePath(path: readonly string[] | undefined): BrowseTarget {
  if (!path || path.length === 0) return { kind: "index" };
  if (path.length > 3) return { kind: "missing" };
  const [rootSlug, subSlug, bookSlug] = path;
  const category = rootCategories().find((item) => item.slug === rootSlug);
  if (!category || !rootSlug) return { kind: "missing" };
  if (path.length === 1) return { kind: "category", category };
  const subcategory = childCategories(category.slug).find((item) => item.slug === subSlug);
  if (path.length === 2) {
    if (subcategory && subSlug) return { kind: "subcategory", category, subcategory };
    const direct = bookRefs().find((item) => item.slug === subSlug && item.categorySlug === category.slug);
    if (direct && subSlug) return { kind: "book", category, subcategory: null, book: direct };
    return { kind: "missing" };
  }
  if (!subcategory || !subSlug) return { kind: "missing" };
  const book = bookRefs().find((item) => item.slug === bookSlug && item.categorySlug === subcategory.slug);
  if (!book || !bookSlug) return { kind: "missing" };
  return { kind: "book", category, subcategory, book };
}

export function readPath(bookSlug: string, chapter = 1): string {
  return `/read/${bookSlug}/${canonicalChapterForBook(bookSlug,chapter)}`;
}
