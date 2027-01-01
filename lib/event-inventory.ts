/** Checks the researched event inventory (#495). The owner approved showing its events on the timeline. */
export const EVENT_TRADITIONS = ["jewish", "christian", "islamic", "latter-day-saint"] as const;
/** recorded: dated by records. traditional: dated by a tradition's own account. approximate: sources differ. undated: no year claimed. */
export const EVENT_DATINGS = ["recorded", "traditional", "approximate", "undated"] as const;
/** Owner-approved research categories. The visible date and belief qualifications
 * still come from their own reviewed fields, never a guessed category. */
export const TIMELINE_TAGS = ["traditional date","law","theology","political","birth","death","military & conflict","economic & trade","science & tech","religious","disasters & crisis","cultural & social"] as const;
export type TimelineTag = (typeof TIMELINE_TAGS)[number];
export function reviewedTimelineTag(value:unknown):value is TimelineTag {return typeof value==="string"&&(TIMELINE_TAGS as readonly string[]).includes(value);}
export type InventoryEvent = { id: string; tradition: (typeof EVENT_TRADITIONS)[number] | null; title: string; startYear: number | null; endYear: number | null; dating: (typeof EVENT_DATINGS)[number]; place: string | null; description: string; /** Two or three sentences for an opened card. */ detail?: string; tags?: TimelineTag[]; refs: string[]; evidence: ({ source: string; text: string; kind?: "factual-summary"; locator?: string } | { verse: string; text: string })[];
  /** Years from creation in the tradition's own count; the common years are worked out from it. */ hebrewYear?: number;
  /** How the count reaches this event: so many years after another. */ reckoning?: { from: string; years: number };
  /** For an undated event: the earliest and latest year it can belong to, with null where no source gives a latest. It sets the place in the order and is never shown as a date. */ around?: [number, number | null];
  /** Known only as a matter of belief. */ theology?: true; /** Has no date and no order. */ beforeCreation?: true;
  /** The same event as others date it. */ differs?: string[] };
/** Longer texts for events listed elsewhere, each with the verses or the words of a book that say so. */
export type EventDetails = Record<string, { text: string; refs: string[]; evidence?: { source: string; text: string }[] }>;
export type EventInventory = { /** The edition the quoted verses come from, where a text has more than one. */ scripture?: string; sources: Record<string, { title: string; author: string; year: number; url: string; license: string; standpoint: string }>; events: InventoryEvent[] };

/** A year of the Hebrew count runs from one autumn to the next. Creation is year 0, the start of the count. */
export const commonYears = (hebrew: number): [number, number] => hebrew ? [hebrew < 3762 ? hebrew - 3762 : hebrew - 3761, hebrew < 3761 ? hebrew - 3761 : hebrew - 3760] : [-3761, -3761];

