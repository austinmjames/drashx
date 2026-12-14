import { loadVerseTokens } from "@/lib/verse-tokens";

const OSIS = /^[A-Za-z0-9]+\.\d+\.\d+$/;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ osis: string }> },
) {
  const { osis } = await params;
  const id = decodeURIComponent(osis);
  if (!OSIS.test(id)) return Response.json({ error: "Not found" }, { status: 404 });
  try {
    const tokens = await loadVerseTokens(id);
    return Response.json({ tokens }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Could not load lexicon entries." }, { status: 500 });
  }
}
