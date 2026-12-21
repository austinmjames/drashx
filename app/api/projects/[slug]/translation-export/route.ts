import { currentUser } from "@/lib/supabase/server";
import { loadProjectMembership } from "@/lib/project-membership";
import { exportUsfm, exportUsx, type ExchangeVerse } from "@/lib/scripture-exchange";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const url = new URL(request.url);
  const bookSlug = url.searchParams.get("book") ?? "";
  const format = url.searchParams.get("format") === "usx" ? "usx" : "usfm";
  if (!SLUG.test(slug) || !SLUG.test(bookSlug)) return Response.json({ error: "Not found" }, { status: 404 });
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return Response.json({ error: "Sign in required" }, { status: 401 });
  const project = await supabase.from("projects").select("id").eq("slug", slug).maybeSingle();
  if (project.error || !project.data) return Response.json({ error: "Not found" }, { status: 404 });
  const { membership } = await loadProjectMembership(supabase, project.data.id, user.id);
  if (!membership) return Response.json({ error: "Not found" }, { status: 404 });

  const book = await supabase.from("books").select("id,slug,title,osis_code,work_id").eq("slug", bookSlug).maybeSingle();
  if (book.error || !book.data) return Response.json({ error: "Not found" }, { status: 404 });
  const linked = await supabase.from("project_books").select("book_id").eq("project_id", project.data.id).eq("book_id", book.data.id).maybeSingle();
  if (linked.error || !linked.data) return Response.json({ error: "That book is not in this project." }, { status: 404 });

  const base = await supabase.from("work_base_translations").select("translation_id").eq("work_id", book.data.work_id).maybeSingle();
  const chapters = await supabase.from("chapters").select("id,number").eq("book_id", book.data.id).order("number");
  if (chapters.error || !chapters.data?.length) return Response.json({ error: "This book has no chapters to export." }, { status: 404 });
  const chapterIds = chapters.data.map((chapter) => chapter.id);
  const verses = await supabase.from("verses").select("id,chapter_id,number,suffix").in("chapter_id", chapterIds).order("number");
  if (verses.error || !verses.data) return Response.json({ error: "Verses could not be loaded." }, { status: 500 });
  const verseIds = verses.data.map((verse) => verse.id);
  const [projectRows, baseRows] = await Promise.all([
    supabase.from("project_verse_translations").select("verse_id,body").eq("project_id", project.data.id).in("verse_id", verseIds),
    base.data?.translation_id
      ? supabase.from("verse_translations").select("verse_id,body").eq("translation_id", base.data.translation_id).in("verse_id", verseIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (projectRows.error || baseRows.error) return Response.json({ error: "Translations could not be loaded." }, { status: 500 });
  const projectText = new Map((projectRows.data ?? []).map((row) => [row.verse_id, String(row.body ?? "")]));
  const baseText = new Map((baseRows.data ?? []).map((row) => [row.verse_id, String(row.body ?? "")]));
  const chapterNumber = new Map(chapters.data.map((chapter) => [chapter.id, chapter.number]));
  const exported: ExchangeVerse[] = [];
  for (const verse of verses.data) {
    if (verse.suffix) continue;
    const text = (projectText.get(verse.id) || baseText.get(verse.id) || "").trim();
    if (!text) continue;
    exported.push({ book: book.data.slug, chapter: chapterNumber.get(verse.chapter_id) ?? 0, verse: verse.number, text });
  }
  if (!exported.length) return Response.json({ error: "No verse translations are available to export." }, { status: 404 });
  const body = format === "usx" ? exportUsx(book.data.title, book.data.osis_code, exported) : exportUsfm(book.data.title, book.data.osis_code, exported);
  return new Response(body, {
    headers: {
      "Content-Type": format === "usx" ? "application/xml; charset=utf-8" : "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="${book.data.slug}.${format}"`,
      "Cache-Control": "no-store",
    },
  });
}
