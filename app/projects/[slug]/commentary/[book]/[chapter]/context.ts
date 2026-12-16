import "server-only";
import { notFound, redirect } from "next/navigation";
import { projectAccessFor } from "@/lib/project-access";
import { loadProjectMembership } from "@/lib/project-membership";
import { findCatalogBook } from "@/lib/scripture";
import { currentUser } from "@/lib/supabase/server";

export type CommentaryRoute = { slug: string; book: string; chapter: string };
export const commentaryHref = ({ slug, book, chapter }: CommentaryRoute) =>
  `/projects/${encodeURIComponent(slug)}/commentary/${encodeURIComponent(book)}/${encodeURIComponent(chapter)}`;

export async function commentaryReaderContext(params: CommentaryRoute) {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect(`/login?next=${encodeURIComponent(commentaryHref(params))}`);
  const catalog = findCatalogBook(params.book);
  const number = Number(params.chapter);
  if (!catalog || !catalog.chapters.includes(number)) notFound();
  const { data: project } = await supabase.from("projects").select("id,title")
    .eq("slug", params.slug).maybeSingle();
  if (!project) notFound();
  const [{ membership }, { data: book }] = await Promise.all([
    loadProjectMembership(supabase, project.id, user.id),
    supabase.from("books").select("id,work_id").eq("osis_code", catalog.osis).maybeSingle(),
  ]);
  if (!membership) notFound();
  const access = projectAccessFor(membership);
  const chapter = book ? (await supabase.from("chapters").select("id")
    .eq("book_id", book.id).eq("number", number).maybeSingle()).data : null;
  return { supabase, user, project, book, chapter, catalog, number, access, isOwner: membership.role === "owner", canEdit: access.canEditProject };
}

/** Editing requires a stored source verse as well as project membership. */
export async function commentaryContext(params: CommentaryRoute) {
  const ctx = await commentaryReaderContext(params);
  if (!ctx.book || !ctx.chapter) notFound();
  return { ...ctx, book: ctx.book, chapter: ctx.chapter };
}
