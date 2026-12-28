import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { parseReaderPosition, readerPositionHref } from "@/lib/reader-resume";
import { projectPassageHref, parseProjectResumePosition, projectResumePositionHref, workspaceProjectCookieName } from "@/lib/project-passage";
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
  const position=parseProjectResumePosition(raw);
  const authorized=position?projects.find(p=>p.slug===position.project):undefined;
  const project=authorized??projects[0];
  if(authorized&&position) {
    if("section" in position)return {project,href:projectResumePositionHref(position)};
    const book=findCatalogBook(position.book);
    if(book?.chapters.includes(position.chapter))return {project,href:projectResumePositionHref({...position,book:book.slug})};
  }
  return { project, href: project.sectionStartHref??projectPassageHref(project.slug, "genesis", 1) };
});

/** Request-time current work context: the selected workspace, not the last reader verse.
 * Never accept the client hint unless the current user is still a project member. */
export const currentWorkspaceProject = cache(async () => {
  const [{user}, projects] = await Promise.all([currentUser(), currentReaderProjects()]);
  if (!user || !projects.length) return null;
  const selected = (await cookies()).get(workspaceProjectCookieName(projectResumeCookie(user.id)))?.value;
  return projects.find(project => project.slug === selected) ?? (await currentProjectResume())?.project ?? null;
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
    if(url.pathname.includes("/sections/"))return url.pathname;
    const v = url.searchParams.get("v")?.split("-")[0];
    return `${url.pathname}?resume=${v ?? "0"}`;
  }
  return "/read/genesis/1?resume=0";
});
