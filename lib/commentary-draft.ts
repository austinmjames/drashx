import { isTagList } from "./entry-tags";

/** Tab-local draft storage. Authorization is still decided by the server editor. */
export type CommentaryDraftScope = {
  accountId: string;
  projectId: number;
  verseId: number;
  entryId: number | null;
};

type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type CommentaryDraft = {
  /** Revision of the server values from which this edit began. */
  baseline: string;
  title: string;
  document: unknown;
  style: string;
  end: string;
  footnotes: unknown[];
  /** Only when the tags were changed. */
  tags?: string[];
  /** A create request was sent but no definitive outcome was received. */
  saveUnconfirmed?: true;
};

const prefix = "drashx:commentary-draft:v1:";
export const articleDraftPrefix="drashx:article-draft:v1:";
export const translationDraftPrefix="drashx:translation-draft:v1:";
export const sectionTranslationDraftPrefix="drashx:section-translation-draft:v1:";
const maxBytes = 160_000;
const maxAge = 24 * 60 * 60 * 1000;
const positiveId = (value: number) => Number.isSafeInteger(value) && value > 0;
const bytes = (text: string) => new TextEncoder().encode(text).byteLength;

function scopedKey(scope: CommentaryDraftScope): string | null {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(scope.accountId) ||
    !positiveId(scope.projectId) || !positiveId(scope.verseId) ||
    (scope.entryId !== null && !positiveId(scope.entryId))) return null;
  return prefix + [scope.accountId.toLowerCase(), scope.projectId, scope.verseId, scope.entryId ?? "new"].join(":");
}

function isDraft(value: unknown): value is CommentaryDraft {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  const doc = row.document as Record<string, unknown> | undefined;
  return typeof row.baseline === "string" && /^[a-z0-9-]{1,128}$/i.test(row.baseline) &&
    typeof row.title === "string" && row.title.length <= 200 &&
    typeof row.style === "string" && /^[a-z-]{1,32}$/.test(row.style) &&
    typeof row.end === "string" && /^\d{0,4}$/.test(row.end) &&
    (row.tags === undefined || isTagList(row.tags)) &&
    (row.saveUnconfirmed === undefined || row.saveUnconfirmed === true) &&
    Array.isArray(row.footnotes) && row.footnotes.length <= 100 &&
    doc?.type === "doc" && Array.isArray(doc.content);
}

export function keepCommentaryDraft(storage: DraftStorage, scope: CommentaryDraftScope, draft: CommentaryDraft, now = Date.now()): boolean {
  const key = scopedKey(scope);
  if (!key || !isDraft(draft) || (scope.entryId !== null && draft.saveUnconfirmed) || !Number.isFinite(now) || now <= 0) return false;
  try {
    const encoded = JSON.stringify({ updatedAt: now, draft });
    if (bytes(encoded) > maxBytes) return false;
    storage.setItem(key, encoded);
    return true;
  } catch { return false; }
}

export function discardCommentaryDraft(storage: DraftStorage, scope: CommentaryDraftScope): void {
  const key = scopedKey(scope);
  if (!key) return;
  try { storage.removeItem(key); } catch { /* Private mode or unavailable storage. */ }
}

export function recoverCommentaryDraft(storage: DraftStorage, scope: CommentaryDraftScope, now = Date.now()): CommentaryDraft | null {
  const key = scopedKey(scope);
  if (!key || !Number.isFinite(now)) return null;
  try {
    const stored = storage.getItem(key);
    if (!stored) return null;
    if (bytes(stored) <= maxBytes) {
      const value = JSON.parse(stored);
      if (typeof value?.updatedAt === "number" && value.updatedAt > 0 && value.updatedAt <= now &&
        now - value.updatedAt <= maxAge && isDraft(value.draft) && (scope.entryId === null || !value.draft.saveUnconfirmed)) return value.draft;
    }
  } catch { /* Bad data or unavailable storage never blocks opening a clean editor. */ }
  discardCommentaryDraft(storage, scope);
  return null;
}

let signingOut = false;

/** Storage access itself can throw before the browser allows a get or set. */
export function commentaryDraftStorage(): Storage | null {
  try { return typeof window === "undefined" || signingOut ? null : window.sessionStorage; }
  catch { return null; }
}

export function clearCommentaryDrafts(storage: Pick<Storage, "length" | "key" | "removeItem"> | null): void {
  if (!storage) return;
  try {
    const keys = Array.from({ length: storage.length }, (_,index) => storage.key(index));
    for (const key of keys) if (key?.startsWith(prefix)||key?.startsWith(articleDraftPrefix)||key?.startsWith(translationDraftPrefix)||key?.startsWith(sectionTranslationDraftPrefix)) storage.removeItem(key);
  } catch { /* Logging out does not depend on local storage. */ }
}

export function clearCommentaryDraftsOnSignOut(): void {
  const storage = commentaryDraftStorage();
  signingOut = true; // A final pagehide listener must not rewrite a cleared draft.
  clearCommentaryDrafts(storage);
}
