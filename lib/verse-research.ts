/** What the reader's Research tab shows for one verse (AUS-295). Published research only, never project or account data. */
export type VerseResearch = {
  entities: { id: string; kind: "person" | "place"; name: string; description: string | null; located: boolean }[];
  /** `here` cites this verse; the others cite its chapter. `basis` says whose dating or belief it is. */
  events: { id: string; title: string; date: string; basis: string; text: string; here: boolean; sources: { label: string; url: string }[] }[];
  passages: { kind: "parallel" | "quotation" | "reference"; slug: string; title: string; chapter: number; verse: number; endChapter: number; endVerse: number; text: string; more: boolean }[];
};
export const passageKinds = { parallel: "Gospel parallel", quotation: "Quotation", reference: "Cross-reference" } as const;
export const verseResearchHref = (book: string, chapter: number, verse: number) => `/api/research/verse?book=${encodeURIComponent(book)}&chapter=${chapter}&verse=${verse}`;
