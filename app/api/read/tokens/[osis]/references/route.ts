import { loadWordReferences } from "@/lib/load-word-references";

export async function GET(request: Request, { params }: { params: Promise<{ osis: string }> }) {
  const { osis } = await params;
  const query = new URL(request.url).searchParams;
  const position = query.get("position") ?? "";
  const after = query.get("after") ?? "0";
  const book = query.get("book") ?? undefined;
  if (!/^[A-Za-z0-9]{1,16}\.\d{1,3}\.\d{1,3}$/.test(osis) ||
      !/^\d{1,3}$/.test(position) || !/^\d{1,15}$/.test(after) || !Number.isSafeInteger(Number(after)) ||
      (book !== undefined && !/^[a-z0-9-]{1,40}$/.test(book))) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  try {
    const results = await loadWordReferences(osis, Number(position), Number(after), book);
    return Response.json(results, { headers: { "Cache-Control": "public, max-age=120, stale-while-revalidate=600" } });
  } catch {
    return Response.json({ error: "Could not load word references." }, { status: 500 });
  }
}
