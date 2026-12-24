import { canonicalChapterForBook } from "@/data/scripture-collections";
import { ALL_BOOKS } from "@/scripts/catalog";
import {
  LIBRARY_ROOTS,
  RELIGIONS,
  RESERVED_STATIC_ROUTES,
  type LibraryCategory,
  type Religion,
} from "@/data/library-catalog";

export type { Religion };
export { RELIGIONS, RESERVED_STATIC_ROUTES };

export type LibraryTarget = "category" | "book";

export type LibraryItem = {
  target: LibraryTarget;
  slug: string;
  action: "include" | "exclude";
};

export type FlatCategory = {
  slug: string;
  name: string;
  parentSlug: string | null;
  religions: readonly Religion[];
  books: readonly string[];
};

export type CatalogBookRef = {
  slug: string;
  osis: string;
  title: string;
  categorySlug: string;
};

const OLD_TESTAMENT = new Set<Religion>(["Catholic", "Protestant", "Latter-day Saint"]);

const booksBySlug = new Map(ALL_BOOKS.map((book) => [book.slug, book]));

function flatten(nodes: readonly LibraryCategory[], parentSlug: string | null): FlatCategory[] {
  const rows: FlatCategory[] = [];
  for (const node of nodes) {
    rows.push({
      slug: node.slug,
      name: node.name,
      parentSlug,
      religions: node.religions,
      books: node.books,
    });
    rows.push(...flatten(node.children, node.slug));
  }
  return rows;
}

const FLAT = flatten(LIBRARY_ROOTS, null);
const bySlug = new Map(FLAT.map((category) => [category.slug, category]));

export function isReligion(value: unknown): value is Religion {
  return typeof value === "string" && (RELIGIONS as readonly string[]).includes(value);
}

export function allCategories(): FlatCategory[] {
  return FLAT;
}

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

/**
 * Catholic, Protestant, and Latter-day Saint readers see the Tanakh labeled
 * as the Old Testament. The slug stays `tanakh`.
 */
export function categoryTitle(slug: string, religion: Religion | null): string {
  const category = bySlug.get(slug);
  if (!category) return slug;
  if (slug === "tanakh" && religion != null && OLD_TESTAMENT.has(religion)) {
    return "Tanakh (as the Old Testament)";
  }
  return category.name;
}

/** Missing religion uses the None library: Tanakh only. */
export function defaultCategorySet(religion: Religion | null): Set<string> {
  const key: Religion = religion ?? "None";
  const tagged = new Set<string>();
  for (const category of FLAT) {
    if (category.religions.includes(key)) tagged.add(category.slug);
  }
  let grew = true;
  while (grew) {
    grew = false;
    for (const category of FLAT) {
      if (category.parentSlug && tagged.has(category.parentSlug) && !tagged.has(category.slug)) {
        tagged.add(category.slug);
        grew = true;
      }
    }
  }
  return tagged;
}

function itemFor(items: readonly LibraryItem[], target: LibraryTarget, slug: string): LibraryItem | undefined {
  return items.find((item) => item.target === target && item.slug === slug);
}

export function categoryIncluded(
  slug: string,
  religion: Religion | null,
  items: readonly LibraryItem[],
): boolean {
  for (const ancestor of categoryChain(slug)) {
    const item = itemFor(items, "category", ancestor);
    if (item) return item.action === "include";
  }
  const defaults = defaultCategorySet(religion);
  return categoryChain(slug).some((ancestor) => defaults.has(ancestor));
}

export function bookIncluded(
  slug: string,
  religion: Religion | null,
  items: readonly LibraryItem[],
): boolean {
  const direct = itemFor(items, "book", slug);
  if (direct) return direct.action === "include";
  const placement = bookPlacement.get(slug);
  if (!placement) return false;
  return categoryIncluded(placement.categorySlug, religion, items);
}

export function libraryBookSlugs(religion: Religion | null, items: readonly LibraryItem[]): string[] {
  return bookRefs()
    .filter((book) => bookIncluded(book.slug, religion, items))
    .map((book) => book.slug);
}

/**
 * The pinned basis wins until the reader confirms a reset. A missing profile
 * religion does not erase a basis, and a new religion does not drop books.
 */
export function effectiveReligion(basis: Religion | null, profile: Religion | null): Religion | null {
  return basis ?? profile;
}

/** Religion to offer a reset for, or null when nothing should be asked. */
export function resetOffer(
  basis: Religion | null,
  profile: Religion | null,
  dismissed: Religion | null,
): Religion | null {
  if (!basis || !profile) return null;
  if (profile === basis) return null;
  if (dismissed === profile) return null;
  return profile;
}

export function membershipChange(
  target: LibraryTarget,
  slug: string,
  religion: Religion | null,
  items: readonly LibraryItem[],
): { op: "delete" } | { op: "upsert"; action: "include" | "exclude" } {
  const included =
    target === "book" ? bookIncluded(slug, religion, items) : categoryIncluded(slug, religion, items);
  const existing = itemFor(items, target, slug);
  if (included) {
    if (existing?.action === "include") return { op: "delete" };
    return { op: "upsert", action: "exclude" };
  }
  if (existing?.action === "exclude") return { op: "delete" };
  return { op: "upsert", action: "include" };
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

export type LibraryOutlineGroup = PickerGroup & {
  path: string[];
  comingSoon: boolean;
  categorySlug: string;
};

/** Loaded groups in library order, then included categories that have no text yet. */
export function libraryOutline(
  religion: Religion | null,
  items: readonly LibraryItem[],
): LibraryOutlineGroup[] {
  const slugs = libraryBookSlugs(religion, items);
  const loaded: LibraryOutlineGroup[] = libraryPickerGroups(slugs).map((group) => {
    const categorySlug = group.id.split("/")[0] ?? group.id;
    const sub = group.id.includes("/") ? group.id.split("/")[1] : null;
    return {
      ...group,
      categorySlug,
      comingSoon: false,
      path: sub ? [categorySlug, sub] : [categorySlug],
    };
  });
  const comingSoon: LibraryOutlineGroup[] = [];
  for (const root of rootCategories()) {
    if (categoryHasText(root.slug)) continue;
    if (!categoryIncluded(root.slug, religion, items)) continue;
    comingSoon.push({
      id: root.slug,
      title: root.name,
      books: [],
      categorySlug: root.slug,
      comingSoon: true,
      path: [root.slug],
    });
  }
  return [...loaded, ...comingSoon];
}

/** A scroll boundary is the top-level corpus, not the profile's religion. */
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
 * An explicitly opened book outside the user's library may still step to
 * another available book in the same collection.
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
