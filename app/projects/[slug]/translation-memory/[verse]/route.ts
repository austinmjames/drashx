// #189: earlier wording from this project for a verse being translated. GET only; writes nothing.
import { currentUser } from "@/lib/supabase/server";
import { loadProjectMembership } from "@/lib/project-membership";
import { projectAccessFor } from "@/lib/project-access";
import { readProjectVerseNumbering } from "@/lib/project-verse-numbering";
import { rankTranslationMatches, type MemorySource } from "@/lib/translation-memory";
import { projectVerseLabel } from "@/lib/verse-numbering";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const reply = (body: Record<string, unknown>, status = 200) => Response.json(body, { status, headers });

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string; verse: string }> }) {
  const { slug, verse } = await params, id = Number(verse);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !/^\d{1,12}$/.test(verse) || id < 1) return reply({ error: "Verse not found." }, 404);
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return reply({ error: "Sign in to see earlier wording." }, 401);
  const project = await supabase.from("projects").select("id").eq("slug", slug).maybeSingle();
  const member = project.data ? (await loadProjectMembership(supabase, project.data.id, user.id)).membership : null;
  if (!project.data || !member || !projectAccessFor(member).allows("edit_translation")) return reply({ error: "Project not found." }, 404);
  const [found, numbering] = await Promise.all([
    supabase.rpc("translation_matches", { p_project: project.data.id, p_verse: id }),
    readProjectVerseNumbering(supabase, project.data.id).catch(() => null),
  ]);
  // Before the migration is applied there is simply nothing to suggest.
  if (found.error?.code === "PGRST202") return reply({ matches: [] });
  const data = found.data as { source: { text: string; language: string } | null; verses: MemorySource[] } | null;
  if (found.error || !data || !numbering) return reply({ error: "Earlier wording could not be loaded." }, 500);
  return reply({ matches: data.source ? rankTranslationMatches(data.source, data.verses,
    row => `${row.title} ${projectVerseLabel(numbering.value, row.osis.split(".")[0], { chapter: row.chapter, verse: row.number })}`) : [] });
}
