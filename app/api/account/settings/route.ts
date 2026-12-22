import { parseReaderPrefsInput, readerPrefsFromStored } from "@/lib/reader-prefs";
import { currentUser } from "@/lib/supabase/server";

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET() {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return json({ error: "Sign in to load account settings." }, 401);

  const { data, error } = await supabase.from("profiles").select("reader_prefs")
    .eq("id", user.id).maybeSingle();
  if (error) return json({ error: "Couldn’t load account settings." }, 500);
  return json({ readerPrefs: readerPrefsFromStored(data?.reader_prefs) });
}

export async function PUT(request: Request) {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return json({ error: "Sign in to save account settings." }, 401);

  // Cookie-authenticated browser writes must come from the site itself.
  const fetchSite = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  const requestUrl = new URL(request.url);
  // With a custom Next listen hostname the internal URL may use that
  // hostname, while Host names the actual origin that received the request.
  const host = request.headers.get("host") ?? requestUrl.host;
  const protocol = request.headers.get("x-forwarded-proto") === "https" ? "https:" : requestUrl.protocol;
  if ((fetchSite && fetchSite !== "same-origin" && fetchSite !== "none")
    || (origin && origin !== `${protocol}//${host}`)) {
    return json({ error: "Origin not allowed." }, 403);
  }

  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") return json({ error: "Expected JSON." }, 415);

  const payload: unknown = await request.json().catch(() => null);
  let readerPrefs = parseReaderPrefsInput(payload);
  if (!readerPrefs) return json({ error: "Invalid reader settings." }, 400);
  // Old open tabs submit the former complete shape. Preserve any saved rail
  // preferences rather than resetting them to default on a legacy write.
  if(payload&&typeof payload==="object"&&!Object.hasOwn(payload,"coverage")){
    const current=await supabase.from("profiles").select("reader_prefs").eq("id",user.id).maybeSingle();
    if(current.error)return json({error:"Couldn’t load account settings."},500);
    readerPrefs={...readerPrefs,coverage:readerPrefsFromStored(current.data?.reader_prefs)?.coverage??readerPrefs.coverage};
  }

  // Only send these two columns. The session user determines the row, and
  // the existing profiles INSERT/UPDATE RLS policies enforce ownership.
  const { error } = await supabase.from("profiles").upsert(
    { id: user.id, reader_prefs: readerPrefs },
    { onConflict: "id", defaultToNull: false },
  );
  if (error) return json({ error: "Couldn’t save account settings." }, 500);
  return json({ readerPrefs });
}
