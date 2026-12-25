import { displayExportBook } from "@/lib/export-book-picker";
import { loadAccountShell } from "@/lib/account-shell";
import { languageName } from "@/lib/language-availability";
import { loadExportData, loadExportProject } from "@/lib/project-export-data";
import { defaultsForExport } from "@/lib/project-export-options";
import { projectLanguageTag, readLanguageVerses } from "@/lib/project-languages";
import { ExchangeWriteError, writeScriptureExchange } from "@/lib/scripture-exchange";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const reply = (error: string, status: number) => new Response(error, { status, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });

/** One book of a project translation, as USFM. The database decides who may read it. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string; tag: string; book: string }> }) {
  const { slug, tag: value, book: name } = await params, tag = projectLanguageTag(value);
  const access = tag ? await loadExportProject(slug) : null;
  if (access?.kind === "auth") return reply("Sign in to download this book.", 401);
  const naming = (await loadAccountShell()).readerNaming, found = access?.kind === "ok" ? access.books.find(item => item.slug === name) : undefined;
  if (!tag || access?.kind !== "ok" || !found) return reply("Not found.", 404);
  const verses = await readLanguageVerses(access.supabase, access.project.id, tag, found.id);
  if (!verses) return reply("Not found.", 404);
  if (!verses.length) return reply("No verses in this book are translated yet.", 422);
  try {
    const book = { ...found, title: displayExportBook(found, naming) };
    const options = { ...defaultsForExport(access.project.title, [book.id]), original: false, translation: true, commentary: false, annotatedOnly: false, front: false, back: false };
    const project = await loadExportData(access.supabase, access.project, [book], options, access.numbering, new Map(verses.map(verse => [verse.verseId, verse.body])));
    const file = writeScriptureExchange(project.chapters.filter(chapter => chapter.verses.some(verse => verse.translation.trim())), "usfm", `${project.title} (${languageName(tag)})`);
    return new Response(file.text, { headers: { ...headers, "Content-Type": "text/plain; charset=utf-8", "Content-Disposition": `attachment; filename="${slug.replace(/[^a-z0-9-]/giu, "").slice(0, 120) || "drashx"}-${tag}-${file.code.toLowerCase()}.usfm"` } });
  } catch (error) {
    return error instanceof ExchangeWriteError ? reply(error.message, 422) : reply("The download could not be built. Try again later.", 500);
  }
}
