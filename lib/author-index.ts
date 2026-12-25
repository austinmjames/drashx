// Claude (#198): first slice of the subject and author indexes (author part only).
//
// CONTRACT. No printable attribution model exists in the export data yet (PrintNote and
// PrintIntro carry no author; project credits are #232). Rather than invent a data source,
// this helper defines what a future adapter must supply: one `PrintedByline` per credit
// that will actually appear in the printed manuscript, using only the byline the person
// chose to publish. An adapter must never pass account names, usernames, emails, ids,
// drafts or discussion replies; the helper also refuses them as a second line of defence.
// Anything not explicitly marked `printable: true` is ignored.
//
// No PDF rendering, page numbers or subject extraction here.

export type PrintedByline = {
  // The publication name chosen by the person, as it prints.
  byline: string | null | undefined;
  // Must be exactly true: the credit is included in the printable manuscript.
  printable: boolean;
  hidden?: boolean;
  draft?: boolean;
  kind?: "article" | "commentary" | "credit" | "reply";
  // Index into the PrintSection[] where the credit appears.
  sectionIndex: number;
};

export type AuthorIndexEntry = { label: string; count: number; sectionIndexes: number[] };
export type AuthorIndexSkipped = { notPrintable: number; hidden: number; draft: number; reply: number; unattributed: number; accountLike: number };
export type AuthorIndex = { entries: AuthorIndexEntry[]; skipped: AuthorIndexSkipped };

// Collapse whitespace and drop control characters; otherwise keep the name exactly as written.
function cleanName(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f-\u009f]/gu, " ").replace(/\s+/gu, " ").trim();
}

// Grouping key: Unicode-normalised and case-folded; bidi marks and Hebrew points do not split a name.
function nameKey(label: string): string {
  return label.normalize("NFC").replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, "").toLocaleLowerCase("und");
}

// Account-style strings are never author names: emails and handles.
const ACCOUNT_LIKE = /@/u;

export function buildAuthorIndex(credits: readonly PrintedByline[]): AuthorIndex {
  const skipped: AuthorIndexSkipped = { notPrintable: 0, hidden: 0, draft: 0, reply: 0, unattributed: 0, accountLike: 0 };
  const groups = new Map<string, { label: string; count: number; sections: Set<number> }>();
  for (const credit of credits) {
    if (credit.printable !== true) { skipped.notPrintable++; continue; }
    if (credit.kind === "reply") { skipped.reply++; continue; }
    if (credit.draft === true) { skipped.draft++; continue; }
    if (credit.hidden === true) { skipped.hidden++; continue; }
    const label = typeof credit.byline === "string" ? cleanName(credit.byline) : "";
    if (!label) { skipped.unattributed++; continue; }
    if (ACCOUNT_LIKE.test(label)) { skipped.accountLike++; continue; }
    const key = nameKey(label);
    const group = groups.get(key) ?? { label, count: 0, sections: new Set<number>() };
    group.count++;
    if (Number.isInteger(credit.sectionIndex) && credit.sectionIndex >= 0) group.sections.add(credit.sectionIndex);
    groups.set(key, group);
  }
  const entries = [...groups.entries()]
    .sort(([a, x], [b, y]) => (a < b ? -1 : a > b ? 1 : x.label < y.label ? -1 : x.label > y.label ? 1 : 0))
    .map(([, group]) => ({ label: group.label, count: group.count, sectionIndexes: [...group.sections].sort((a, b) => a - b) }));
  return { entries, skipped };
}
