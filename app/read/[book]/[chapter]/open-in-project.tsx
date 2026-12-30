"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { projectPassageHref } from "@/lib/project-passage";
import { fragmentVerse } from "@/lib/verse-link";

/** Moves someone with a project open to the same passage there. A redirect from the server cannot do this for
 *  /read/jeremiah/17#verse-number-8, because only the browser knows which verse was asked for (#823). */
export function OpenInProject({ project, book, chapter }: { project: string; book: string; chapter: number }) {
  const router = useRouter();
  useEffect(() => { router.replace(projectPassageHref(project, book, chapter, fragmentVerse(window.location.hash))); }, [router, project, book, chapter]);
  return null;
}
