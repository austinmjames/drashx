import "server-only";
import { findCatalogBook } from "@/lib/scripture";

/** Restore a validated local passage after creating a project, never an arbitrary URL. */
export function projectCreationPassage(book: unknown, chapter: unknown, verse: unknown) {
  if (typeof book !== "string" || typeof chapter !== "string" || !/^[1-9][0-9]{0,3}$/.test(chapter)) return;
  const matched = findCatalogBook(book);
  const number = Number(chapter);
  if (!matched?.chapters.includes(number)) return;
  const verseNumber = typeof verse === "string" && /^[1-9][0-9]{0,3}$/.test(verse) ? Number(verse) : undefined;
  return { book: matched.slug, chapter: number, verse: verseNumber };
}
