import englishData from "@/data/versification/english.json";

export const VERSE_NUMBERINGS = [
  { value: "hebrew", label: "Hebrew Bible numbering" },
  { value: "english", label: "Standard English Bible numbering" },
] as const;

export type VerseNumbering = (typeof VERSE_NUMBERINGS)[number]["value"];
export type VerseAddress = { chapter: number; verse: number };

type BookMap = {
  counts: Record<number, number>;
  aliases: Record<string, string[]>;
  unavailable: string[];
  unmappedEnglish: string[];
};
const english: Readonly<Partial<Record<string, BookMap>>> = englishData;
const owns = (object: object, key: string) => Object.hasOwn(object, key);
const bookMap = (osis: string) => owns(english, osis) ? english[osis] : undefined;
const key = ({ chapter, verse }: VerseAddress) => `${chapter}.${verse}`;
const address = (value: string): VerseAddress => {
  const [chapter, verse] = value.split(".").map(Number);
  return { chapter, verse };
};
const ordered = (a: VerseAddress, b: VerseAddress) => a.chapter - b.chapter || a.verse - b.verse;
const valid = (target: VerseAddress) => Number.isSafeInteger(target.chapter) && target.chapter > 0 &&
  Number.isSafeInteger(target.verse) && target.verse >= 0;

export function parseVerseNumbering(input: unknown): VerseNumbering | undefined {
  return input === "hebrew" || input === "english" ? input : undefined;
}

/** Labels only. The original canonical address always remains the verse's ID. */
export function displayedVerseAddresses(numbering: VerseNumbering, osis: string, canonical: VerseAddress): VerseAddress[] {
  if (!valid(canonical) || canonical.verse === 0) return [];
  const map = numbering === "english" ? bookMap(osis) : undefined;
  if (!map) return [canonical];
  const id = key(canonical);
  if (map.unavailable.includes(id)) return [];
  if (owns(map.aliases, id)) return map.aliases[id].map(address);
  return canonical.verse <= (map.counts[canonical.chapter] ?? 0) ? [canonical] : [];
}

const reverseMaps = new Map<string, Map<string, VerseAddress[]>>();
/** Resolve typed numbering to canonical addresses; a merged heading can point to multiple verses. */
export function canonicalVerseAddresses(numbering: VerseNumbering, osis: string, displayed: VerseAddress): VerseAddress[] {
  if (!valid(displayed)) return [];
  const map = numbering === "english" ? bookMap(osis) : undefined;
  if (!map) return displayed.verse > 0 ? [displayed] : [];
  let reverse = reverseMaps.get(osis);
  if (!reverse) {
    reverse = new Map();
    for (const [canonical, aliases] of Object.entries(map.aliases)) {
      for (const alias of aliases) {
        const existing = reverse.get(alias) ?? [];
        reverse.set(alias, [...existing, address(canonical)].sort(ordered));
      }
    }
    reverseMaps.set(osis, reverse);
  }
  const id = key(displayed);
  const resolved = reverse.get(id);
  if (resolved) return resolved.map(verse => ({ ...verse }));
  return displayed.verse > 0 && displayed.verse <= (map.counts[displayed.chapter] ?? 0) &&
    !map.unmappedEnglish.includes(id) ? [displayed] : [];
}

export function projectVerseLabel(numbering: VerseNumbering, osis: string, canonical: VerseAddress): string {
  const rendered = displayedVerseAddresses(numbering, osis, canonical);
  if (!rendered.length) return `Hebrew ${canonical.chapter}:${canonical.verse}`;
  return rendered.map(({ chapter, verse }) => verse === 0 ? `${chapter} heading` : `${chapter}:${verse}`).join(", ");
}

export const DEFAULT_VERSE_NUMBERING: VerseNumbering = "hebrew";
export const verseNumberingName = (numbering: VerseNumbering) =>
  VERSE_NUMBERINGS.find(option => option.value === numbering)!.label;

export function exportLastChapter(numbering: VerseNumbering, osis: string, loaded: number): number {
  const map = numbering === "english" && bookMap(osis);
  if (!map || !loaded) return loaded;
  // The catalog ships complete books. For a partial catalog only include
  // display chapters reached by stored canon chapters.
  const sameChapterEnd = Math.min(loaded, Math.max(...Object.keys(map.counts).map(Number)));
  let last = sameChapterEnd;
  for (const [source, targets] of Object.entries(map.aliases)) {
    if (address(source).chapter > loaded) continue;
    for (const target of targets) last = Math.max(last, address(target).chapter);
  }
  return last;
}

export function exportSourceChapter(osis: string, canonical: number, low: number, high: number): boolean {
  if (canonical >= low && canonical <= high) return true;
  const map = bookMap(osis);
  if (!map) return false;
  return Object.entries(map.aliases).some(([source, targets]) => address(source).chapter === canonical &&
    targets.some(target => { const {chapter} = address(target); return chapter >= low && chapter <= high; }));
}

export function resolvesEnglishNumbering(osis: string): boolean {
  return Boolean(bookMap(osis));
}

export function displayChapterEntry(osis: string, chapter: number): VerseAddress | undefined {
  if (!bookMap(osis)) return {chapter, verse: 1};
  return canonicalVerseAddresses("english", osis, {chapter, verse: 0})[0] ??
    canonicalVerseAddresses("english", osis, {chapter, verse: 1})[0];
}

/** Only a contiguous set in one stored chapter can use the current range URL. */
export function canonicalNumberedRange(osis: string, chapter: number, start: number, end: number) {
  const byAddress = new Map<string, VerseAddress>();
  for (let verse = start; verse <= end; verse++) {
    const matches = canonicalVerseAddresses("english", osis, {chapter, verse});
    if (!matches.length) return [];
    for (const match of matches) byAddress.set(key(match), match);
  }
  const rows = [...byAddress.values()].sort(ordered);
  const ranges: {chapter: number; start: number; end: number}[] = [];
  for (const row of rows) {
    const previous = ranges.at(-1);
    if (previous?.chapter === row.chapter && previous.end + 1 === row.verse) previous.end = row.verse;
    else ranges.push({chapter: row.chapter, start: row.verse, end: row.verse});
  }
  return ranges;
}
