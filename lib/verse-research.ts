/** What the reader's Research tab shows for one verse (AUS-295). Published research only, never project or account data. */
export type VerseResearch = {
  entities: { id: string; kind: "person" | "place"; name: string; description: string | null; located: boolean }[];
  /** `here` cites this verse; the others cite its chapter. `dated` has a place on the timeline. `basis` says whose dating or belief it is. */
  events: { id: string; title: string; date: string; basis: string; text: string; here: boolean; dated: boolean; sources: { label: string; url: string }[] }[];
  passages: { kind: "parallel" | "quotation" | "reference"; slug: string; title: string; chapter: number; verse: number; endChapter: number; endVerse: number; text: string; more: boolean }[];
};
export const passageKinds = { parallel: "Gospel parallel", quotation: "Quotation", reference: "Cross-reference" } as const;
/** Where each kind of link comes from, shown with every passage (CC BY needs the first). */
export const passageSources = {
  reference: { label: "OpenBible.info (CC BY 4.0)", url: "https://www.openbible.info/labs/cross-references/" },
  quotation: { label: "World English Bible notes (public domain)", url: "https://ebible.org/web/" },
  parallel: { label: "Robertson’s harmony, 1922 (public domain in U.S.)", url: "https://www.gutenberg.org/ebooks/36264" },
} as const;
/** `collection` limits the events and the related passages to one religion. The answer depends on the address only, so it can be cached for everyone. */
export const verseResearchHref = (book: string, chapter: number, verse: number, collection?: string) => `/api/research/verse?book=${encodeURIComponent(book)}&chapter=${chapter}&verse=${verse}${collection ? `&collection=${collection}` : ""}`;
/** A chapter's places with a point on the map, in the order they are first named (AUS-298). */
export type ChapterPlaces = { places: { id: string; name: string; description: string | null; verses: number[]; points: { modernId: string; name: string; longitude: number; latitude: number }[] }[] };
/** Part of the timeline in date order; `earlier` and `later` say whether more follows on that side. */
export type EventsAround = { earlier: boolean; later: boolean; events: { id: string; title: string; date: string; basis: string; text: string; refs: string[]; sources: { label: string; url: string }[] }[] };
export const chapterPlacesHref = (book: string, chapter: number) => `/api/research/places?book=${encodeURIComponent(book)}&chapter=${chapter}`;
export const eventsAroundHref = (id: string, side: "both" | "before" | "after" = "both", collection?: string) => `/api/research/events?event=${encodeURIComponent(id)}${side === "both" ? "" : `&side=${side}`}${collection ? `&collection=${collection}` : ""}`;

/** Only these exact account-independent read endpoints may skip auth refresh.
 * Never bypass server actions, other APIs, POST, or path prefix lookalikes. */
export function isPublicResearchRead(path: string, method: string, hasActionHeader: boolean) {
  return !hasActionHeader && (method === "GET" || method === "HEAD") &&
    ["/api/research/verse", "/api/research/places", "/api/research/events", "/api/research/timeline", "/api/research/map-places"].includes(path);
}
