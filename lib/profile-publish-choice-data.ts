import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { collaborationName } from "./collaboration-identity";
import { currentPrivacyPublication } from "./privacy-publication";
import { decodeBadgeChoices } from "./profile-badges";
import { profileEditorSnapshot } from "./profile-editor-revision";
import { decodePortfolioState } from "./profile-portfolio";
import { publishChoiceToken, publishedDetails, type PublishChoice } from "./profile-publish-choice";
import { emptyProfileSectionVisibility, profileSectionVisibilityColumns, readProfileSectionVisibility } from "./profile-section-visibility";
import { decodeUsernameStatus } from "./username-status";

const columns = `public_name,handle,bio,status,religion,show_religion,denomination,show_denomination,interests,primary_language,published,search_discoverable,publication_consent_at,author_url,organization_name,organization_url,project_titles,show_projects,image_data,avatar_look,updated_at,bookstore_url,show_bookstore_public,${profileSectionVisibilityColumns}`;

/** The one-time publish question, or null when it is not due or anything it must disclose could not be read (#375). */
export async function loadPublishChoice(supabase: SupabaseClient, userId: string): Promise<{ choice: PublishChoice; revision: string; privacyVersion: string } | null> {
  const due = await supabase.rpc("my_profile_publish_prompt");
  if (due.error || !Number.isSafeInteger(due.data)) return null;
  const [saved, identity, username, badgeResult, portfolioResult, privacy] = await Promise.all([
    supabase.from("public_profile_drafts").select(columns).eq("user_id", userId).maybeSingle(),
    supabase.from("profiles").select("collaboration_name").eq("id", userId).maybeSingle(),
    supabase.rpc("my_username_status"), supabase.rpc("my_profile_badges"), supabase.rpc("my_profile_portfolio", { p_query: "" }),
    currentPrivacyPublication(supabase),
  ]);
  if (saved.error || identity.error || username.error || badgeResult.error || portfolioResult.error || !privacy) return null;
  const snapshot = profileEditorSnapshot(saved.data, true), sections = saved.data ? readProfileSectionVisibility(saved.data) : emptyProfileSectionVisibility();
  const badges = decodeBadgeChoices(badgeResult.data), portfolio = decodePortfolioState(portfolioResult.data), handle = decodeUsernameStatus(username.data)?.handle;
  if (!snapshot || snapshot.draft.published || !sections || !badges || !portfolio || !handle) return null;
  const name = snapshot.draft.public_name || collaborationName(identity.data?.collaboration_name);
  if (!name) return null;
  const details = publishedDetails({ ...snapshot.draft, ...sections }, badges.flatMap(row => row.shown ? [row.badge] : []), portfolio);
  const shown = { version: due.data as number, name, handle, details };
  return { choice: { ...shown, token: publishChoiceToken(snapshot.revision, privacy.version, shown) }, revision: snapshot.revision, privacyVersion: privacy.version };
}
