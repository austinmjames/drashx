import "server-only";
import { findCatalogBook, publicReferenceVerse } from "./scripture";
import { historicalEvents } from "./research-timelines";
import { shownInventories } from "./research-events-server";
import { researchCatalog } from "./research-entity-catalog";
import type { ResearchEntity } from "./research-entities";
import { additionalJerusalemPoint } from "./research-maps";
import { matchesEventTradition, matchesRelatedCollection, type RelatedCollection } from "./related-passage-collection";
import { spansOverlap } from "./related-passages";
import { passageText, relatedPassages } from "./related-passages-server";
import { eventDate, isPlacedEvent, inDateOrder, inventoryEvents, type TimelineEvent } from "./timeline-search";
import type { ChapterPlaces, EventsAround, VerseResearch } from "./verse-research";

type Cited = TimelineEvent & { refs: readonly string[] };
let entities: Map<string, ResearchEntity[]> | undefined, events: Map<string, Cited[]> | undefined, line: Cited[] | undefined;
const add = <T,>(map: Map<string, T[]>, key: string, item: T) => { const list = map.get(key); if (!list) map.set(key, [item]); else if (list.at(-1) !== item) list.push(item); };
/** People and places by verse. */
function entityIndex() {
  if (entities) return entities;
  const map = new Map<string, ResearchEntity[]>();
  for (const entity of researchCatalog().entities) for (const [, osis] of entity.references) add(map, osis, entity);
  return entities = map;
}
const allEvents = () => line ??= inDateOrder<Cited>([...historicalEvents.map(e => ({ ...e, approximate: "approximate" in e && e.approximate, traditional: false, tradition: null, placeName: null, sources: [{ label: `${e.citation.attribution}, ${e.citation.title}`, url: e.citation.url }] })), ...shownInventories().flatMap(inventoryEvents)]);
/** Timeline events by chapter, in date order. */
function eventIndex() {
  if (events) return events;
  const map = new Map<string, Cited[]>();
  for (const event of allEvents()) for (const ref of event.refs) add(map, ref.split(".").slice(0, 2).join("."), event);
  return events = map;
}
const basis = (e: TimelineEvent) => e.traditional ? `Traditional date · ${e.tradition}` : e.theology ? `${e.tradition} belief` : e.tradition ?? "";

/** The places a chapter names that have a point on the map, with the verses naming them (AUS-298). Null when there is no such chapter. */
export function chapterPlaces(bookParam: string, chapter: number): ChapterPlaces | null {
  const book = findCatalogBook(bookParam);
  if (!book || !book.chapters.includes(chapter)) return null;
  const start = `${book.osis}.${chapter}.`, found = new Map<string, ChapterPlaces["places"][number]>();
  for (const entity of researchCatalog().entities) {
    if (entity.kind !== "place") continue;
    const verses = [...new Set(entity.references.flatMap(([, osis]) => osis.startsWith(start) ? [Number(osis.slice(start.length))] : []))].sort((a, b) => a - b);
    const extra = verses.length ? additionalJerusalemPoint(entity) : null, points = extra ? [extra] : entity.geography?.locations ?? [];
    if (verses.length && points.length) found.set(entity.id, { id: entity.id, name: entity.name, description: entity.description, verses, points: points.map(({ modernId, name, longitude, latitude }) => ({ modernId, name, longitude, latitude })) });
  }
  return { places: [...found.values()].sort((a, b) => a.verses[0] - b.verses[0] || a.name.localeCompare(b.name)) };
}
const windowSize = 15;
/** Events in order of time on both sides of one event, or the next few before or after it (AUS-298). With a collection, only those of its religion stand around it. Null when it is unknown or has no place in the order. */
export function eventsAround(id: string, side: "both" | "before" | "after", collection?: RelatedCollection | null): EventsAround | null {
  const dated = allEvents().filter(e => isPlacedEvent(e) && (e.id === id || matchesEventTradition(e, collection))), at = dated.findIndex(e => e.id === id);
  if (at < 0) return null;
  const from = side === "after" ? at + 1 : Math.max(0, at - windowSize), to = side === "before" ? at : Math.min(dated.length, at + windowSize + 1);
  return { earlier: from > 0, later: to < dated.length, events: dated.slice(from, to).map(e => ({ id: e.id, title: e.title, date: eventDate(e, "common"), basis: basis(e), text: e.detail ?? e.description, refs: [...e.refs], sources: e.sources.map(({ label, url }) => ({ label, url })) })) };
}

/** Null when there is no such chapter or the verse is not a verse number.
 * Without a collection the related passages stay in the open text’s own scriptures, so a Tanakh verse never brings up the New Testament (AUS-301). */
export function verseResearch(bookParam: string, chapter: number, verse: number, collection?: RelatedCollection | null): VerseResearch | null {
  const book = findCatalogBook(bookParam);
  if (!book || !book.chapters.includes(chapter) || !Number.isInteger(verse) || verse < 1 || verse > 300 || !publicReferenceVerse(book, chapter, verse)) return null;
  const osis = `${book.osis}.${chapter}.${verse}`, inChapter = (eventIndex().get(`${book.osis}.${chapter}`) ?? []).filter(e => matchesEventTradition(e, collection));
  const own = { osis: book.osis, chapter, verse, endChapter: chapter, endVerse: verse }, { parallels, quotations, references } = relatedPassages(own, collection ?? (matchesRelatedCollection(book.osis, "tanakh") ? "tanakh" : matchesRelatedCollection(book.osis, "nt") ? "bible" : "all"));
  const passages = ([["parallel", parallels], ["quotation", quotations], ["reference", references]] as const).flatMap(([kind, spans]) => spans.flatMap(at => {
    const text = spansOverlap(at, own) ? null : passageText(at, 8);
    return text?.verses.length ? [{ kind, slug: text.slug, title: text.title, chapter: at.chapter, verse: at.verse, endChapter: at.endChapter, endVerse: at.endVerse, text: text.verses.map(item => item.english).join(" "), more: text.more }] : [];
  }));
  const here = (e: Cited) => e.refs.includes(osis);
  return {
    entities: (entityIndex().get(osis) ?? []).map(e => ({ id: e.id, kind: e.kind, name: e.name, description: e.description, located: Boolean(e.geography?.locations.length || additionalJerusalemPoint(e)) })),
    events: [...inChapter.filter(here), ...inChapter.filter(e => !here(e))].map(e => ({ id: e.id, title: e.title, date: e.beforeCreation ? "Undated" : eventDate(e, "common"), basis: basis(e), text: e.detail ?? e.description, here: here(e), dated: isPlacedEvent(e), sources: e.sources.map(({ label, url }) => ({ label, url })) })),
    passages,
  };
}
