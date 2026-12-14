import { currentLibrary } from "@/lib/library-session";
import { loadChapter } from "@/lib/scripture";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ book: string; chapter: string }> },
) {
  const { book, chapter } = await params;
  const number = Number(chapter);
  if (!Number.isInteger(number)) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  const library = await currentLibrary();
  const loaded = await loadChapter(book, number, library.bookSlugs);
  if (!loaded) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(loaded);
}
