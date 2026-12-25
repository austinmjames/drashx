// Claude (#166): pure author-date and numeric citation formatting over structured inputs.
// No style files, no schema, no UI. Text fields are cleaned of control characters, and any name
// or title containing right-to-left script is wrapped in Unicode isolates so punctuation and
// neighbouring Latin text keep their own direction.

export type CitationName = { family?: string; given?: string } | { organization: string };
export type CitationPages = { start: number; end?: number };
export type CitationEntry = {
  authors?: CitationName[];
  editors?: CitationName[];
  year?: number | null;
  title: string;
  pages?: CitationPages | null;
};
export type CitationStyle = "author-date" | "numeric";
export type CitationIssueCode = "missing-title" | "invalid-name" | "invalid-number";
export type CitationFormatResult = { inText: string; reference: string; issues: CitationIssueCode[] };

const FSI = "\u2068";
const PDI = "\u2069";
const RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/u;
// C0/C1 controls and bidi controls are removed so input cannot inject its own direction marks.
const STRIP = /[\u0000-\u001f\u007F-\u009f\u200E\u200F\u202A-\u202E\u2066-\u2069]/gu;

const clean = (value: unknown): string => (typeof value === "string" ? value.replace(STRIP, " ").replace(/\s+/gu, " ").trim() : "");
const isolate = (text: string): string => (RTL.test(text) ? `${FSI}${text}${PDI}` : text);

// First letter of each given-name word, code point aware, followed by a period.
function initials(given: string): string {
  return given.split(/[\s-]+/u).filter(Boolean).map(part => `${Array.from(part)[0]}.`).join(" ");
}

type Resolved = { surname: string; full: string };
function resolveName(name: unknown): Resolved | null {
  if (!name || typeof name !== "object") return null;
  const n = name as Record<string, unknown>;
  if (typeof n.organization === "string") {
    const org = clean(n.organization);
    return org ? { surname: isolate(org), full: isolate(org) } : null;
  }
  const family = clean(n.family);
  if (!family) return null;
  const given = clean(n.given);
  return { surname: isolate(family), full: isolate(given ? `${family}, ${initials(given)}` : family) };
}

function list(names: unknown, issues: CitationIssueCode[]): Resolved[] {
  if (!Array.isArray(names)) return [];
  const out: Resolved[] = [];
  for (const name of names) {
    const resolved = resolveName(name);
    if (resolved) out.push(resolved); else if (!issues.includes("invalid-name")) issues.push("invalid-name");
  }
  return out;
}

const positiveInt = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value > 0;

function pageLabel(pages: CitationPages | null | undefined, issues: CitationIssueCode[]): string {
  if (pages === undefined || pages === null) return "";
  if (!positiveInt(pages.start) || (pages.end !== undefined && (!positiveInt(pages.end) || pages.end < pages.start))) {
    if (!issues.includes("invalid-number")) issues.push("invalid-number");
    return "";
  }
  return pages.end === undefined || pages.end === pages.start ? `p. ${pages.start}` : `pp. ${pages.start}\u2013${pages.end}`;
}

function yearLabel(year: number | null | undefined, issues: CitationIssueCode[]): string {
  if (year === undefined || year === null) return "n.d.";
  if (!Number.isInteger(year) || year < 1 || year > 9999) { if (!issues.includes("invalid-number")) issues.push("invalid-number"); return "n.d."; }
  return String(year);
}

function joinNames(names: Resolved[], pick: (n: Resolved) => string): string {
  if (names.length <= 1) return names.map(pick).join("");
  return `${names.slice(0, -1).map(pick).join(", ")}, & ${pick(names[names.length - 1])}`;
}

function citeLead(names: Resolved[]): string {
  if (names.length === 0) return "";
  if (names.length === 1) return names[0].surname;
  if (names.length === 2) return `${names[0].surname} & ${names[1].surname}`;
  return `${names[0].surname} et al.`;
}

// `number` is the 1-based position in a numeric list and is required for the numeric style.
export function formatCitation(entry: CitationEntry, style: CitationStyle, options: { number?: number } = {}): CitationFormatResult {
  const issues: CitationIssueCode[] = [];
  const title = clean(entry?.title);
  if (!title) issues.push("missing-title");
  const authors = list(entry?.authors, issues);
  const editors = authors.length ? [] : list(entry?.editors, issues);
  const names = authors.length ? authors : editors;
  const year = yearLabel(entry?.year, issues);
  const pages = pageLabel(entry?.pages, issues);

  const credit = names.length ? joinNames(names, n => n.full) + (editors.length ? ` (${editors.length > 1 ? "Eds." : "Ed."})` : "") : "";
  const shownTitle = title ? isolate(title) : "";

  if (style === "numeric") {
    const number = options.number;
    if (!positiveInt(number)) issues.push("invalid-number");
    const label = positiveInt(number) ? `[${number}]` : "[?]";
    const reference = `${label} ${[credit && (credit.endsWith(".") ? credit : `${credit}.`), `${year}.`, shownTitle && `${shownTitle}.`].filter(Boolean).join(" ")}${pages ? ` ${pages}.` : ""}`;
    return { inText: pages ? `${label}, ${pages}` : label, reference, issues };
  }

  const lead = citeLead(names) || shownTitle;
  const inText = `(${lead} ${year}${pages ? `, ${pages}` : ""})`;
  const reference = `${credit ? `${credit} ` : ""}(${year}). ${shownTitle ? `${shownTitle}.` : ""}${pages ? ` ${pages}.` : ""}`.replace(/\s+/gu, " ").trim();
  return { inText, reference, issues };
}
