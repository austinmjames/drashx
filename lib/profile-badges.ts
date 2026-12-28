// Badges a person may show on their public profile (#647). The database decides who qualifies on every read; this only checks its answers.
export const PROFILE_BADGES = [["founder", "Founder"], ["staff", "Staff"], ["vip", "VIP"], ["pro", "Pro"]] as const;
export type ProfileBadge = (typeof PROFILE_BADGES)[number][0];
export type BadgeChoice = { badge: ProfileBadge; shown: boolean };
const known = (value: unknown): value is ProfileBadge => PROFILE_BADGES.some(([key]) => key === value);
export const badgeField = (badge: ProfileBadge) => `badge_${badge}`;

/** Public badges, in the fixed order. Anything unexpected shows no badge at all. */
export function decodeProfileBadges(value: unknown): ProfileBadge[] {
  return Array.isArray(value) && value.every(known) ? PROFILE_BADGES.flatMap(([key]) => value.includes(key) ? [key] : []) : [];
}
/** The badges this person may choose. Null when they could not be read. */
export function decodeBadgeChoices(value: unknown): BadgeChoice[] | null {
  if (!Array.isArray(value)) return null;
  const rows = value.map(item => item && known(item.badge) && typeof item.shown === "boolean" ? { badge: item.badge as ProfileBadge, shown: item.shown as boolean } : null);
  return rows.includes(null) ? null : PROFILE_BADGES.flatMap(([key]) => rows.find(row => row!.badge === key) ?? []);
}
/** The badges switched on in the editor. */
export const badgesFromForm = (form: FormData) => PROFILE_BADGES.flatMap(([key]) => form.has(badgeField(key)) ? [key] : []);
