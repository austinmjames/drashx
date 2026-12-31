import { accountReaderPrefs, parseReaderPrefsInput, withDevicePrefs, type ReaderDevice } from "@/lib/reader-prefs";
import { currentUser } from "@/lib/supabase/server";

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

/** An open tab from before phones had their own settings names no device. */
function deviceOf(request: Request): ReaderDevice | null {
  const device = new URL(request.url).searchParams.get("device");
  return device === null || device === "computer" ? "computer" : device === "phone" ? "phone" : null;
}

export async function GET(request: Request) {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return json({ error: "Sign in to load account settings." }, 401);
  const device = deviceOf(request);
  if (!device) return json({ error: "Unknown device." }, 400);

  const { data, error } = await supabase.from("profiles").select("reader_prefs")
    .eq("id", user.id).maybeSingle();
  if (error) return json({ error: "Couldn’t load account settings." }, 500);
  return json({ readerPrefs: accountReaderPrefs(data?.reader_prefs)?.[device] ?? null });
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

  const device = deviceOf(request);
  if (!device) return json({ error: "Unknown device." }, 400);
  const payload: unknown = await request.json().catch(() => null);
  const input = parseReaderPrefsInput(payload);
  if (!input) return json({ error: "Invalid reader settings." }, 400);
  // Old open tabs submit the former complete shape, without the rail colors.
  const keepCoverage = !Object.hasOwn(payload as object, "coverage");

  // A phone and a computer may save at the same moment. Write only over the
  // exact settings just read, and read again when the other device got there
  // first. The session user determines the row, and the existing profiles
  // INSERT/UPDATE RLS policies enforce ownership.
  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await supabase.from("profiles").select("reader_prefs").eq("id", user.id).maybeSingle();
    if (current.error) return json({ error: "Couldn’t load account settings." }, 500);
    const stored: unknown = current.data?.reader_prefs ?? null;
    const readerPrefs = keepCoverage
      ? { ...input, coverage: accountReaderPrefs(stored)?.[device].coverage ?? input.coverage }
      : input;
    const row = { reader_prefs: withDevicePrefs(stored, device, readerPrefs) };
    if (!current.data) {
      const { error } = await supabase.from("profiles").insert({ id: user.id, ...row });
      if (!error) return json({ readerPrefs });
      if (error.code === "23505") continue;
      return json({ error: "Couldn’t save account settings." }, 500);
    }
    const saved = await supabase.from("profiles").update(row).eq("id", user.id)
      .filter("reader_prefs", stored === null ? "is" : "eq", stored === null ? "null" : JSON.stringify(stored)).select("id");
    if (saved.error) return json({ error: "Couldn’t save account settings." }, 500);
    if (saved.data.length) return json({ readerPrefs });
  }
  return json({ error: "Couldn’t save account settings." }, 409);
}
