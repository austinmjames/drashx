// Claude (#185): read-only validation of one chapter's saved translation edits. GET only; writes nothing.
import { currentUser } from "@/lib/supabase/server";
import { loadProjectMembership } from "@/lib/project-membership";
import { loadChapterTranslationCheck, type ChapterCheckDb } from "@/lib/chapter-translation-validation";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const reply = (body: Record<string, unknown>, status = 200) => Response.json(body, { status, headers });

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string; book: string; chapter: string }> }) {
  const { slug, book, chapter } = await params;
  const number = Number(chapter);
  if (!/^[a-z0-9-]{1,80}$/.test(book) || !Number.isInteger(number) || number < 1 || number > 999) return reply({ error: "Choose a valid book and chapter." }, 400);
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return reply({ error: "Sign in to check this chapter." }, 401);
  try {
    const project = await supabase.from("projects").select("id").eq("slug", slug).maybeSingle();
    if (project.error) throw new Error();
    const member = project.data ? (await loadProjectMembership(supabase, project.data.id, user.id)).membership : null;
    if (!project.data || !member) return reply({ error: "Project not found." }, 404);
    const check = await loadChapterTranslationCheck(supabase as unknown as ChapterCheckDb, project.data.id, book, number);
    return check ? reply({ check }) : reply({ error: "Chapter not found." }, 404);
  } catch {
    return reply({ error: "The chapter could not be checked. Try again." }, 500);
  }
}
