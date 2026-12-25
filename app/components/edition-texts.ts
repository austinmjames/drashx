"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { PublicTranslationTexts } from "@/lib/public-translation-choice";

type Entry = PublicTranslationTexts | "loading" | "failed";
const store = new Map<string, Entry>(), listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const put = (key: string, entry: Entry) => { store.set(key, entry); listeners.forEach(listener => listener()); };

function load(key: string) {
  if (!key || (store.has(key) && store.get(key) !== "failed")) return;
  put(key, "loading");
  fetch(`/api/read/${key}`, { signal: AbortSignal.timeout(15000) })
    .then(response => response.ok ? response.json() as Promise<PublicTranslationTexts> : Promise.reject(new Error("Unavailable")))
    .then(texts => put(key, texts), () => put(key, "failed"));
}
const keyOf = (book: string, chapter: string, edition: string) => `${book}/${chapter}/editions/${edition}`;
/** Asks again for a chapter that failed; every verse on the page updates together. */
export const retryEditionTexts = (book: string, chapter: string, edition: string) => load(keyOf(book, chapter, edition));

/** A chapter's text in another language. Every verse on the page shares one request. */
export function useEditionTexts(book: string, chapter: string, edition: string | null): Entry | null {
  const key = edition ? keyOf(book, chapter, edition) : "";
  const entry = useSyncExternalStore(subscribe, () => store.get(key) ?? null, () => null);
  useEffect(() => { load(key); }, [key]);
  return key ? entry ?? "loading" : null;
}
