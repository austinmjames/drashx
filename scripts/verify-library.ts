import { readFileSync } from "node:fs";
import path from "node:path";
import { ALL_BOOKS } from "./catalog";
import { RESERVED_STATIC_ROUTES } from "../data/library-catalog";
import {
  bookIncluded,
  bookRefs,
  browsePath,
  categoryBySlug,
  categoryHasText,
  categoryIncluded,
  categoryTitle,
  defaultCategorySet,
  effectiveReligion,
  libraryBookSlugs,
  membershipChange,
  neighborBookSlug,
  readPath,
  resetOffer,
  resolveBrowsePath,
  rootCategories,
  type LibraryItem,
  type Religion,
} from "../lib/library";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

function slugs(religion: Religion | null, items: LibraryItem[] = []): string[] {
  return libraryBookSlugs(religion, items);
}

function main() {
  const placed = bookRefs();
  assert(placed.length === 81, `placed ${placed.length} books, expected 66 Bible books and 15 Book of Mormon books`);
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

  const tanakh = slugs(null);
  assert(tanakh.length === 39, `missing religion should be the 39 Tanakh books, got ${tanakh.length}`);
  assert(tanakh[0] === "genesis", "library order should open with Genesis");
  assert(tanakh.at(-1) === "2-chronicles", "Tanakh library should end with II Chronicles");
  assert(!tanakh.includes("matthew"), "Tanakh library should not include Matthew");
  assert(slugs("None").join() === tanakh.join(), "None should match a missing religion");
  assert(slugs("Other").join() === tanakh.join(), "Other should be the Tanakh only");

  const jewish = slugs("Jewish");
  assert(jewish.includes("genesis") && !jewish.includes("matthew"), "Jewish default is the Tanakh");
  for (const slug of ["jewish-apocrypha", "jerusalem-talmud", "babylonian-talmud", "pirkei-avot", "tanakh"]) {
    assert(defaultCategorySet("Jewish").has(slug), `Jewish tag missing ${slug}`);
    assert(!categoryHasText(slug) || slug === "tanakh", `${slug} should wait until its text is loaded`);
  }

  for (const religion of ["Catholic", "Protestant", "Latter-day Saint"] as const) {
    const books = slugs(religion);
    assert(books.includes("genesis") && books.includes("matthew"), `${religion} should include both canons`);
    assert(books.filter((slug) => slug === "matthew").length === 1, `${religion} duplicated Matthew`);
  }
  assert(defaultCategorySet("Catholic").has("deuterocanon"), "Catholic default should tag the Deuterocanon");
  assert(!defaultCategorySet("Protestant").has("deuterocanon"), "Protestant default should not tag the Deuterocanon");
  assert(defaultCategorySet("Latter-day Saint").has("book-of-mormon"), "Latter-day Saint default should tag the Book of Mormon");
  assert(defaultCategorySet("Latter-day Saint").has("doctrine-and-covenants"), "Latter-day Saint default should tag Doctrine and Covenants");
  assert(defaultCategorySet("Latter-day Saint").has("pearl-of-great-price"), "Latter-day Saint default should tag the Pearl of Great Price");

  const muslim = slugs("Muslim");
  assert(muslim.length === 0, "the Quran is not loaded, so a Muslim library has no books yet");
  assert(defaultCategorySet("Muslim").has("quran"), "Muslim default should tag the Quran");
  assert(!defaultCategorySet("Muslim").has("tanakh"), "Muslim default should leave out the Tanakh");

  for (const slug of [
    "deuterocanon",
    "jewish-apocrypha",
    "jerusalem-talmud",
    "babylonian-talmud",
    "pirkei-avot",
    "christian-apocrypha",
    "didache",
    "quran",
    "doctrine-and-covenants",
    "pearl-of-great-price",
  ]) {
    assert(categoryBySlug(slug) != null, `missing category ${slug}`);
    assert(!categoryHasText(slug), `${slug} should show as coming soon`);
  }
  assert(categoryBySlug("book-of-mormon") != null, "missing category book-of-mormon");
  assert(categoryHasText("book-of-mormon"), "Book of Mormon should have loaded text");
  assert(slugs("Latter-day Saint").includes("1-nephi"), "Latter-day Saint default library should include 1 Nephi");
  assert(!defaultCategorySet("Catholic").has("christian-apocrypha"), "Christian Apocrypha is addable, not a Catholic default");
  assert(!defaultCategorySet("Protestant").has("didache"), "Didache is addable, not a Protestant default");

  assert(categoryTitle("tanakh", "Catholic") === "Tanakh (as the Old Testament)", "Catholic label");
  assert(categoryTitle("tanakh", "Jewish") === "Tanakh", "Jewish label");
  assert(categoryTitle("tanakh", null) === "Tanakh", "visitor label");

  const hideGenesis: LibraryItem[] = [{ target: "book", slug: "genesis", action: "exclude" }];
  assert(!bookIncluded("genesis", null, hideGenesis), "hiding Genesis removes that book");
  assert(bookIncluded("exodus", null, hideGenesis), "hiding Genesis leaves Exodus");
  const undo = membershipChange("book", "genesis", null, hideGenesis);
  assert(undo.op === "delete", "showing Genesis again deletes the exclude row");

  const addMatthew = membershipChange("book", "matthew", null, []);
  assert(addMatthew.op === "upsert" && addMatthew.action === "include", "adding Matthew writes an include");
  const withMatthew: LibraryItem[] = [{ target: "book", slug: "matthew", action: "include" }];
  assert(bookIncluded("matthew", null, withMatthew) && bookIncluded("genesis", null, withMatthew), "one book can be added");
  const removeMatthew = membershipChange("book", "matthew", null, withMatthew);
  assert(removeMatthew.op === "delete", "removing an added book deletes the include");

  const addNt = membershipChange("category", "new-testament", null, []);
  assert(addNt.op === "upsert" && addNt.action === "include", "adding the New Testament writes an include");
  const withNt: LibraryItem[] = [{ target: "category", slug: "new-testament", action: "include" }];
  assert(bookIncluded("matthew", null, withNt) && bookIncluded("revelation", null, withNt), "a category include covers its books");
  const hideMatthew: LibraryItem[] = [...withNt, { target: "book", slug: "matthew", action: "exclude" }];
  assert(!bookIncluded("matthew", null, hideMatthew), "a book can be hidden inside an added category");
  assert(bookIncluded("mark", null, hideMatthew), "hiding Matthew leaves Mark");
  const restoreMatthew = membershipChange("book", "matthew", null, hideMatthew);
  assert(restoreMatthew.op === "delete", "undoing a hidden book deletes the exclude");

  const hideTorah: LibraryItem[] = [{ target: "category", slug: "torah", action: "exclude" }];
  assert(!bookIncluded("genesis", null, hideTorah), "hiding Torah removes Genesis");
  assert(bookIncluded("psalms", null, hideTorah), "hiding Torah leaves the Writings");
  assert(!categoryIncluded("torah", null, hideTorah), "Torah itself is excluded");
  assert(categoryIncluded("tanakh", null, hideTorah), "the Tanakh stays in the library");

  const basis: Religion = "None";
  const profile: Religion = "Muslim";
  assert(effectiveReligion(basis, profile) === "None", "a new religion must not replace the pinned library");
  assert(bookIncluded("genesis", effectiveReligion(basis, profile), []), "pinned Tanakh stays until reset");
  assert(!bookIncluded("genesis", profile, []), "using the new religion directly would drop the Tanakh");
  assert(resetOffer(basis, profile, null) === "Muslim", "a religion change offers a reset");
  assert(resetOffer(basis, profile, "Muslim") === null, "keeping the library dismisses that offer");
  assert(resetOffer(null, profile, null) === null, "an unreadable religion does not offer a reset");
  assert(effectiveReligion(null, null) === null, "missing religion stays missing");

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
