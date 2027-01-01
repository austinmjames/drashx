import catalog from "@/data/texts/catalog.json";
import { bundledEdition } from "./bundled-translation-editions";
import { rowMatches, type StoredReplaceRow } from "./manuscript-replacement";
import type { ReplaceOptions } from "./find-replace";
import type { CatalogBook } from "@/scripts/text-types";

type Bodies = ReadonlyMap<string, string>;
/** The original American Standard Version text of these books, and how many of their verses it lacks.
 * Null when any book has no usable copy: a search must not quietly skip a whole book. */
export function asvSource(work: string, bookSlug: string | null, load: (book: CatalogBook) => { bodies: Bodies } | null = bundledEdition) {
  const books = (catalog.books as CatalogBook[]).filter(book => book.work === work && (bookSlug === null || book.slug === bookSlug));
  if (!books.length || (work !== "tanakh" && work !== "nt")) return null;
  const bodies = new Map<string, string>();
  let verses = 0;
  for (const book of books) {
    const bundle = load(book);
    if (!bundle) return null;
    for (const [osis, body] of bundle.bodies) bodies.set(osis, body);
    verses += book.verses;
  }
  return bodies.size <= verses ? { bodies, missing: verses - bodies.size } : null;
}

/** Verses whose original ASV wording matches, in reading order. */
export function asvMatchingVerses(bodies: Bodies, query: string, replacement: string, options: ReplaceOptions): string[] {
  const row = (body: string): StoredReplaceRow => ({ kind: "translation", id: 1, book_id: 1, place: "", book_slug: "", chapter: null, verse: null, record: { body } });
  return [...bodies].filter(([, body]) => rowMatches(row(body), query, replacement, options).length > 0).map(([osis]) => osis);
}

/** Adds the original wording to the database's record of a verse nobody has edited.
 * Returns null for anything else, so another edition's text is never searched in its place. */
export function withAsvBody(value: unknown, bodies: Bodies): StoredReplaceRow | null {
  const row = value as (StoredReplaceRow & { osis?: unknown }) | null;
  if (!row || row.kind !== "translation" || !Number.isSafeInteger(row.id) || row.id < 1 || !row.record || row.record.body !== null || row.record.base_edition !== "asv-1901" || typeof row.osis !== "string") return null;
  const body = bodies.get(row.osis);
  return body ? { ...row, record: { ...row.record, body } } : null;
}
