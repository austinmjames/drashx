import { parseRankingInput } from "@/lib/text-ranking";
import { isJsonRequest, readSmallJson } from "@/lib/request-json";
import { sameOrigin } from "@/lib/same-origin";
import { currentUser } from "@/lib/supabase/server";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
type Db = NonNullable<Awaited<ReturnType<typeof currentUser>>["supabase"]>;

/** Row level security decides whether the reader can see the project at all. */
async function projectId(supabase: Db, slug: string | null): Promise<number | null | undefined> {
  if (!slug) return null;
  const { data } = await supabase.from("projects").select("id").eq("slug", slug).maybeSingle();
  return data?.id;
}

export async function GET(request: Request) {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return json({ error: "Sign in first." }, 401);
  const project = await projectId(supabase, new URL(request.url).searchParams.get("project"));
  if (project === undefined) return json({ error: "Not found" }, 404);
  const rows = supabase.from("reader_text_rankings").select("category,kind,editions").eq("user_id", user.id);
  const { data, error } = await (project === null ? rows.is("project_id", null) : rows.eq("project_id", project));
  return error ? json({ error: "Your reading order could not be loaded." }, 503) : json({ rankings: data });
}

export async function PUT(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Origin not allowed." }, 403);
  if (!isJsonRequest(request)) return json({ error: "Expected JSON." }, 415);
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return json({ error: "Sign in first." }, 401);
  const input = parseRankingInput(await readSmallJson(request, 2048).catch(() => null));
  if (!input) return json({ error: "Invalid reading order." }, 400);
  const project = await projectId(supabase, input.project);
  if (project === undefined) return json({ error: "Not found" }, 404);
  const { error } = await supabase.from("reader_text_rankings").upsert(
    { user_id: user.id, project_id: project, category: input.category, kind: input.kind, editions: input.editions, updated_at: new Date().toISOString() },
    { onConflict: "user_id,project_id,category,kind" });
  return error ? json({ error: "Your reading order could not be saved." }, 503) : json({ saved: true });
}
