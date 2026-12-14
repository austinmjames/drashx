"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_READER_PREFS, getReaderPrefs, subscribeReaderPrefs } from "@/lib/reader-prefs";

export function useReaderPrefs() {
  return useSyncExternalStore(subscribeReaderPrefs, getReaderPrefs, () => DEFAULT_READER_PREFS);
}
