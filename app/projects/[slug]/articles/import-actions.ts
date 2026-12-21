"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { commentaryDocument } from "@/lib/commentary-document";
import { importDocxManuscript } from "@/lib/docx-manuscript";
import { projectArticlesHref } from "@/lib/article-manager";
import { managerContext } from "./manager-data";

export async function importWordManuscript(slug: string, formData: FormData) {
  const path = projectArticlesHref(slug);
  const ctx = await managerContext(slug);
  if (!ctx.canEdit) redirect(`${path}?importError=forbidden`);
  const file = formData.get("manuscript");
  if (!(file instanceof File) || !file.name.toLowerCase().endsWith(".docx")) redirect(`${path}?importError=file`);
  const articles = importDocxManuscript(Buffer.from(await file.arrayBuffer()));
  if (!articles?.length) redirect(`${path}?importError=parse`);

  const existing = await ctx.supabase.from("chapter_intro_articles").select("position").eq("project_id", ctx.project.id).eq("scope", "project").order("position", { ascending: false }).limit(1);
  let position = (existing.data?.[0]?.position ?? -1) + 1;
  for (const article of articles) {
    const inserted = await ctx.supabase.from("chapter_intro_articles").insert({
      project_id: ctx.project.id,
      scope: "project",
      title: article.title.slice(0, 200),
      body: article.body,
      body_doc: commentaryDocument(article.body),
      position,
    }).select("id").maybeSingle();
    if (inserted.error || !inserted.data) redirect(`${path}?importError=save`);
    position += 1;
  }
  revalidatePath(path);
  redirect(`${path}?imported=${articles.length}`);
}
