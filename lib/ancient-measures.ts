import data from "@/data/research/ancient-measures.json";
import { normalizeEntityQuery } from "./research-entities";
import type { Span } from "./related-passages";

/** How sure the size is. A size nobody knows is "unknown" and has no range; it is never shown as zero. */
export type MeasureBasis = "unknown" | "approximate" | "exact" | "calendar";
export type MeasureKind = "weight" | "money" | "length" | "distance" | "area" | "volume" | "time" | "month" | "festival";
export type AncientMeasure = {
  id: string; name: string; kind: MeasureKind; aliases: string[];
  forms: { lang: "he" | "grc" | "ar"; text: string }[];
  period: string; region: string; basis: MeasureBasis;
  /** The short answer shown in lists. */
  size: string;
  range: { low: number; high: number; unit: string } | null;
  /** What it equals in other ancient units, or its rule. */
  relation: string | null;
  text: string; refs: string[];
  quotes: { source: "smith" | "easton"; article: string; text: string }[];
  notes: { source: string; url: string; text: string }[];
};
export const ancientMeasures = data.entries as AncientMeasure[];
export const measureSources = data.sources;

export const basisLabels: Record<MeasureBasis, string> = {
  unknown: "Size not known",
  approximate: "Estimate",
  exact: "Fixed by other units",
  calendar: "Calendar rule",
};
export const measureGroups: readonly { id: string; label: string; kinds: readonly MeasureKind[] }[] = [
  { id: "weights", label: "Weights", kinds: ["weight"] },
  { id: "money", label: "Money", kinds: ["money"] },
  { id: "lengths", label: "Length, distance and land", kinds: ["length", "distance", "area"] },
  { id: "volumes", label: "Grain and liquids", kinds: ["volume"] },
  { id: "time", label: "Days and years", kinds: ["time"] },
  { id: "months", label: "Months", kinds: ["month"] },
  { id: "festivals", label: "Festivals", kinds: ["festival"] },
];
export const measureHref = (id: string) => `/research/measures/${id}`;
export const findMeasure = (id: string) => ancientMeasures.find(entry => entry.id === id) ?? null;

const names = (entry: AncientMeasure) => [entry.name, entry.name.replace(/\s*\(.*\)$/, ""), ...entry.aliases, ...entry.forms.map(form => form.text)].map(normalizeEntityQuery);
const searchable = ancientMeasures.map(entry => ({ entry, names: names(entry), words: normalizeEntityQuery([entry.size, entry.relation, entry.region, entry.text].join(" ")) }));

/** Every entry carrying exactly this name. One word can name several units, so all of them are returned. */
export function measuresNamed(query: string): AncientMeasure[] {
  const needle = normalizeEntityQuery(query);
  return needle.length < 2 ? [] : searchable.filter(item => item.names.includes(needle)).map(item => item.entry);
}
/** Exact names first, then the start of a name, part of a name, and words in the entry. */
export function searchMeasures(query: string): AncientMeasure[] {
  const needle = normalizeEntityQuery(query.slice(0, 100));
  if (!needle) return [];
  const rank = (item: typeof searchable[number]) => item.names.includes(needle) ? 0
    : item.names.some(name => name.startsWith(needle)) ? 1
    : needle.length > 2 && item.names.some(name => name.includes(needle)) ? 2
    : needle.length > 3 && item.words.includes(needle) ? 3 : 4;
  return searchable.map(item => ({ entry: item.entry, rank: rank(item) })).filter(item => item.rank < 4).sort((a, b) => a.rank - b.rank).map(item => item.entry);
}
/** "Gen.23.16" or "Lev.23.15-16". Quran and Book of Mormon books are included. */
export function measureSpan(ref: string): Span | null {
  const read = /^([A-Za-z0-9]+)\.(\d+)\.(\d+)(?:-(\d+))?$/.exec(ref);
  return read && { osis: read[1], chapter: +read[2], verse: +read[3], endChapter: +read[2], endVerse: +(read[4] ?? read[3]) };
}
