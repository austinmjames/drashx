import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { parseSpan, spansOverlap, type Span, type Topic } from "@/lib/related-passages";
import { publicBooks, publicReferenceVerse } from "@/lib/scripture";
import { matchesRelatedCollection, type RelatedCollection } from "@/lib/related-passage-collection";
import { foldTopicKey } from "@/lib/topic-index";

const cache = new Map<string, unknown>();
function read<T>(name: string): T {
  if (!cache.has(name)) cache.set(name, JSON.parse(gunzipSync(readFileSync(join(process.cwd(), "data", "research", "related", `${name}.json.gz`)), { maxOutputLength: 8_000_000 }).toString("utf8")));
  return cache.get(name) as T;
}
const spans = (values: readonly string[]) => values.map(parseSpan).filter((at): at is Span => at !== null);
const size = (group: readonly Span[]) => group.reduce((sum, at) => sum + (at.endChapter - at.chapter) * 40 + at.endVerse - at.verse, 0);
const MOST = 24;

export type Related = { parallels: Span[]; quotations: Span[]; references: Span[] };
export function relatedPassages(at: Span, collection: RelatedCollection = "all"): Related {
  const matches = (item: Span) => matchesRelatedCollection(item.osis, collection);
  // The narrowest Gospel grouping that covers the verse, not the whole discourse around it.
  const group = read<string[][]>("parallels").map(spans).filter(group => group.some(item => spansOverlap(item, at))).sort((a, b) => size(a) - size(b))[0] ?? [];
  const filtered = group.filter(matches);
  // Keep the queried passage separate if the filter removes it. A group containing only the query is not a related result.
  const parallels = collection === "all" || filtered.some(item => !spansOverlap(item, at)) ? filtered : [];
  const quotations = read<[string, string][]>("quotations").map(spans).flatMap(([nt, tanakh]) => spansOverlap(nt, at) ? [tanakh] : spansOverlap(tanakh, at) ? [nt] : []).filter(matches);
  const references: Span[] = [];
  // Book names come from the catalog, so no typed text reaches the file path.
  if (publicBooks().some(book => book.osis === at.osis) && existsSync(join(process.cwd(), "data", "research", "related", `${at.osis}.json.gz`))) {
    const book = read<Record<string, string>>(at.osis), seen = new Set<string>();
    const lists = Array.from({ length: at.endVerse - at.verse + 1 }, (_, i) => book[`${at.chapter}.${at.verse + i}`]?.split(" ") ?? []);
    for (let rank = 0; rank < Math.max(0, ...lists.map(list => list.length)); rank++) for (const list of lists) {
      const item = list[rank]; if (item && !seen.has(item)) { seen.add(item); references.push(...spans([item])); }
    }
  }
  const quoted = (item: Span) => quotations.some(other => spansOverlap(item, other)) || parallels.some(other => spansOverlap(item, other)) || spansOverlap(item, at);
  return { parallels, quotations, references: references.filter(item => matches(item) && !quoted(item)).slice(0, MOST) };
}

export type PassageText = { slug: string; title: string; lang: "he" | "grc"; verses: { id: string; label: string; original: string; english: string }[]; more: boolean };
/** English and original text from the committed public editions, never from a project. */
export function passageText(at: Span, limit: number): PassageText | null {
  const book = publicBooks().find(item => item.osis === at.osis);
  if (!book) return null;
  const verses: PassageText["verses"] = [];
  for (let chapter = at.chapter; chapter <= at.endChapter; chapter++) for (let number = chapter === at.chapter ? at.verse : 1; chapter < at.endChapter || number <= at.endVerse; number++) {
    const verse = publicReferenceVerse(book, chapter, number);
    if (!verse) { if (chapter < at.endChapter) break; continue; }
    if (verses.length === limit) return { slug: book.slug, title: book.title, lang: book.work === "tanakh" ? "he" : "grc", verses, more: true };
    verses.push({ id: verse.osisId, label: at.chapter === at.endChapter ? `${number}` : `${chapter}:${number}`, original: verse.original ?? "", english: verse.translation ?? "" });
  }
  return { slug: book.slug, title: book.title, lang: book.work === "tanakh" ? "he" : "grc", verses, more: false };
}

export const allTopics = () => read<Topic[]>("topics");
export const findTopic = (id: string) => allTopics().find(topic => topic.id === id) ?? null;
export function searchTopics(query: string): Topic[] {
  const needle = foldTopicKey(query.slice(0, 100));
  if (!needle) return [...allTopics()];
  return allTopics().flatMap(topic => {
    const names = [topic.label, ...topic.aliases].map(foldTopicKey), rank = names.includes(needle) ? 0 : names.some(name => name?.startsWith(needle)) ? 1 : names.some(name => name?.includes(needle)) ? 2 : -1;
    return rank < 0 ? [] : [{ topic, rank }];
  }).sort((a, b) => a.rank - b.rank).map(item => item.topic);
}

/** For each verse of a chapter, its closest listed match in another book, as `chapter.verse`. */
export function chapterLinks(from: { osis: string; chapter: number; verses: readonly number[] }, to: string): Record<string, string> {
  return Object.fromEntries(from.verses.flatMap(verse => {
    const { parallels, quotations, references } = relatedPassages({ osis: from.osis, chapter: from.chapter, verse, endChapter: from.chapter, endVerse: verse });
    const match = [...parallels, ...quotations, ...references].find(item => item.osis === to);
    return match ? [[verse, `${match.chapter}.${match.verse}`]] : [];
  }));
}
