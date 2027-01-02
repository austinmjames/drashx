import { normalizeStudioDocument, studioFootnotes, type StudioFootnote } from "@/lib/studio-document";
import { revisionChanges, type EntryContent, type RevisionChange } from "@/lib/revision-changes";

/** Wording someone proposed for another member's note (#154), as `public.commentary_suggestions` returns it. */
export type CommentarySuggestion = {
  /** The reply it belongs to; deleting that reply withdraws the suggestion. */
  reply: number;
  entry: number;
  author: string;
  createdAt: string;
  /** Identifies the note as it is now. Accepting must hand it back. */
  seen: string;
  /** The note changed after this was suggested, so it can no longer be accepted. */
  outdated: boolean;
  canDecide: boolean;
  changes: RevisionChange[];
  formatting: boolean;
};

const positive = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0;
const isContent = (value: unknown): value is EntryContent => Boolean(value) && typeof value === "object" && typeof (value as EntryContent).body === "string";

/** Null when suggested edits are switched off or the answer cannot be trusted. */
export function parseCommentarySuggestions(value: unknown): CommentarySuggestion[] | null {
  if (!Array.isArray(value)) return null;
  const rows: CommentarySuggestion[] = [];
  for (const row of value) {
    if (!row || !positive(row.reply) || !positive(row.entry) || typeof row.author !== "string" || typeof row.seen !== "string" || typeof row.createdAt !== "string"
      || typeof row.outdated !== "boolean" || typeof row.canDecide !== "boolean" || !isContent(row.content) || !isContent(row.current)) return null;
    rows.push({ reply: row.reply, entry: row.entry, author: row.author, createdAt: row.createdAt, seen: row.seen, outdated: row.outdated, canDecide: row.canDecide, ...revisionChanges(row.current, row.content) });
  }
  return rows;
}

export type SuggestionStart = { suggestion: { seen: string }; title?: string; style?: string; endId: number | null; document: NonNullable<ReturnType<typeof normalizeStudioDocument>>["document"]; footnotes: StudioFootnote[] };

/** The note as it is now, ready for the editor. */
export function suggestionStart(value: unknown, plain: (body: string) => SuggestionStart["document"]): SuggestionStart | null {
  const row = value as { content?: unknown; seen?: unknown } | null;
  if (!row || typeof row.seen !== "string" || !isContent(row.content)) return null;
  const { content } = row, footnotes = studioFootnotes(JSON.stringify(content.notes ?? []));
  if (!footnotes) return null;
  const document = content.document ? normalizeStudioDocument(JSON.stringify(content.document))?.document : plain(content.body ?? "");
  return document ? { suggestion: { seen: row.seen }, title: content.title ?? undefined, style: content.style, endId: positive(content.end) ? content.end : null, document, footnotes } : null;
}
