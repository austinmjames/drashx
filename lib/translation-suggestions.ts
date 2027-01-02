import { revisionChanges, type RevisionChange } from "@/lib/revision-changes";
import { studioFootnotes, type StudioFootnote } from "@/lib/studio-document";

/** The wording a suggestion starts from (#154). Null text means the verse still reads as its base edition. */
export type TranslationWording = { edition: string; body: string | null; notes: StudioFootnote[] };
export type TranslationSuggestion = { id: number; verse: number; author: string; reason: string | null; base: TranslationWording; body: string; notes: StudioFootnote[] };

const positive = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0;
const inOrder = (notes: StudioFootnote[]) => notes.map(({ sort_order, body }) => ({ sort_order, body })).sort((a, b) => a.sort_order - b.sort_order);

export function parseTranslationWording(value: unknown): TranslationWording | null {
  const row = value as { edition?: unknown; body?: unknown; notes?: unknown } | null;
  if (!row || typeof row !== "object" || typeof row.edition !== "string" || !row.edition || (row.body !== null && typeof row.body !== "string")) return null;
  const notes = studioFootnotes(JSON.stringify(row.notes ?? null));
  return notes && { edition: row.edition, body: row.body as string | null, notes: inOrder(notes) };
}

/** Null when suggested edits are switched off or the answer cannot be trusted. */
export function parseTranslationSuggestions(value: unknown): TranslationSuggestion[] | null {
  if (!Array.isArray(value)) return null;
  const rows: TranslationSuggestion[] = [];
  for (const row of value) {
    const base = parseTranslationWording(row?.base), notes = studioFootnotes(JSON.stringify(row?.notes ?? null));
    if (!base || !notes || !positive(row.id) || !positive(row.verse) || typeof row.author !== "string" || typeof row.body !== "string" || (row.reason !== null && typeof row.reason !== "string")) return null;
    rows.push({ id: row.id, verse: row.verse, author: row.author, reason: row.reason, base, body: row.body, notes: inOrder(notes) });
  }
  return rows;
}

/** What accepting would change in the verse as shown, and whether the verse moved on since. */
export function translationChanges(row: TranslationSuggestion, now: TranslationWording, shown: string): { changes: RevisionChange[]; outdated: boolean } {
  const key = (value: TranslationWording) => JSON.stringify([value.edition, value.body, inOrder(value.notes)]);
  return { changes: revisionChanges({ body: shown, notes: now.notes }, { body: row.body, notes: row.notes }).changes, outdated: key(row.base) !== key(now) };
}
