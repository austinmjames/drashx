import { normalizeStudioDocument, studioFootnotes } from "@/lib/studio-document";

/** One stored version of an entry, as `private.project_entry_content` writes it. */
export type EntryContent = { title?: string | null; body?: string; document?: unknown; style?: string; end?: number | null; notes?: unknown; edition?: string };
export type RevisionChange = { label: string; before: string; after: string };
export type RevisionChanges = { changes: RevisionChange[]; /** Something other than the words differs: formatting, style or the passage covered. */ formatting: boolean };

/** Footnote markers read as [1] here, where nothing is linked. */
const readable = (text: string) => text.replace(/\{\{fn:(\d+)\}\}/gu, "[$1]");
const notesOf = (content: EntryContent) => new Map((studioFootnotes(JSON.stringify(content.notes ?? [])) ?? []).map(note => [note.sort_order, note.body]));
// Key order differs between stored and rebuilt documents, so compare the normalized form.
const shape = (content: EntryContent, words: boolean) => {
  const document = content.document ? normalizeStudioDocument(JSON.stringify(content.document))?.document ?? content.document : null;
  // When the words changed too, only the kinds of formatting used can be compared, not where each one falls.
  const used = words ? document : [...new Set(JSON.stringify(document ?? null).match(/"type":"(?!text"|doc"|paragraph")[^"]+"|"dir":"[^"]+"/gu) ?? [])].sort();
  return JSON.stringify([used, content.style ?? null, content.end ?? null, content.edition ?? null]);
};

/** What differs between an earlier version and the current one, in the order a person reads an entry. */
export function revisionChanges(before: EntryContent, after: EntryContent): RevisionChanges {
  const changes: RevisionChange[] = [];
  const add = (label: string, old: string, now: string) => { if (old !== now) changes.push({ label, before: old, after: now }); };
  add("Title", before.title ?? "", after.title ?? "");
  add("Text", readable(before.body ?? ""), readable(after.body ?? ""));
  const old = notesOf(before), now = notesOf(after);
  for (const number of [...new Set([...old.keys(), ...now.keys()])].sort((a, b) => a - b)) add(`Footnote ${number}`, old.get(number) ?? "", now.get(number) ?? "");
  const words = (before.body ?? "") === (after.body ?? "");
  return { changes, formatting: shape(before, words) !== shape(after, words) };
}
