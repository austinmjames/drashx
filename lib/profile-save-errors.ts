/** Why a profile save was refused, and which section to open for it. */
export const profileSaveErrors = {
  "username-invalid": { message: "Choose a valid URL-safe username." },
  "username-pro": { message: "Further username changes require Pro." },
  "username-cooldown": { message: "Your username is not eligible to change yet." },
  "avatar-unavailable": { message: "Custom avatar editing is temporarily unavailable." },
  name: { message: "Enter a name of 1–80 characters." },
  fields: { message: "Check the length of each field and use a lowercase username." },
  website: { message: "Enter an HTTPS website without sign-in credentials.", panel: "websites" },
  bookstore: { message: "Enter a valid HTTP or HTTPS bookstore URL without sign-in credentials.", panel: "websites" },
  projects: { message: "Choose up to six projects that you own.", panel: "visibility" },
  image: { message: "Choose a JPEG, PNG, or WebP picture under 700 KB.", panel: "details" },
  save: { message: "The profile could not be saved. Try again." },
  stale: { message: "Your profile changed elsewhere. Reload to see it, then save again." },
  "counts-stale": { message: "Your public counts changed elsewhere. Reload to see them, then save again.", panel: "privacy" },
  tradition: { message: "Choose a religion and denomination, or enter your own under Other.", panel: "visibility" },
  language: { message: "Choose an available primary language.", panel: "details" },
  publish: { message: "Enter a name and username before publishing." },
  privacy: { message: "Accept the current Privacy Policy in Settings before publishing.", panel: "privacy" },
  handle: { message: "That username is taken." },
} satisfies Record<string, { message: string; panel?: "privacy" | "details" | "websites" | "visibility" }>;
export type ProfileSaveError = keyof typeof profileSaveErrors;
