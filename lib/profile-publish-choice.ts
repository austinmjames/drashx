import { PROFILE_BADGES, type ProfileBadge } from "./profile-badges";
import type { PortfolioState } from "./profile-portfolio";
import { profilePreview, type ProfileDraft } from "./public-profile";

export type PublishChoice = { version: number; name: string; handle: string; details: string[]; token: string };

/** Everything besides name and username that publishing now would show, from the same saved switches the public page uses (#375). */
export function publishedDetails(draft: ProfileDraft, badges: readonly ProfileBadge[], portfolio: PortfolioState | null): string[] {
  const shown = profilePreview(draft), works = portfolio?.enabled ? portfolio : null;
  const rows: [unknown, string][] = [
    [shown.avatar, "Avatar"], [shown.image, "Profile photo"], [true, "Join date"], [shown.status, "Status update"], [shown.bio, "Bio"],
    [shown.religion, "Religion"], [shown.denomination, "Denomination"], [shown.primaryLanguage, "Primary language"],
    [shown.interests.length, "Areas of interest"], [shown.projects.length, "Project titles"], [shown.authorUrl, "Author website"],
    [shown.organization, "Organization name"], [shown.organizationUrl, "Organization website"], [shown.bookstoreUrl, "Bookstore"],
    [draft.show_followers_public, "Follower count"], [draft.show_following_public, "Following count"],
    ...PROFILE_BADGES.map(([badge, label]): [unknown, string] => [badges.includes(badge), `${label} badge`]),
    [works?.showWorks && works.selected.length, "Published works"], [works?.showCommentary, "Commentary count"],
    [works?.showArticles, "Article count"], [works?.showProjects, "Project count"],
  ];
  return rows.flatMap(([on, label]) => on ? [label] : []);
}

/** What the person was shown. Publishing is refused when any of it has changed since. */
export function publishChoiceToken(revision: string, privacyVersion: string, choice: Omit<PublishChoice, "token">): string {
  return JSON.stringify([choice.version, revision, privacyVersion, choice.name, choice.handle, choice.details]);
}
