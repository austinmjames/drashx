import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { BROWSE_TRADITION_CHOICES } from "./project-browse-tradition";
import { readProjectBrowseTradition } from "./project-browse-tradition-server";

/** The name on someone's public profile. Nothing while the profile is private, so a share never reveals it unasked. */
export async function publicAuthorName(db: SupabaseClient, user: string): Promise<string> {
  const { data, error } = await db.from("public_profile_drafts").select("handle,published,search_discoverable").eq("user_id", user).maybeSingle();
  if (error || data?.published !== true || data.search_discoverable !== true || typeof data.handle !== "string") return "";
  // A draft's published bit alone is not proof of effective public visibility:
  // the public projection also checks the publication's recorded legal consent.
  const profile = await db.rpc("read_public_profile", { p_handle: data.handle });
  return !profile.error && profile.data?.handle === data.handle && typeof profile.data.public_name === "string" ? profile.data.public_name.slice(0, 80) : "";
}
/** Hashtags to start a new share link with: the project's religion, and its name only when the project is already public. */
export async function projectShareHashtags(db: SupabaseClient, project: { id: number; title: string }, visible: boolean): Promise<string[]> {
  const { value } = await readProjectBrowseTradition(db, project.id);
  const religion = BROWSE_TRADITION_CHOICES.find(choice => choice.value && choice.value === value)?.label;
  return [religion, visible ? project.title.replaceAll(",", " ") : null].filter((tag): tag is string => !!tag);
}
