/** Checks the researched event inventory (#495). Shown on the timeline only with DRASHX_TIMELINE_INVENTORY_ENABLED=1, which waits for the owner's review. */
export const EVENT_TRADITIONS = ["islamic", "latter-day-saint"] as const;
/** recorded: dated by records. traditional: dated by a tradition's own account. approximate: sources differ. undated: no year claimed. */
export const EVENT_DATINGS = ["recorded", "traditional", "approximate", "undated"] as const;
export type InventoryEvent = { id: string; tradition: (typeof EVENT_TRADITIONS)[number]; title: string; startYear: number | null; endYear: number | null; dating: (typeof EVENT_DATINGS)[number]; place: string | null; description: string; refs: string[]; evidence: { source: string; text: string }[] };
export type EventInventory = { sources: Record<string, { title: string; author: string; year: number; url: string; license: string; standpoint: string }>; events: InventoryEvent[] };

const filled = (value: unknown): value is string => typeof value === "string" && value.trim() !== "" && value.length <= 400;
const year = (value: unknown) => Number.isInteger(value) && value !== 0;
export function eventInventoryIssues({ sources, events }: EventInventory, hasVerse: (osis: string) => boolean): string[] {
  const issues: string[] = [], seen = new Set<string>();
  for (const [id, source] of Object.entries(sources)) if (![source.title, source.author, source.license, source.standpoint].every(filled) || !source.url.startsWith("https://") || !year(source.year)) issues.push(`${id}: incomplete source`);
  for (const event of events) {
    const say = (text: string) => issues.push(`${event.id}: ${text}`);
    if (!/^event:[a-z0-9]+(?:-[a-z0-9]+)*$/.test(event.id) || seen.has(event.id)) say("bad or repeated id");
    seen.add(event.id);
    if (!EVENT_TRADITIONS.includes(event.tradition) || !EVENT_DATINGS.includes(event.dating)) say("unknown tradition or dating");
    if (!filled(event.title) || !filled(event.description) || (event.place !== null && !filled(event.place))) say("missing text");
    if (event.dating === "undated" ? event.startYear !== null || event.endYear !== null : !year(event.startYear) || !year(event.endYear) || event.endYear! < event.startYear!) say("years do not fit the dating");
    if (event.dating !== "approximate" && event.startYear !== event.endYear) say("a range must be marked approximate");
    if (!event.evidence.length || event.evidence.some(item => !Object.hasOwn(sources, item.source) || !filled(item.text))) say("no evidence");
    // The year must be in the words quoted, so none can be added from memory.
    const words = event.evidence.map(item => item.text).join(" ");
    for (const value of [event.startYear, event.endYear]) if (value !== null && !words.includes(String(value)) && !(value === 1820 && words.includes("eighteen hundred and twenty"))) say(`the evidence does not give ${value}`);
    for (const ref of event.refs) if (!hasVerse(ref)) say(`unknown verse ${ref}`);
  }
  return issues;
}
