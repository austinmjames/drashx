"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadPublishChoice } from "@/lib/profile-publish-choice-data";
import { currentUser } from "@/lib/supabase/server";

/** Remembers "Keep private". Nothing about the profile changes. */
export async function keepProfilePrivate(version: number): Promise<boolean> {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return false;
  const saved = await supabase.rpc("answer_my_profile_publish_prompt", { p_version: version, p_choice: "private" });
  return !saved.error && saved.data === true;
}

/** Publishes exactly what the question listed, and nothing if any of it changed since. The database checks consent again. */
export async function publishProfileFromChoice(token: string): Promise<false> {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect("/login?next=/profile/view");
  const loaded = await loadPublishChoice(supabase, user.id);
  if (!loaded || token !== loaded.choice.token) return false;
  const { choice, revision, privacyVersion } = loaded, table = supabase.from("public_profile_drafts");
  const fields = { public_name: choice.name, handle: choice.handle, published: true, search_discoverable: true, publication_consent_at: new Date().toISOString(), publication_privacy_version: privacyVersion };
  const write = revision === "new" ? table.insert({ ...fields, user_id: user.id }) : table.update(fields).eq("user_id", user.id).eq("updated_at", revision).eq("published", false);
  const saved = await write.select("user_id").maybeSingle();
  if (saved.error || !saved.data) return false;
  // A profile that has been public is never asked about again, so a lost answer here changes nothing.
  await supabase.rpc("answer_my_profile_publish_prompt", { p_version: choice.version, p_choice: "publish" });
  for (const path of ["/profile", "/profile/view", "/settings", `/people/${choice.handle}`]) revalidatePath(path);
  redirect(`/people/${choice.handle}?saved=1`);
}
