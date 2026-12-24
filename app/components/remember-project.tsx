"use client";

import { useEffect } from "react";
import { PROJECT_READER_SELECTION, PROJECT_RESUME_CHANGED } from "@/lib/project-passage";

/** Remember only a project this session was permitted to open, in this browser. */
export function RememberProject({ cookie, project, book, chapter, verse, end, section, continuous=false }: {
  cookie: string; project: string; book?: string; chapter?: number; verse?: number; end?:number; section?:string; continuous?: boolean;
}) {
  useEffect(() => {
    const prefix = `${cookie}=`;
    function save(value:string) {
      if(document.cookie.split("; ").includes(prefix+value))return;
      document.cookie = `${prefix}${value}; Path=/; Max-Age=15552000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
      window.dispatchEvent(new Event(PROJECT_RESUME_CHANGED));
    }
    function remember(nextBook: string, nextChapter: number, nextVerse?: number,nextEnd?:number) {
      save([project,nextBook,nextChapter,nextVerse,nextVerse&&nextEnd&&nextEnd>nextVerse?nextEnd:undefined].filter(Boolean).join("~"));
    }
    if(section)save(project+"~section~"+section);
    else if (book && chapter) remember(book, chapter, verse,end);
    else if (!document.cookie.split("; ").some(item => item.startsWith(`${prefix}${project}~`))) remember("genesis", 1);
    function onSelection(event: Event) {
      const detail = (event as CustomEvent<{ book: string; chapter: number; verse?: number }>).detail;
      if (!detail || !window.location.pathname.startsWith(`/projects/${encodeURIComponent(project)}/commentary/`))return;
      if (continuous || (book === detail.book && chapter === detail.chapter)) remember(detail.book, detail.chapter, detail.verse);
    }
    if (book && chapter) window.addEventListener(PROJECT_READER_SELECTION, onSelection);
    return () => window.removeEventListener(PROJECT_READER_SELECTION, onSelection);
  }, [book, chapter, cookie, project, verse, end, section, continuous]);
  return null;
}
