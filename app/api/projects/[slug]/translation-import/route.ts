import { currentUser } from "@/lib/supabase/server";
import { loadProjectMembership } from "@/lib/project-membership";
import { projectAccessFor } from "@/lib/project-access";
import { parseExchange } from "@/lib/scripture-exchange";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_BYTES = 1_500_000;

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!SLUG.test(slug)) return Response.json({ error: "Not found" }, { status: 404 });
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return Response.json({ error: "Sign in required" }, { status: 401 });
  const project = await supabase.from("projects").select("id").eq("slug", slug).maybeSingle();
  if (project.error || !project.data) return Response.json({ error: "Not found" }, { status: 404 });
  const { membership } = await loadProjectMembership(supabase, project.data.id, user.id);
  if (!membership || !projectAccessFor(membership).allows("edit_translation")) {
    return Response.json({ error: "You cannot import translations into this project." }, { status: 403 });
  }

  const form = await request.formData();
  const file = form.get("file");
  const confirm = form.get("confirm") === "1";
  if (!(file instanceof File) || file.size < 1 || file.size > MAX_BYTES) {
    return Response.json({ error: "Choose a USFM or USX file under 1.5 MB." }, { status: 400 });
  }
  let parsed;
  try {
    parsed = parseExchange(await file.text(), file.name);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "The file could not be read." }, { status: 400 });
  }

  const books = [...new Set(parsed.verses.map((verse) => verse.book))];
  const bookRows = await supabase.from("books").select("id,slug").in("slug", books);
  const linked = await supabase.from("project_books").select("book_id").eq("project_id", project.data.id);
  if (bookRows.error || linked.error) return Response.json({ error: "Project books could not be loaded." }, { status: 500 });
  const linkedIds = new Set((linked.data ?? []).map((row) => row.book_id));
  const bookId = new Map((bookRows.data ?? []).filter((book) => linkedIds.has(book.id)).map((book) => [book.slug, book.id]));
  const chapters = bookId.size
    ? await supabase.from("chapters").select("id,book_id,number").in("book_id", [...bookId.values()])
    : { data: [], error: null };
  if (chapters.error) return Response.json({ error: "Project chapters could not be loaded." }, { status: 500 });
  const chapterId = new Map((chapters.data ?? []).map((chapter) => [`${chapter.book_id}:${chapter.number}`, chapter.id]));
  const chapterIds = (chapters.data ?? []).map((chapter) => chapter.id);
  const verses = chapterIds.length
    ? await supabase.from("verses").select("id,chapter_id,number,suffix").in("chapter_id", chapterIds)
    : { data: [], error: null };
  if (verses.error) return Response.json({ error: "Project verses could not be loaded." }, { status: 500 });
  const verseId = new Map((verses.data ?? []).filter((verse) => !verse.suffix).map((verse) => [`${verse.chapter_id}:${verse.number}`, verse.id]));

  const matched = parsed.verses.flatMap((verse) => {
    const id = bookId.get(verse.book);
    const chapter = id ? chapterId.get(`${id}:${verse.chapter}`) : undefined;
    const found = chapter ? verseId.get(`${chapter}:${verse.verse}`) : undefined;
    return found ? [{ ...verse, verseId: found }] : [];
  });
  const preview = {
    verses: parsed.verses.length,
    matched: matched.length,
    missing: parsed.verses.length - matched.length,
    sample: matched.slice(0, 3).map((verse) => `${verse.book} ${verse.chapter}:${verse.verse}`),
  };
  if (!confirm) return Response.json({ preview });

  let saved = 0;
  for (const verse of matched) {
    const result = await supabase.rpc("save_project_english", {
      p_project_id: project.data.id,
      p_book_slug: verse.book,
      p_chapter: verse.chapter,
      p_verse_id: verse.verseId,
      p_body: verse.text,
    });
    if (result.error) return Response.json({ error: "Import stopped before every matched verse was saved.", saved }, { status: 500 });
    saved += 1;
  }
  return Response.json({ saved });
}
