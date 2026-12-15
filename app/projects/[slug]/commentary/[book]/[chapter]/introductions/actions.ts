"use server";

import { revalidatePath } from "next/cache";
import { normalizeIntroDocument } from "@/lib/chapter-intro-document";
import { commentaryContext, commentaryHref, type CommentaryRoute } from "../context";
import { introHref, getIntro } from "./data";

function idOf(value: FormDataEntryValue | null) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export async function saveIntro(route: CommentaryRoute, existing: number | null, input: FormData) {
  const ctx = await commentaryContext(route);
  if (!ctx.canEdit) return { error: "Only project editors can change articles." };
  const title = String(input.get("title") ?? "").trim();
  const parsed = normalizeIntroDocument(String(input.get("document") ?? ""));
  if (!parsed || title.length > 200) return { error: "Enter article text up to 20,000 characters and an optional title up to 200." };
  const table = ctx.supabase.from("chapter_intro_articles");
  const values = { title: title || null, body: parsed.body, body_doc: parsed.document };
  const row = existing
    ? await table.update(values).eq("project_id", ctx.project.id).eq("chapter_id", ctx.chapter.id).eq("id", existing).select("id").maybeSingle()
    : await table.insert({ ...values, project_id: ctx.project.id, chapter_id: ctx.chapter.id }).select("id").single();
  if (row.error || !row.data) return { error: "The article could not be saved." };
  revalidatePath(commentaryHref(route));
  revalidatePath(introHref(route, row.data.id));
  return { href: introHref(route, row.data.id) };
}

export async function deleteIntro(route: CommentaryRoute, id: number) {
  const ctx = await commentaryContext(route);
  if (!ctx.canEdit) return { error: "Only project editors can delete articles." };
  const result = await ctx.supabase.from("chapter_intro_articles").delete().eq("id", id)
    .eq("project_id", ctx.project.id).eq("chapter_id", ctx.chapter.id).select("id").maybeSingle();
  if (result.error || !result.data) return { error: "The article could not be deleted." };
  revalidatePath(commentaryHref(route));
  return { href: commentaryHref(route) + "#chapter-introductions" };
}

export async function addIntroNote(route: CommentaryRoute, id: number, input: FormData) {
  const ctx = await commentaryContext(route);
  const article = await getIntro(ctx, id);
  if (article.error || !article.data) return { error: "This article is unavailable." };
  const body = String(input.get("body") ?? "").trim();
  const quote = String(input.get("quote") ?? "").trim();
  const parent = idOf(input.get("parent"));
  if (!body || body.length > 4000 || quote.length > 400 || (quote && parent)) return { error: "Check your note and try again." };
  if (parent) {
    const root = await ctx.supabase.from("chapter_intro_notes").select("id")
      .eq("article_id", id).eq("id", parent).is("parent_id", null).maybeSingle();
    if (root.error || !root.data) return { error: "That note is no longer available." };
  }
  const result = await ctx.supabase.from("chapter_intro_notes")
    .insert({ article_id: id, parent_id: parent, quote: quote || null, body });
  if (result.error) return { error: "Your note could not be saved." };
  revalidatePath(introHref(route, id));
  return { href: introHref(route, id) };
}
