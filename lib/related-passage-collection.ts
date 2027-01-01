import { EXPANSION_COLLECTIONS, type ScriptureWork } from "@/data/scripture-collections";
import { DXT_EXACT_REVIEWED_BOOKS } from "@/data/dxt-exact-reviewed-books";
import { NT_BOOKS, TANAKH_BOOKS } from "@/scripts/catalog";
import { openingTradition } from "./timeline-religion";

/** The research corpus, not the project's translation or the reader's navigation preference. */
export const relatedCollectionOptions = [
  { value: "all", label: "All collections" },
  { value: "bible", label: "Bible (Tanakh and New Testament)" },
  { value: "tanakh", label: "Tanakh / Hebrew Bible" },
  { value: "nt", label: "New Testament" },
  { value: "quran", label: "Quran" },
  { value: "latter-day-saint", label: "Latter-day Saint scriptures" },
  { value: "book-of-mormon", label: "Book of Mormon" },
  { value: "doctrine-and-covenants", label: "Doctrine and Covenants" },
  { value: "pearl-of-great-price", label: "Pearl of Great Price" },
] as const;
export type RelatedCollection = (typeof relatedCollectionOptions)[number]["value"];
export const relatedCollectionLabel = (value: RelatedCollection) => relatedCollectionOptions.find(o => o.value === value)!.label;
export function parseRelatedCollection(value: unknown): RelatedCollection | null {
  return relatedCollectionOptions.find(o => o.value === value)?.value ?? null;
}

export const relatedTraditions = ["Jewish", "Christian", "Islamic", "Latter-day Saint"] as const;
export function collectionForTradition(tradition: string): RelatedCollection {
  switch (tradition) {
    case "Jewish": return "tanakh";
    case "Christian": return "bible";
    case "Islamic": return "quran";
    case "Latter-day Saint": return "latter-day-saint";
    default: return "all";
  }
}
export function openingRelatedCollection(preferences: Parameters<typeof openingTradition>[0]): RelatedCollection {
  return collectionForTradition(openingTradition(preferences, relatedTraditions));
}
/** For the reader’s Research tab. Undefined when no religion with its own scriptures was chosen. */
export function researchCollection(tradition: string): RelatedCollection | undefined {
  return tradition ? collectionForTradition(tradition) : undefined;
}
type Tradition = (typeof relatedTraditions)[number];
/** Whose history and whose beliefs a religion's own research shows. Jewish history is shared with all of them; beliefs are not.
 * Latter-day Saints also hold the Christian ones. */
const shared: Partial<Record<RelatedCollection, { history: readonly Tradition[]; beliefs: readonly Tradition[] }>> = {
  tanakh: { history: ["Jewish"], beliefs: ["Jewish"] },
  bible: { history: ["Jewish", "Christian"], beliefs: ["Christian"] },
  quran: { history: ["Jewish", "Islamic"], beliefs: ["Islamic"] },
  "latter-day-saint": { history: ["Jewish", "Christian", "Latter-day Saint"], beliefs: ["Christian", "Latter-day Saint"] },
};
/** Whether an event belongs in the research of the religion behind a collection. Events of no one religion always do. */
export function matchesEventTradition({ tradition, theology }: { tradition?: string | null; theology?: boolean }, collection?: RelatedCollection | null): boolean {
  const own = collection && shared[collection];
  return !own || !tradition || (own[theology ? "beliefs" : "history"] as readonly string[]).includes(tradition);
}
const workByOsis = new Map<string, ScriptureWork>([
  ...TANAKH_BOOKS.map(book => [book.osis, "tanakh"] as const),
  ...NT_BOOKS.map(book => [book.osis, "nt"] as const),
  ...EXPANSION_COLLECTIONS.flatMap(collection => collection.books.map(book => [book.osis, collection.id] as const)),
]);
const exactWorkCategories = new Map<string, string>(DXT_EXACT_REVIEWED_BOOKS.map(work => [work.id, work.category]));
const lds: readonly string[] = ["tanakh", "nt", "book-of-mormon", "doctrine-and-covenants", "pearl-of-great-price"];

export function matchesRelatedCollection(osis: string, collection: RelatedCollection): boolean {
  if (collection === "all") return true;
  const identity = workByOsis.get(osis);
  if (!identity) return false;
  const work = exactWorkCategories.get(identity) ?? identity;
  if (collection === "bible") return work === "tanakh" || work === "nt";
  if (collection === "latter-day-saint") return lds.includes(work);
  return work === collection;
}

/** The currently released cross-reference catalog covers the Hebrew Bible and New Testament only. */
export function hasRelatedCollectionData(collection: RelatedCollection): boolean {
  return matchesRelatedCollection("Gen", collection) || matchesRelatedCollection("Matt", collection);
}
export function relatedCollectionHref(query: string, collection?: RelatedCollection | null): string {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (collection) params.set("collection", collection);
  return "/research/passages" + (params.size ? "?" + params : "");
}
