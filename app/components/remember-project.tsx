"use client";

import { useEffect } from "react";
import { PROJECT_READER_SELECTION } from "@/lib/project-passage";

/** Remember only a project this session was permitted to open, in this browser. */
export function RememberProject({ cookie, project, book, chapter, verse, continuous=false }: {
  cookie: string; project: string; book?: string; chapter?: number; verse?: number; continuous?: boolean;
}) {
  useEffect(() => {
    const prefix = `${cookie}=`;
    function remember(nextBook: string, nextChapter: number, nextVerse?: number) {
      const value = [project, nextBook, nextChapter, nextVerse].filter(Boolean).join("~");
      document.cookie = `${prefix}${value}; Path=/; Max-Age=15552000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    }
    if (book && chapter) remember(book, chapter, verse);
    else if (!document.cookie.split("; ").some(item => item.startsWith(`${prefix}${project}~`))) remember("genesis", 1);
    function onSelection(event: Event) {
      const detail = (event as CustomEvent<{ book: string; chapter: number; verse?: number }>).detail;
      if (continuous || (book === detail.book && chapter === detail.chapter)) remember(detail.book, detail.chapter, detail.verse);
    }
    if (book && chapter) window.addEventListener(PROJECT_READER_SELECTION, onSelection);
    return () => window.removeEventListener(PROJECT_READER_SELECTION, onSelection);
  }, [book, chapter, cookie, project, verse, continuous]);
  return null;
}
