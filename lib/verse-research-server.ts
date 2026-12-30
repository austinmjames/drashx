import "server-only";
import { findCatalogBook } from "./scripture";
import { historicalEvents } from "./research-timelines";
import { shownInventories } from "./research-events-server";
import { researchCatalog } from "./research-entity-catalog";
import type { ResearchEntity } from "./research-entities";
import { additionalJerusalemPoint } from "./research-maps";
import { spansOverlap } from "./related-passages";
import { passageText, relatedPassages } from "./related-passages-server";
import { eventDate, inDateOrder, inventoryEvents, type TimelineEvent } from "./timeline-search";
import type { VerseResearch } from "./verse-research";

type Cited = TimelineEvent & { refs: readonly string[] };
let entities: Map<string, ResearchEntity[]> | undefined, events: Map<string, Cited[]> | undefined;
const add = <T,>(map: Map<string, T[]>, key: string, item: T) => { const list = map.get(key); if (!list) map.set(key, [item]); else if (list.at(-1) !== item) list.push(item); };
/** People and places by verse. */
function entityIndex() {
  if (entities) return entities;
  const map = new Map<string, ResearchEntity[]>();
  for (const entity of researchCatalog().entities) for (const [, osis] of entity.references) add(map, osis, entity);
  return entities = map;
}
/** Timeline events by chapter, in date order. */
function eventIndex() {
  if (events) return events;
  const map = new Map<string, Cited[]>();
  const all = inDateOrder<Cited>([...historicalEvents.map(e => ({ ...e, approximate: "approximate" in e && e.approximate, traditional: false, tradition: null, placeName: null, sources: [{ label: `${e.citation.attribution}, ${e.citation.title}`, url: e.citation.url }] })), ...shownInventories().flatMap(inventoryEvents)]);
  for (const event of all) for (const ref of event.refs) add(map, ref.split(".").slice(0, 2).join("."), event);
  return events = map;
}
const basis = (e: TimelineEvent) => e.traditional ? `Traditional date · ${e.tradition}` : e.theology ? `${e.tradition} belief` : e.tradition ?? "";

/** Null when there is no such chapter or the verse is not a verse number. */
export function verseResearch(bookParam: string, chapter: number, verse: number): VerseResearch | null {
  const book = findCatalogBook(bookParam);
  if (!book || !book.chapters.includes(chapter) || !Number.isInteger(verse) || verse < 1 || verse > 300) return null;
  const osis = `${book.osis}.${chapter}.${verse}`, inChapter = eventIndex().get(`${book.osis}.${chapter}`) ?? [];
  const own = { osis: book.osis, chapter, verse, endChapter: chapter, endVerse: verse }, { parallels, quotations, references } = relatedPassages(own);
  const passages = ([["parallel", parallels], ["quotation", quotations], ["reference", references]] as const).flatMap(([kind, spans]) => spans.flatMap(at => {
    const text = spansOverlap(at, own) ? null : passageText(at, 8);
    return text?.verses.length ? [{ kind, slug: text.slug, title: text.title, chapter: at.chapter, verse: at.verse, endChapter: at.endChapter, endVerse: at.endVerse, text: text.verses.map(item => item.english).join(" "), more: text.more }] : [];
  }));
  const here = (e: Cited) => e.refs.includes(osis);
  return {
    entities: (entityIndex().get(osis) ?? []).map(e => ({ id: e.id, kind: e.kind, name: e.name, description: e.description, located: Boolean(e.geography?.locations.length || additionalJerusalemPoint(e)) })),
    events: [...inChapter.filter(here), ...inChapter.filter(e => !here(e))].map(e => ({ id: e.id, title: e.title, date: e.beforeCreation ? "Undated" : eventDate(e, "common"), basis: basis(e), text: e.detail ?? e.description, here: here(e), sources: e.sources.map(({ label, url }) => ({ label, url })) })),
    passages,
  };
}
