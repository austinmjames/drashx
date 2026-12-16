import { readFileSync } from "node:fs";
import path from "node:path";
import type { PublicTranslationChoice } from "@/lib/public-translation-choice";
import type { CatalogBook } from "@/scripts/text-types";

const asv: PublicTranslationChoice = { slug: "asv", title: "American Standard Version (1901)" };
type Bundle = { edition: PublicTranslationChoice; bodies: Map<string, string> };
const byBook = new Map<string, Bundle | null>();

/** Only curated public-domain files are read, and only for the requested catalog book. */
export function bundledEdition(book: CatalogBook): Bundle | null {
  if (byBook.has(book.slug)) return byBook.get(book.slug) ?? null;
  let bundle: Bundle | null = null;
  try {
    const location = path.join(process.cwd(), "data", "translation-editions", asv.slug, `${book.slug}.json`);
    const parsed: unknown = JSON.parse(readFileSync(location, "utf8"));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const bodies = new Map<string, string>();
      for (const [osis, body] of Object.entries(parsed)) {
        const [bookId, chapter, verse] = osis.split(".");
        if (bookId === book.osis && osis === `${bookId}.${chapter}.${verse}` &&
            book.chapters.includes(Number(chapter)) && /^[1-9]\d*$/.test(verse) && typeof body === "string" && body.trim()) {
          bodies.set(osis, body.trim());
        }
      }
      if (bodies.size) bundle = { edition: asv, bodies };
    }
  } catch {
    // An absent or malformed optional corpus does not affect the base reader.
  }
  byBook.set(book.slug, bundle);
  return bundle;
}
