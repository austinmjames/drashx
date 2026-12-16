"use server";

import { parseArticleReference, type ArticleReference } from "@/lib/article-reference";
import { commentaryReaderContext, type CommentaryRoute } from "./context";

export async function findCommentaryArticles(route: CommentaryRoute, raw: string): Promise<{
  items: (ArticleReference & { scope: string })[]; unavailable?: true;
}> {
  if (typeof raw !== "string" || raw.length > 80) return { items: [] };
  const ctx = await commentaryReaderContext(route);
  if (!ctx.access.allows("add_commentary") && !ctx.access.allows("edit_commentary")) return { items: [] };
  const value = raw.trim();
  let search = ctx.supabase.from("chapter_intro_articles").select("id,title,scope")
    .eq("project_id", ctx.project.id).order("title", { nullsFirst: false }).order("id").limit(5);
  if (value) search = search.ilike("title", `%${value.replace(/[\\%_]/g, "\\$&")}%`);
  const result = await search;
  if (result.error) return { items: [], unavailable: true };
  return { items: (result.data ?? []).flatMap(row => {
    const parsed = parseArticleReference({ articleId: row.id, label: row.title?.trim() || "Untitled article" });
    return parsed ? [{ ...parsed, scope: row.scope === "parashah" ? "Parashah" : row.scope }] : [];
  }) };
}
