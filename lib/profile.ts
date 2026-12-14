import { safeNextPath } from "@/lib/slug";

/**
 * Account profile. Religion is optional sensitive data. A blank value and
 * the choices None and Other all start on the Tanakh only. R2e reads
 * `startingLibrary` when it seeds `user_library_items`.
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

export type StartingLibrary = "tanakh" | "jewish" | "christian" | "muslim";

const RELIGION_SET = new Set<string>(RELIGIONS);

export function parseReligion(value: unknown): Religion | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!RELIGION_SET.has(trimmed)) return null;
  return trimmed as Religion;
}

export function religionFromForm(value: unknown): { religion: Religion | null } | { error: "invalid" } {
  if (typeof value !== "string" || !value.trim()) return { religion: null };
  const religion = parseReligion(value);
  if (!religion) return { error: "invalid" };
  return { religion };
}

export function normalizeFullName(value: unknown): { name: string } | { error: "missing" | "long" } {
  if (typeof value !== "string") return { error: "missing" };
  const name = value.trim().replace(/\s+/g, " ");
  if (!name) return { error: "missing" };
  if (name.length > FULL_NAME_MAX) return { error: "long" };
  return { name };
}

/** Blank, None, and Other are the Tanakh-only starting library. */
export function startingLibrary(religion: Religion | null): StartingLibrary {
  switch (religion) {
    case "Jewish":
      return "jewish";
    case "Muslim":
      return "muslim";
    case "Catholic":
    case "Protestant":
    case "Latter-day Saint":
      return "christian";
    case "None":
    case "Other":
    case null:
      return "tanakh";
    default: {
      const never: never = religion;
      return never;
    }
  }
}

/**
 * Legacy accounts are asked once. A person who already saved or skipped
 * (`detailsPromptedAt`) is not asked again, even when religion stays blank.
 * A profile that already has both a name and a religion is not asked.
 */
export function needsDetailsPrompt(profile: ProfileDetails | null): boolean {
  if (!profile) return true;
  if (profile.detailsPromptedAt) return false;
  return profile.fullName == null || profile.religion == null;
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
export function profileSignupData(fullName: string, religion: Religion | null) {
  return {
    full_name: fullName,
    religion: religion ?? "",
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

export function profileInitials(fullName: string | null, email: string | null): string {
  const words = (fullName ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${glyph(words[0])}${glyph(words[words.length - 1])}`.toLocaleUpperCase("en");
  }
  if (words.length === 1) {
    return [...words[0]].slice(0, 2).join("").toLocaleUpperCase("en");
  }
  const local = (email ?? "").split("@")[0] ?? "";
  const bits = local.split(/[^a-zA-Z0-9]+/).filter(Boolean);
  if (bits.length >= 2) return `${glyph(bits[0])}${glyph(bits[1])}`.toLocaleUpperCase("en");
  if (bits.length === 1) return [...bits[0]].slice(0, 2).join("").toLocaleUpperCase("en");
  return "DX";
}

function glyph(value: string) {
  return [...value][0] ?? "";
}
