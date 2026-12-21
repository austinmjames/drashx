import { currentUser } from "@/lib/supabase/server";
import { loadProjectMembership } from "@/lib/project-membership";
import { translationMemoryMatches, type TranslationMemoryCandidate } from "@/lib/translation-memory";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function first(value: unknown): Record<string, unknown> | null {
  const row = Array.isArray(value) ? value[0] : value;
  return row && typeof row === "object" ? row as Record<string, unknown> : null;
}

function languageOf(verse: unknown): string {
  const chapter = first(first(verse)?.chapters);
  const book = first(chapter?.books);
  const work = first(book?.works);
  return typeof work?.language_code === "string" ? work.language_code : "";
}

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const verseId = Number(new URL(request.url).searchParams.get("verse"));
  if (!SLUG.test(slug) || !Number.isSafeInteger(verseId) || verseId < 1) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return Response.json({ error: "Sign in required" }, { status: 401 });
  const project = await supabase.from("projects").select("id").eq("slug", slug).maybeSingle();
  if (project.error || !project.data) return Response.json({ error: "Not found" }, { status: 404 });
  const { membership } = await loadProjectMembership(supabase, project.data.id, user.id);
  if (!membership) return Response.json({ error: "Not found" }, { status: 404 });

  const current = await supabase.from("verses")
    .select("id,osis_id,original_text,chapters!inner(books!inner(works!inner(language_code)))")
    .eq("id", verseId).maybeSingle();
  if (current.error || !current.data) return Response.json({ error: "Not found" }, { status: 404 });
  const language = languageOf(current.data);
  const source = String(current.data.original_text ?? "");

  const edited = await supabase.from("project_verse_translations")
    .select("verse_id,body,verses!inner(osis_id,original_text,chapters!inner(books!inner(works!inner(language_code))))")
    .eq("project_id", project.data.id)
    .eq("is_edited", true)
    .neq("verse_id", verseId)
    .limit(400);
  if (edited.error) return Response.json({ error: "Translation memory could not be loaded." }, { status: 500 });

  const candidates: TranslationMemoryCandidate[] = (edited.data ?? []).flatMap((row) => {
    const verse = first(row.verses);
    if (!verse || typeof row.body !== "string") return [];
    return [{
      verseId: Number(row.verse_id),
      osisId: String(verse.osis_id ?? ""),
      source: String(verse.original_text ?? ""),
      language: languageOf(verse),
      translation: row.body,
    }];
  });

  return Response.json({
    matches: translationMemoryMatches(source, language, verseId, candidates),
  }, { headers: { "Cache-Control": "no-store" } });
}
