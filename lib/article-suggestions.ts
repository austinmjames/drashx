import { inspectIntroDocument, introFootnotes, type IntroNode } from "@/lib/chapter-intro-document";
import { commentaryDocument } from "@/lib/commentary-document";
import type { RevisionChange } from "@/lib/revision-changes";

type ArticleContent = { title: string; body: string; document: IntroNode };
/** Wording someone proposed for an article (#154). */
export type ArticleSuggestion = {
  /** The discussion note it belongs to. */
  note: number;
  author: string;
  /** The article changed after this was suggested, so it can no longer be accepted. */
  outdated: boolean;
  canDecide: boolean;
  changes: RevisionChange[];
  formatting: boolean;
};
export type ArticleSuggestions = {
  /** Identifies `current`. Suggesting and accepting must hand it back. */
  seen: string;
  /** The article as it is now, read together with `seen`. */
  current: ArticleContent;
  canSuggest: boolean;
  waiting: ArticleSuggestion[];
};

function content(value: unknown): ArticleContent | null {
  const row = value as { title?: unknown; body?: unknown; document?: unknown } | null;
  if (!row || typeof row !== "object" || typeof row.body !== "string") return null;
  const document = row.document ?? commentaryDocument(row.body), read = inspectIntroDocument(JSON.stringify(document));
  return read.ok ? { title: typeof row.title === "string" ? row.title : "", body: read.body, document: read.document } : null;
}

const lines = (text: string) => text.match(/[^\n]*\n|[^\n]+$/gu) ?? [];
const MAX_LINES = 1500;
/** Only the paragraphs that differ, so a long article does not repeat itself around one changed word. */
export function changedPassages(before: string, after: string): { before: string; after: string }[] {
  const a = lines(before.endsWith("\n") || !before ? before : `${before}\n`), b = lines(after.endsWith("\n") || !after ? after : `${after}\n`);
  let start = 0, endA = a.length, endB = b.length;
  while (start < endA && start < endB && a[start] === b[start]) start++;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) { endA--; endB--; }
  const x = a.slice(start, endA), y = b.slice(start, endB), passages: { before: string; after: string }[] = [];
  let old: string[] = [], now: string[] = [];
  const flush = () => { if (old.length || now.length) passages.push({ before: old.join("").replace(/\n$/u, ""), after: now.join("").replace(/\n$/u, "") }); old = []; now = []; };
  if (x.length > MAX_LINES || y.length > MAX_LINES) { old = x; now = y; flush(); return passages; }
  const w = y.length + 1, lcs = new Uint16Array((x.length + 1) * w);
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) lcs[i * w + j] = x[i] === y[j] ? lcs[(i + 1) * w + j + 1] + 1 : Math.max(lcs[(i + 1) * w + j], lcs[i * w + j + 1]);
  for (let i = 0, j = 0; i < x.length || j < y.length;) {
    if (i < x.length && x[i] === y[j]) { flush(); i++; j++; }
    else if (j >= y.length || (i < x.length && lcs[(i + 1) * w + j] >= lcs[i * w + j + 1])) old.push(x[i++]);
    else now.push(y[j++]);
  }
  flush();
  return passages;
}

const withoutNotes = (node: IntroNode): IntroNode => node.content ? { ...node, content: node.content.filter(child => child.type !== "footnoteReference").map(withoutNotes) } : node;
const kinds = (node: IntroNode): string[] => [JSON.stringify([node.type, node.attrs ?? null, node.marks?.map(mark => mark.type) ?? null]), ...(node.content ?? []).flatMap(kinds)];
/** Footnotes sit inside an article's text, so they are compared by number beside the words. */
export function articleChanges(before: ArticleContent, after: ArticleContent): { changes: RevisionChange[]; formatting: boolean } {
  const changes: RevisionChange[] = [];
  if (before.title !== after.title) changes.push({ label: "Title", before: before.title, after: after.title });
  for (const passage of changedPassages(before.body, after.body)) changes.push({ label: "Text", ...passage });
  const old = introFootnotes(before.document), now = introFootnotes(after.document);
  for (let i = 0; i < Math.max(old.length, now.length); i++) if (old[i]?.body !== now[i]?.body) changes.push({ label: `Footnote ${i + 1}`, before: old[i]?.body ?? "", after: now[i]?.body ?? "" });
  const a = withoutNotes(before.document), b = withoutNotes(after.document);
  // When the words changed too, only the kinds of formatting used can be compared, not where each one falls.
  const used = (node: IntroNode) => JSON.stringify([...new Set(kinds(node))].filter(kind => kind !== '["paragraph",null,null]' && !/^\["text",null,(?:null|\[\])\]$/u.test(kind)).sort());
  return { changes, formatting: before.body === after.body ? JSON.stringify(a) !== JSON.stringify(b) : used(a) !== used(b) };
}

/** Null when suggested edits are switched off or the answer cannot be trusted. */
export function parseArticleSuggestions(value: unknown): ArticleSuggestions | null {
  const row = value as { current?: unknown; seen?: unknown; canSuggest?: unknown; waiting?: unknown } | null;
  const current = content(row?.current);
  if (!row || !current || typeof row.seen !== "string" || typeof row.canSuggest !== "boolean" || !Array.isArray(row.waiting)) return null;
  const waiting: ArticleSuggestion[] = [];
  for (const item of row.waiting) {
    const proposed = content(item?.content);
    if (!proposed || !Number.isSafeInteger(item.note) || item.note < 1 || typeof item.author !== "string" || typeof item.outdated !== "boolean" || typeof item.canDecide !== "boolean") return null;
    waiting.push({ note: item.note, author: item.author, outdated: item.outdated, canDecide: item.canDecide, ...articleChanges(current, proposed) });
  }
  return { seen: row.seen, current, canSuggest: row.canSuggest, waiting };
}
