import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { parseReaderPosition, readerPositionHref } from "@/lib/reader-resume";
import { projectPassageHref } from "@/lib/project-passage";
import { currentReaderProjects } from "@/lib/reader-projects";
import { findCatalogBook } from "@/lib/scripture";
import { currentUser } from "@/lib/supabase/server";

export function projectResumeCookie(userId: string) {
  return `dx-project-${createHash("sha256").update(userId).digest("hex").slice(0, 16)}`;
}

/** Cookie-backed project only. A missing cookie is not treated as a selection. */
export const currentSelectedProjectSlug = cache(async () => {
  const [{ user }, projects] = await Promise.all([currentUser(), currentReaderProjects()]);
  if (!user || !projects.length) return null;
  const raw = (await cookies()).get(projectResumeCookie(user.id))?.value ?? "";
  const match = /^([a-z0-9-]{1,64})~/.exec(raw);
  return match && projects.some(project => project.slug === match[1]) ? match[1] : null;
});

export const currentProjectResume = cache(async () => {
  const [{ user }, projects] = await Promise.all([currentUser(), currentReaderProjects()]);
  if (!user || !projects.length) return null;
  const raw = (await cookies()).get(projectResumeCookie(user.id))?.value ?? "";
  const match = /^([a-z0-9-]{1,64})~([a-z0-9-]{1,64})~([1-9]\d{0,3})(?:~([1-9]\d{0,3}))?$/.exec(raw);
  const authorized = match ? projects.find(p => p.slug === match[1]) : undefined;
  const project = authorized ?? projects[0];
  if (authorized && match) {
    const book = findCatalogBook(match[2]);
    const chapter = Number(match[3]);
    if (book?.chapters.includes(chapter)) {
      return { project, href: projectPassageHref(project.slug, book.slug, chapter, match[4] ? Number(match[4]) : undefined) };
    }
  }
  return { project, href: projectPassageHref(project.slug, "genesis", 1) };
});

export function readerResumeCookie(userId: string) {
  return projectResumeCookie(userId).replace("dx-project-", "dx-reader-");
}

export const currentReaderResumeHref = cache(async () => {
  const { user } = await currentUser();
  if (!user) return null;
  const position = parseReaderPosition((await cookies()).get(readerResumeCookie(user.id))?.value ?? "");
  if (position && findCatalogBook(position.book)?.chapters.includes(position.chapter)) {
    if (!position.project || (await currentReaderProjects()).some(project => project.slug === position.project)) {
      return readerPositionHref(position);
    }
  }
  const fallback = await currentProjectResume();
  if (fallback) {
    const url = new URL(fallback.href, "https://drashx.com");
    const v = url.searchParams.get("v");
    return `${url.pathname}?resume=${v ?? "0"}`;
  }
  return "/read/genesis/1?resume=0";
});
