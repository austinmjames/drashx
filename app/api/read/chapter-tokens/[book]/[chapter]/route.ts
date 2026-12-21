import { loadChapterTokens } from "@/lib/verse-tokens";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ book: string; chapter: string }> },
) {
  const { book, chapter } = await params;
  const number = Number(chapter);
  if (!/^[A-Za-z0-9-]+$/.test(book) || !/^[1-9]\d{0,2}$/.test(chapter)) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  try {
    const verses = await loadChapterTokens(decodeURIComponent(book), number);
    return Response.json({ verses }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Could not load lexicon entries." }, { status: 500 });
  }
}
