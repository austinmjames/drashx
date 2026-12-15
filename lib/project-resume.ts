import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { projectPassageHref } from "@/lib/project-passage";
import { currentReaderProjects } from "@/lib/reader-projects";
import { findCatalogBook } from "@/lib/scripture";
import { currentUser } from "@/lib/supabase/server";

export function projectResumeCookie(userId: string) {
  return `dx-project-${createHash("sha256").update(userId).digest("hex").slice(0, 16)}`;
}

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
