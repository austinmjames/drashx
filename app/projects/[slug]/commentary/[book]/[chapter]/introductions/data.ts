import "server-only";
import type { IntroNode } from "@/lib/chapter-intro-document";
import { commentaryContext, commentaryHref, type CommentaryRoute } from "../context";

export const introHref = (route: CommentaryRoute, id: number | "new") => commentaryHref(route) + "/introductions/" + id;
export type Article = { id: number; title: string | null; body: string; body_doc: IntroNode | null };
export type Note = { id: number; parent_id: number | null; author_id: string | null; quote: string | null; body: string; created_at: string };
type DB = Awaited<ReturnType<typeof commentaryContext>>["supabase"];

export async function introList(db: DB, project: number, chapter: number) {
  return db.from("chapter_intro_articles").select("id,title").eq("project_id", project).eq("chapter_id", chapter).order("id");
}

export async function getIntro(ctx: Awaited<ReturnType<typeof commentaryContext>>, id: number) {
  return ctx.supabase.from("chapter_intro_articles").select("id,title,body,body_doc")
    .eq("id", id).eq("project_id", ctx.project.id).eq("chapter_id", ctx.chapter.id)
    .maybeSingle().returns<Article | null>();
}

export function legacyIntroFallback(code?: string) {
  return ["42P01", "PGRST205"].includes(code ?? "");
}
