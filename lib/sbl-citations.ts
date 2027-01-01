// SBL notes and bibliography (#156), for the project's saved sources. Follows the SBL Handbook of Style, 2nd edition, with SBL
// Press's 2025 change: a city of publication only for books up to 1900 (https://sblhs2.com/2025/12/05/publisher-locations/).
// Access dates are left out, as the handbook advises. Nothing is guessed: what a source lacks is simply not printed.
import { leadNames, type CitationRecord } from "./citation-records";

export type CitationRun = { text: string; italic?: true };
export type SblCitation = {
  /** The bibliography entry. `lead` is the part a repeated author's dash replaces; empty when the title comes first. */
  entry: CitationRun[]; lead: string;
  /** The first, full note. */
  note: CitationRun[];
  /** Author and title as the note writes them, to find it again in printed text. */
  noteWork: string;
};

const RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/u;
const STRIP = /[\u0000-\u001f\u007F-\u009f\u200E\u200F\u202A-\u202E\u2066-\u2069]/gu;
const clean = (text: string | undefined) => (text ?? "").replace(STRIP, " ").replace(/\s+/gu, " ").trim();
// A whole name or title keeps its own direction beside Latin punctuation.
const isolate = (text: string) => RTL.test(text) ? `\u2068${text}\u2069` : text;
// Hebrew and Arabic have no italic letters, so a title in them stays upright.
const slants = (text: string) => !RTL.test(/\p{L}/u.exec(text)?.[0] ?? "");
const ended = (text: string) => /[.?!]["”’\u2069]?$/u.test(text);

/** "Buber, Martin" is a family and a given name. A name without a comma is printed as written. */
function parts(name: string) {
  const at = name.indexOf(",");
  const family = at < 0 ? "" : name.slice(0, at).trim(), given = at < 0 ? "" : name.slice(at + 1).trim();
  return family && given ? { family, given } : null;
}
const inverted = (name: string) => isolate(name);
export const naturalName = (name: string) => { const split = parts(name); return isolate(split ? `${split.given} ${split.family}` : name); };
export const nameList = (names: string[], comma: boolean) => names.length < 2 ? names.join("") : names.length === 2
  ? `${names[0]}${comma ? "," : ""} and ${names[1]}` : `${names.slice(0, -1).join(", ")}, and ${names.at(-1)}`;

function ordinal(value: number) {
  const tens = value % 100, suffix = tens > 10 && tens < 14 ? "th" : ["th", "st", "nd", "rd"][value % 10] ?? "th";
  return `${value}${suffix}`;
}
// "2" and "2nd" become "2nd ed."; anything else is the author's own wording.
function edition(text: string) {
  const number = /^(\d{1,3})(?:st|nd|rd|th)?\.?$/iu.exec(text);
  if (number) return `${ordinal(Number(number[1]))} ed.`;
  return text.replace(/\bedition$/iu, "ed.");
}
/** 159-174 becomes 159–74: the second number drops what it shares with the first, as SBL and Chicago do. */
export function shortPages(text: string): string {
  return text.replace(/(\d+)\s*[-\u2010-\u2015]\s*(\d+)/gu, (_, from: string, to: string) => {
    const first = Number(from);
    if (from.length !== to.length || from.length > 15 || Number(to) <= first || first < 100 || first % 100 === 0) return `${from}–${to}`;
    let same = 0;
    while (from[same] === to[same]) same++;
    // 101–9, but 159–74: below ten past a hundred only the changed digit is given, otherwise at least two. Three changed digits of four are given in full.
    const keep = first % 100 < 10 ? to.length - same : Math.max(2, to.length - same);
    return `${from}–${to.length > 3 && to.length - same > 2 ? to : to.slice(-keep)}`;
  });
}

export function sblCitation(source: CitationRecord): SblCitation {
  const { names: leads, role } = leadNames(source), names = leads.map(clean).filter(Boolean), title = isolate(clean(source.title)), many = names.length > 9;
  const people = many ? names.slice(0, 9) : names;
  const lead = many ? `${[inverted(people[0]), ...people.slice(1).map(naturalName)].join(", ")}, et al.`
    : nameList(people.map((name, i) => i ? naturalName(name) : inverted(name)), Boolean(people[0] && parts(people[0])));
  const by = names.length > 3 ? `${naturalName(names[0])} et al.` : nameList(names.map(naturalName), false);
  const as = role && names.length ? `, ${role === "editor" ? "ed" : "trans"}${role === "editor" && names.length > 1 ? "s" : ""}.` : "";
  // The people who helped, where they are not already who the entry opens with.
  const help = ([["editor", "Edited", "ed."], ["translator", "Translated", "trans."]] as const).flatMap(([kind, full, short]) => {
    const who = ((kind === "editor" ? source.editors : source.translators) ?? []).map(clean).filter(Boolean).map(naturalName);
    return role === kind || !who.length ? [] : [{ full: `${full} by ${nameList(who, false)}`, short: `${short} ${who.length > 3 ? `${who[0]} et al.` : nameList(who, false)}` }];
  });
  const year = source.year === undefined ? "n.d." : String(source.year);
  const entry: CitationRun[] = [], note: CitationRun[] = [];
  const add = (to: CitationRun[], text: string, italic = false) => { if (text) to.push(italic && slants(text) ? { text, italic: true } : { text }); };
  const stop = (to: CitationRun[]) => { const last = to.at(-1); if (last && !ended(last.text)) add(to, "."); };
  if (lead) { add(entry, lead + as); stop(entry); add(entry, " "); }
  if (by) add(note, `${by}${as}, `);

  if (source.kind === "book" || source.kind === "chapter") {
    const printed = edition(clean(source.edition)), publisher = isolate(clean(source.publisher)), place = isolate(clean(source.place));
    const house = source.year !== undefined && source.year <= 1900 ? [place, publisher].filter(Boolean).join(": ") : publisher;
    const imprint = [house, year].filter(Boolean).join(", ");
    const essay = source.kind === "chapter", book = essay ? isolate(clean(source.containerTitle)) : title, pages = essay ? shortPages(clean(source.pages)) : "";
    const set = isolate(clean(source.series)), doi = essay && source.doi ? `https://doi.org/${clean(source.doi)}` : "";
    if (essay) {
      add(entry, `“${title}${ended(title) ? "" : "."}”`); add(note, `“${title},”`);
      if (book) { add(entry, pages ? ` Pages ${pages} in ` : " In "); add(note, " in "); }
    }
    if (book) { add(entry, book, true); stop(entry); add(note, book, true); }
    for (const { full, short } of help) { add(entry, ` ${full}`); stop(entry); add(note, `, ${short}`); }
    if (printed) { add(entry, ` ${isolate(printed)}`); stop(entry); }
    if (set) { add(entry, ` ${set}`); stop(entry); }
    add(entry, ` ${imprint}`); stop(entry); if (doi) add(entry, ` ${doi}.`);
    add(note, `${printed ? `, ${isolate(printed)}` : ""}${set ? `, ${set}` : ""} (${imprint})${pages ? `, ${pages}` : ""}${doi ? `, ${doi}` : ""}.`);
  } else {
    const web = source.kind === "web", container = isolate(clean(web ? source.siteName : source.containerTitle));
    add(entry, `“${title}${ended(title) ? "" : "."}”`); add(note, `“${title},”`);
    const locator: CitationRun[] = [];
    if (container) { add(locator, " "); add(locator, container, true); }
    if (web) add(locator, `${container ? "," : ""} ${year}`);
    else {
      const volume = clean(source.volume), issue = clean(source.issue), pages = shortPages(clean(source.pages));
      add(locator, `${volume ? ` ${volume}${issue ? `.${issue}` : ""}` : issue ? `, no. ${issue}` : ""} (${year})${pages ? `: ${pages}` : ""}`);
    }
    const link = web ? clean(source.url) : source.doi && `https://doi.org/${clean(source.doi)}`;
    entry.push(...locator); stop(entry); if (link) add(entry, ` ${link}.`);
    note.push(...locator); add(note, link ? `, ${link}.` : ended(note.at(-1)?.text ?? "") ? "" : ".");
  }
  return { entry: joined(entry), lead, note: joined(note), noteWork: `${by ? `${by}${as}, ` : ""}${source.kind === "book" ? "" : "“"}${title}` };
}
/** Neighbors of the same kind become one run. */
function joined(runs: CitationRun[]): CitationRun[] {
  return runs.reduce<CitationRun[]>((out, run) => {
    const last = out.at(-1);
    if (last && last.italic === run.italic) out[out.length - 1] = { ...last, text: last.text + run.text }; else out.push(run);
    return out;
  }, []);
}
export const runsText = (runs: readonly CitationRun[]) => runs.map(run => run.text).join("");

const key = (text: string) => clean(text).normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("und");
/** By author, one alone before the same one with others, then by title without its first article. */
export function sblOrder(a: CitationRecord, b: CitationRecord): number {
  const title = (source: CitationRecord) => key(source.title).replace(/^(?:the|an|a) /u, "");
  const sort = (source: CitationRecord) => { const names = leadNames(source).names.map(key).filter(Boolean); return [names.length ? names.join("\u0001") : title(source), title(source), String(source.year ?? 9999).padStart(4, "0"), source.id]; };
  const x = sort(a), y = sort(b), at = x.findIndex((value, i) => value !== y[i]);
  return at < 0 ? 0 : x[at] < y[at] ? -1 : 1;
}
