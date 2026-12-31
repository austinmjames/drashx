"use client";

import { useSyncExternalStore } from "react";
import { guestDraftPrefix, guestDraftStorage, listGuestDrafts, withGuestDraftLock, type GuestDraft, type GuestPassage } from "@/lib/guest-reader-drafts";

/** What this browser holds, for every open reader and tab (AUS-292). Nothing here is sent anywhere. */
export type GuestDrafts = ReturnType<typeof listGuestDrafts>;
let current: GuestDrafts | null = null;
const listeners = new Set<() => void>();
export function rereadGuestDrafts() { current = listGuestDrafts(guestDraftStorage()); listeners.forEach(tell => tell()); }
const heard = (event: StorageEvent) => { if (!event.key || event.key.startsWith(guestDraftPrefix)) rereadGuestDrafts(); };
function subscribe(tell: () => void) {
  if (!listeners.size) { current = null; window.addEventListener("storage", heard); }
  listeners.add(tell);
  return () => { listeners.delete(tell); if (!listeners.size) window.removeEventListener("storage", heard); };
}
/** Null until the page is in the browser. */
export const useGuestDrafts = () => useSyncExternalStore(subscribe, () => current ??= listGuestDrafts(guestDraftStorage()), () => null);
/** Every change waits for other tabs and then shows everywhere. */
export type DraftFailure = Extract<GuestDrafts, { ok: false }>["reason"];
export async function changeGuestDrafts<T>(change: () => { ok: true; value: T } | { ok: false; reason: DraftFailure }, requireLock = false) {
  const result = await withGuestDraftLock(change, requireLock);
  rereadGuestDrafts();
  return result;
}

/** "Song of Songs 1:2-3". A draft keeps only the address, never a title. */
export function guestPassageLabel({ book, chapter, verse, end }: GuestPassage) {
  const title = book.split("-").map((word, index) => index && ["of", "the", "and", "to"].includes(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
  return `${title} ${chapter}:${verse}${end > verse ? `-${end}` : ""}`;
}
export const draftsHere = (drafts: readonly GuestDraft[], kind: GuestDraft["kind"], at: { book: string; chapter: number; verse: number }) =>
  drafts.filter(draft => draft.kind === kind && draft.passage.book === at.book && draft.passage.chapter === at.chapter && draft.passage.verse <= at.verse && draft.passage.end >= at.verse);
export const draftCount = (count: number) => `${count} ${count === 1 ? "draft" : "drafts"}`;

/** After Skip, only a draft written later asks again. Kept per account, with nothing about the drafts themselves but a time. */
const skipKey = "drashx:guest-import-skipped:v1";
export function importSkipped(account: string, drafts: readonly GuestDraft[]) {
  try { const saved = JSON.parse(localStorage.getItem(skipKey) ?? "null") as { account?: unknown; until?: unknown } | null; return saved?.account === account && typeof saved.until === "number" && drafts.every(draft => draft.updatedAt <= (saved.until as number)); } catch { return false; }
}
export function skipImport(account: string, drafts: readonly GuestDraft[]) {
  try { localStorage.setItem(skipKey, JSON.stringify({ account, until: Math.max(0, ...drafts.map(draft => draft.updatedAt)) })); } catch { /* It asks again next time. */ }
}
