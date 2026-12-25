import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import type { PublicTranslationChoice } from "@/lib/public-translation-choice";
import type { CatalogBook } from "@/scripts/text-types";

const asv: PublicTranslationChoice = { slug: "asv", title: "American Standard Version (1901)" };
type Bundle = { edition: PublicTranslationChoice; bodies: Map<string, string> };
const editions: readonly PublicTranslationChoice[] = [
  asv,
  { slug: "van-dyck", title: "العربية · فان دايك (1865)", language: "ar" },
  { slug: "luther-1912", title: "Deutsch · Lutherbibel (1912)", language: "de" },
  { slug: "reina-valera-1909", title: "Español · Reina-Valera (1909)", language: "es" },
  { slug: "segond-1910", title: "Français · Louis Segond (1910)", language: "fr" },
];
const cache = new Map<string, Bundle | null>();

/** Every curated public-domain edition that covers this book. */
export function bundledEditions(book: CatalogBook): Bundle[] {
  if (book.work !== "tanakh" && book.work !== "nt") return [];
  return editions.flatMap(edition => load(edition, book) ?? []);
}
/** The one edition a project may use as its base text. */
export function bundledEdition(book: CatalogBook): Bundle | null {
  return load(asv, book);
}

/** Only curated public-domain files are read, and only for the requested catalog book. */
function load(edition: PublicTranslationChoice, book: CatalogBook): Bundle | null {
  const key = `${edition.slug}/${book.slug}`, cached = cache.get(key);
  if (cached !== undefined) return cached;
  let bundle: Bundle | null = null;
  try {
    const location = path.join(process.cwd(), "data", "translation-editions", edition.slug, `${book.slug}.json`);
    const text = edition === asv ? readFileSync(location, "utf8") : gunzipSync(readFileSync(`${location}.gz`), { maxOutputLength: 2_000_000 }).toString("utf8");
    const parsed: unknown = JSON.parse(text);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const bodies = new Map<string, string>();
      for (const [osis, body] of Object.entries(parsed)) {
        const [bookId, chapter, verse] = osis.split(".");
        if (bookId === book.osis && osis === `${bookId}.${chapter}.${verse}` &&
            book.chapters.includes(Number(chapter)) && /^[1-9]\d*$/.test(verse) && typeof body === "string" && body.trim()) {
          bodies.set(osis, body.trim());
        }
      }
      if (bodies.size) bundle = { edition, bodies };
    }
  } catch {
    // An absent or malformed optional corpus does not affect the base reader.
  }
  cache.set(key, bundle);
  return bundle;
}
