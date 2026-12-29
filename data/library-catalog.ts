import { DXT_EXACT_REVIEWED_BOOKS } from "./dxt-exact-reviewed-books";
import { scriptureCollection } from "@/data/scripture-collections";
import { NT_BOOKS, TANAKH_DIVISIONS, type BookSpec } from "@/scripts/catalog";

/**
 * Religions a profile may store. R2d owns the column. A missing value uses
 * the same starting library as None: the Tanakh only.
 */
export const RELIGIONS = [
  "Jewish",
  "Catholic",
  "Protestant",
  "Muslim",
  "Latter-day Saint",
  "None",
  "Other",
] as const;

export type Religion = (typeof RELIGIONS)[number];

/**
 * First URL segments owned by static routes. Category pages stay under
 * /browse so these names keep working at the site root. /read/[book]/[chapter]
 * stays the reader.
 */
export const RESERVED_STATIC_ROUTES = [
  "api",
  "app",
  "auth",
  "browse",
  "invite",
  "legal",
  "login",
  "p",
  "projects",
  "read",
  "register",
  "settings",
] as const;

export type LibraryCategory = {
  slug: string;
  name: string;
  /** Religions whose starting library includes this category. Empty means it can be added and is not a default. */
  religions: readonly Religion[];
  books: readonly string[];
  children: readonly LibraryCategory[];
};

function slugs(books: readonly BookSpec[]): string[] {
  return books.map((book) => book.slug);
}

const [torah, neviim, ketuvim] = TANAKH_DIVISIONS;
const gospels = NT_BOOKS.slice(0, 4);
const acts = NT_BOOKS.slice(4, 5);
const epistles = NT_BOOKS.slice(5, 26);
const revelation = NT_BOOKS.slice(26);

const TANAKH_RELIGIONS = [
  "Jewish",
  "Catholic",
  "Protestant",
  "Latter-day Saint",
  "None",
  "Other",
] as const satisfies readonly Religion[];

const CHRISTIAN_CANON = ["Catholic", "Protestant", "Latter-day Saint"] as const satisfies readonly Religion[];

/**
 * Category, then subcategory, then book. Chapters stay on /read/[book]/[chapter].
 * A category with no books is shown as Coming soon and is not hidden.
 */
const BASE_LIBRARY_ROOTS: readonly LibraryCategory[] = [
  {
    slug: "tanakh",
    name: "Tanakh",
    religions: TANAKH_RELIGIONS,
    books: [],
    children: [
      { slug: "torah", name: "Torah", religions: [], books: slugs(torah.books), children: [] },
      { slug: "neviim", name: "Nevi'im", religions: [], books: slugs(neviim.books), children: [] },
      { slug: "ketuvim", name: "Ketuvim", religions: [], books: slugs(ketuvim.books), children: [] },
    ],
  },
  {
    slug: "deuterocanon",
    name: "Deuterocanon",
    religions: ["Catholic"],
    books: [],
    children: [],
  },
  {
    slug: "new-testament",
    name: "New Testament",
    religions: CHRISTIAN_CANON,
    books: [],
    children: [
      { slug: "gospels", name: "Gospels", religions: [], books: slugs(gospels), children: [] },
      { slug: "acts", name: "Acts", religions: [], books: slugs(acts), children: [] },
      { slug: "epistles", name: "Epistles", religions: [], books: slugs(epistles), children: [] },
      { slug: "revelation", name: "Revelation", religions: [], books: slugs(revelation), children: [] },
    ],
  },
  {
    slug: "jewish-apocrypha",
    name: "Jewish Apocrypha",
    religions: ["Jewish"],
    books: [],
    children: [],
  },
  {
    slug: "jerusalem-talmud",
    name: "Jerusalem Talmud",
    religions: ["Jewish"],
    books: [],
    children: [],
  },
  {
    slug: "babylonian-talmud",
    name: "Babylonian Talmud",
    religions: ["Jewish"],
    books: [],
    children: [],
  },
  {
    slug: "pirkei-avot",
    name: "Pirkei Avot",
    religions: ["Jewish"],
    books: [],
    children: [],
  },
  {
    slug: "christian-apocrypha",
    name: "Christian Apocrypha",
    religions: [],
    books: [],
    children: [],
  },
  {
    slug: "didache",
    name: "Didache",
    religions: [],
    books: [],
    children: [],
  },
  {
    slug: "quran",
    name: "Quran",
    religions: ["Muslim"],
    books: (scriptureCollection("quran")?.books ?? []).map((book) => book.slug),
    children: [],
  },
  {
    slug: "book-of-mormon",
    name: "Book of Mormon",
    religions: ["Latter-day Saint"],
    books: (scriptureCollection("book-of-mormon")?.books ?? []).map((book) => book.slug),
    children: [],
  },
  {
    slug: "doctrine-and-covenants",
    name: "Doctrine and Covenants",
    religions: ["Latter-day Saint"],
    books: [],
    children: [],
  },
  {
    slug: "pearl-of-great-price",
    name: "Pearl of Great Price",
    religions: ["Latter-day Saint"],
    books: [],
    children: [],
  },
];

// Only source-reviewed books are placed, preserving the existing category order.
const reviewedGroups = new Map<string,{name:string;religions:Religion[];books:string[]}>();
for(const work of DXT_EXACT_REVIEWED_BOOKS){
  const group=reviewedGroups.get(work.category)??{name:work.categoryTitle,religions:[...work.religions] as Religion[],books:[]};
  group.books.push(...work.books.map(book=>book.slug));
  reviewedGroups.set(work.category,group);
}
export const LIBRARY_ROOTS: readonly LibraryCategory[]=[
  ...BASE_LIBRARY_ROOTS.map(root=>({...root,books:[...root.books,...(reviewedGroups.get(root.slug)?.books??[])]})),
  ...Array.from(reviewedGroups).filter(([slug])=>!BASE_LIBRARY_ROOTS.some(root=>root.slug===slug)).map(([slug,group])=>({...group,slug,children:[]})),
];
