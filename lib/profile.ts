import { safeNextPath } from "@/lib/slug";

/**
 * Legacy religion values are parsed for existing records; public text access
 * and new profile forms do not use them.
 */

export const RELIGIONS = [
  "Jewish",
  "Catholic",
  "Protestant",
  "Muslim",
  "Latter-day Saint",
  "None",
  "Other",
] as const;

export type Religion = (typeof RELIGIONS)[number];

export const FULL_NAME_MAX = 80;

export type ProfileDetails = {
  fullName: string | null;
  religion: Religion | null;
  detailsPromptedAt: string | null;
};

const RELIGION_SET = new Set<string>(RELIGIONS);

export function parseReligion(value: unknown): Religion | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!RELIGION_SET.has(trimmed)) return null;
  return trimmed as Religion;
}

export function normalizeFullName(value: unknown): { name: string } | { error: "missing" | "long" } {
  if (typeof value !== "string") return { error: "missing" };
  const name = value.trim().replace(/\s+/g, " ");
  if (!name) return { error: "missing" };
  if (name.length > FULL_NAME_MAX) return { error: "long" };
  return { name };
}

/**
 * Legacy accounts are asked once. A person who already saved or skipped
 * (`detailsPromptedAt`) or already has a display name is not asked again.
 */
export function needsDetailsPrompt(profile: Pick<ProfileDetails, "fullName" | "detailsPromptedAt"> | null): boolean {
  if (!profile) return true;
  if (profile.detailsPromptedAt) return false;
  return profile.fullName == null;
}

export function pathAfterProfilePrompt(next: string | null | undefined): string {
  const safe = safeNextPath(next);
  if (
    safe === "/account/details" ||
    safe.startsWith("/account/details?") ||
    safe.startsWith("/account/details/")
  ) {
    return "/account";
  }
  return safe;
}

/** Copied into auth metadata at sign-up. The profile trigger reads these keys. */
export function profileSignupData(fullName: string) {
  return {
    full_name: fullName,
    profile_details_seen: true,
  };
}

export function profileFormMessage(code: string): string | null {
  switch (code) {
    case "name":
      return "Enter a display name.";
    case "long":
      return "Use a display name of 80 characters or fewer.";
    case "religion":
      return "Choose a religion from the list, or leave it blank.";
    case "save":
      return "The profile could not be saved. Try again.";
    default:
      return null;
  }
}
