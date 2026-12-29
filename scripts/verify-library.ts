import { DXT_EXACT_REVIEWED_BOOKS } from "../data/dxt-exact-reviewed-books";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ALL_BOOKS } from "./catalog";
import { RESERVED_STATIC_ROUTES } from "../data/library-catalog";
import {
  bookRefs,
  browsePath,
  categoryBySlug,
  categoryHasText,
  neighborBookSlug,
  readPath,
  resolveBrowsePath,
  rootCategories,
} from "../lib/library";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

function main() {
  const placed = bookRefs();
  assert(placed.length === 195 + DXT_EXACT_REVIEWED_BOOKS.reduce((n,w)=>n+w.books.length,0), `placed ${placed.length} books, expected Bible, Book of Mormon and 114 Quran surahs`);
  const placedSlugs = new Set(placed.map((book) => book.slug));
  for (const book of ALL_BOOKS.slice(0, 66)) {
    assert(placedSlugs.has(book.slug), `${book.slug} is missing from the library catalog`);
  }
  for (const slug of ["1-nephi", "alma", "moroni"]) {
    assert(placedSlugs.has(slug), `${slug} is missing from the library catalog`);
  }
  assert(ALL_BOOKS.length > 66, "expansion collections should register their books before texts are imported");

  const categorySlugs = new Set<string>();
  for (const category of rootCategories()) {
    assert(!categorySlugs.has(category.slug), `duplicate category ${category.slug}`);
    categorySlugs.add(category.slug);
    assert(
      !(RESERVED_STATIC_ROUTES as readonly string[]).includes(category.slug),
      `${category.slug} collides with a reserved static route`,
    );
    const href = browsePath([category.slug]);
    assert(href.startsWith("/browse/"), `${href} is not under /browse`);
    assert(!href.startsWith("/read"), `${href} took over a reader route`);
  }

  const tanakh = placed.slice(0, 39).map((book) => book.slug);
  assert(tanakh[0] === "genesis" && tanakh.at(-1) === "2-chronicles", "library order should open with the Tanakh");

  for (const slug of [
    "deuterocanon",
    "jewish-apocrypha",
    "jerusalem-talmud",
    "babylonian-talmud",
    "pirkei-avot",
    "christian-apocrypha",
    "didache",
    "doctrine-and-covenants",
    "pearl-of-great-price",
  ]) {
    assert(categoryBySlug(slug) != null, `missing category ${slug}`);
    assert(categoryHasText(slug) === DXT_EXACT_REVIEWED_BOOKS.some(work=>work.category===slug), `${slug} availability should match reviewed catalog`);
  }
  assert(categoryBySlug("book-of-mormon") != null, "missing category book-of-mormon");
  assert(categoryHasText("book-of-mormon"), "Book of Mormon should have loaded text");

  const canon = ALL_BOOKS.map((book) => book.slug);
  assert(neighborBookSlug("genesis", "prev", tanakh, canon) === null, "Genesis has no previous book");
  assert(neighborBookSlug("malachi", "next", tanakh, canon) === "psalms", "Nevi'im should flow into Ketuvim");
  assert(neighborBookSlug("2-chronicles", "next", tanakh, canon) === null, "scroll should not enter the New Testament");
  assert(neighborBookSlug("matthew", "next", tanakh, canon) === null, "Matthew should not pull in Mark");
  assert(neighborBookSlug("matthew", "prev", tanakh, canon) === null, "an outside book cannot step backwards across the corpus boundary");
  assert(neighborBookSlug("matthew", "prev", canon, canon) === null, "Matthew 1 cannot scroll backwards into Chronicles");
  assert(neighborBookSlug("2-chronicles", "next", canon, canon) === null, "Chronicles cannot scroll into the New Testament");
  assert(neighborBookSlug("matthew", "next", canon, canon) === "mark", "the Gospels still scroll within the New Testament");

  assert(resolveBrowsePath(undefined).kind === "index", "the library index is /browse");
  assert(resolveBrowsePath(["tanakh"]).kind === "category", "Tanakh is a category");
  assert(resolveBrowsePath(["tanakh", "torah"]).kind === "subcategory", "Torah is a subcategory");
  const genesis = resolveBrowsePath(["tanakh", "torah", "genesis"]);
  assert(genesis.kind === "book" && genesis.book.slug === "genesis", "Genesis is a book under Torah");
  const acts = resolveBrowsePath(["new-testament", "acts", "acts"]);
  assert(acts.kind === "book" && acts.book.slug === "acts", "Acts is a book under its subcategory");
  const nephi = resolveBrowsePath(["book-of-mormon", "1-nephi"]);
  assert(nephi.kind === "book" && nephi.book.slug === "1-nephi", "1 Nephi is a book directly under Book of Mormon");
  assert(resolveBrowsePath(["tanakh", "genesis"]).kind === "missing", "a book path needs its subcategory");
  assert(resolveBrowsePath(["read", "genesis"]).kind === "missing", "reserved names are not categories");
  assert(readPath("genesis", 1) === "/read/genesis/1", "chapters stay on the reader route");
  assert(browsePath(["tanakh", "torah", "genesis"]) === "/browse/tanakh/torah/genesis", "browse path");

  const migration = readFileSync(
    path.join(process.cwd(), "supabase/migrations/20261214230000_categories_and_library.sql"),
    "utf8",
  );
  assert(migration.includes("enable row level security"), "migration enables RLS");
  assert(migration.includes("force row level security"), "migration forces RLS");
  assert(migration.includes("user_library_items"), "migration adds the library table");
  assert(migration.includes("category_religions"), "migration adds religion tags");
  assert(migration.includes("user_id = (select auth.uid())"), "library policies are scoped to the user");
  for (const book of placed.filter((item) => ALL_BOOKS.slice(0, 66).some((bible) => bible.slug === item.slug))) {
    assert(migration.includes(`'${book.slug}'`), `migration is missing ${book.slug}`);
  }

  console.log(`Verified the library (${placed.length} books, ${rootCategories().length} categories).`);
}

try {
  main();
} catch (error: unknown) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