/** Two or three plain sentences, short enough for a phone. */
const fuller = (text: string) => text.length >= 60 && text.length <= 400 && !/[<>\n]/.test(text) && [2, 3].includes(text.match(/[.?!](?= [A-Z]|$)/g)?.length ?? 0);
export function eventDetailIssues(details: EventDetails, known: ReadonlySet<string>, verse: (osis: string) => string | undefined): string[] {
  return Object.entries(details).flatMap(([id, { text, refs, evidence = [] }]) => [
    ...(known.has(id) ? [] : [`${id}: unknown event`]), ...(fuller(text) ? [] : [`${id}: needs two or three sentences`]),
    ...(refs.length || evidence.length ? [] : [`${id}: no verse or book supports it`]), ...(evidence.every(item => filled(item.text) && filled(item.source)) ? [] : [`${id}: incomplete quotation`]), ...refs.filter(ref => !verse(ref)).map(ref => `${id}: unknown verse ${ref}`),
  ]);
}
const filled = (value: unknown): value is string => typeof value === "string" && value.trim() !== "" && value.length <= 400;
const year = (value: unknown) => Number.isInteger(value) && value !== 0;
export function eventInventoryIssues({ scripture, sources, events }: EventInventory, verse: (osis: string) => string | undefined, others: readonly { id: string; startYear?: number | null; hebrewYear?: number }[] = []): string[] {
  const issues: string[] = [], seen = new Set<string>();
  const byId = new Map([...others, ...events].map(event => [event.id, event]));
  if (scripture !== undefined && !filled(scripture)) issues.push("unnamed scripture edition");
  for (const [id, source] of Object.entries(sources)) if (![source.title, source.author, source.license, source.standpoint].every(filled) || !source.url.startsWith("https://") || !year(source.year)) issues.push(`${id}: incomplete source`);
  for (const event of events) {
    const say = (text: string) => issues.push(`${event.id}: ${text}`);
    if (!/^event:[a-z0-9]+(?:-[a-z0-9]+)*$/.test(event.id) || seen.has(event.id)) say("bad or repeated id");
    seen.add(event.id);
    if ((event.tradition !== null && !EVENT_TRADITIONS.includes(event.tradition)) || !EVENT_DATINGS.includes(event.dating)) say("unknown tradition or dating");
    if (event.tradition === null && (!event.id.startsWith("event:world-") || event.dating === "traditional" || event.theology || event.beforeCreation || event.hebrewYear !== undefined || event.reckoning || event.refs.length || !event.evidence.every(item => "source" in item && item.kind === "factual-summary" && filled(item.locator)))) say("world history requires neutral, source-located factual evidence");
    // Supplement older editions with independently located, original factual summaries. A faith event must still cite original quoted evidence.
    if (event.tradition !== null && !event.evidence.some(item => "verse" in item || item.kind !== "factual-summary")) say("faith inventory requires original quoted evidence");
    if (event.evidence.some(item => "source" in item && (item.kind === "factual-summary" ? !filled(item.locator) || sources[item.source]?.license !== "Original DrashX factual summary; linked source not reproduced" : item.kind !== undefined || sources[item.source]?.license === "Original DrashX factual summary; linked source not reproduced"))) say("invalid factual summary provenance");
    if (!filled(event.title) || !filled(event.description) || (event.place !== null && !filled(event.place))) say("missing text");
    if (event.detail !== undefined && !fuller(event.detail)) say("needs two or three sentences");
    if (event.tags !== undefined) {
      if (!Array.isArray(event.tags) || event.tags.some(t=>!reviewedTimelineTag(t)) || new Set(event.tags).size!==event.tags.length) say("invalid or duplicate tags");
      else {
        if (event.tags.includes("traditional date") && event.dating!=="traditional") say("traditional date tag conflicts with dating");
        if (event.tags.includes("theology") && !event.theology) say("theology tag conflicts with belief");
      }
    }
    if (event.dating === "undated" ? event.startYear !== null || event.endYear !== null : !year(event.startYear) || !year(event.endYear) || event.endYear! < event.startYear!) say("years do not fit the dating");
    // An event whose year is unknown still has a place in the order, unless it is from before creation.
    const around = event.around;
    if ((event.dating === "undated" && !event.beforeCreation) !== (around !== undefined) || around && (around.length !== 2 || !year(around[0]) || around[1] !== null && (!year(around[1]) || around[1] < around[0]))) say("an undated event needs its earliest year, and its latest or null");
    if (event.tradition !== null && event.dating !== "approximate" && event.hebrewYear === undefined && event.startYear !== event.endYear) say("a range must be marked approximate");
    if (!event.evidence.length || event.evidence.some(item => !filled(item.text) || ("verse" in item ? !verse(item.verse)?.includes(item.text) : !Object.hasOwn(sources, item.source)))) say("no evidence");
    for (const ref of event.refs) if (verse(ref) === undefined) say(`unknown verse ${ref}`);
    if (event.beforeCreation && (event.dating !== "undated" || !event.theology)) say("before creation there are no dates, only belief");
    for (const id of event.differs ?? []) if (id === event.id || !byId.has(id)) say(`unknown event ${id}`);
    if (event.hebrewYear !== undefined) {
      const from = event.reckoning && byId.get(event.reckoning.from);
      if (event.reckoning ? from?.hebrewYear === undefined || from.hebrewYear + event.reckoning.years !== event.hebrewYear : event.hebrewYear !== 0) say("the count of years does not add up");
      const [start, end] = commonYears(event.hebrewYear);
      if (event.startYear !== start || event.endYear !== end || event.dating !== "traditional") say("common years do not match the count");
      continue;
    }
    // Or it is counted in the same way from another event, by the years a verse gives.
    if (event.reckoning) {
      const from = byId.get(event.reckoning.from);
      if (from?.startYear == null || from.hebrewYear !== undefined || event.dating !== "approximate" || from.startYear + event.reckoning.years !== event.startYear || event.startYear !== event.endYear || !event.evidence.some(item => "verse" in item)) say("the count of years does not add up");
      continue;
    }
    // The year must be in the words quoted, so none can be added from memory.
    const words = event.evidence.map(item => item.text).join(" ");
    for (const value of [event.startYear, event.endYear]) if (value !== null && !new RegExp(`\\b${Math.abs(value)}\\b`).test(words) && !(value === 1820 && words.includes("eighteen hundred and twenty"))) say(`the evidence does not give ${value}`);
  }
  return issues;
}
