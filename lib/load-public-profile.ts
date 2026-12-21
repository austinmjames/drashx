import { createClient } from "@supabase/supabase-js";
import { isPublishedProfile, type PublishedProfile } from "@/lib/public-profile";
import { supabaseEnv } from "@/lib/supabase/env";

const publicHandle = /^[a-z][a-z0-9-]{2,29}$/;

/** Reads only the consented public projection. Drafts and unpublished handles stay hidden. */
export async function loadPublishedPublicProfile(handle: string): Promise<PublishedProfile | null> {
  if (!publicHandle.test(handle)) return null;
  const { url, key, configured } = supabaseEnv();
  if (!configured) return null;
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
  const { data, error } = await db.rpc("read_public_profile", { p_handle: handle });
  if (error || !isPublishedProfile(data) || data.handle !== handle) return null;
  return data;
}
